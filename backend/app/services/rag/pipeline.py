from __future__ import annotations

import time
from typing import Optional, Sequence

from qdrant_client import QdrantClient

from app.services.rag.confidence import should_abstain
from app.services.rag.config import ABSTAIN_CHAT, ABSTAIN_VOICE, ESCALATION_SIGNAL, RagConfig
from app.services.rag.llm import build_answer_prompt, generate_with_fallback, tagged_context
from app.services.rag.retrieve import retrieve_chunks
from app.services.rag.types import LatencyBreakdown, RagResult, RetrievedChunk
from app.services.rag.verify import citation_coverage, extract_claims, verify_claims


def _attach_human_citations(answer: str, chunks: list[RetrievedChunk]) -> str:
    if not chunks:
        return answer
    labels = []
    seen: set[str] = set()
    for chunk in chunks:
        label = chunk.citation_label()
        if label in seen:
            continue
        seen.add(label)
        labels.append(label)
    if "Sources:" in answer:
        # Replace model source tags with human-readable labels when possible.
        prefix, _, _tail = answer.partition("Sources:")
        return prefix.rstrip() + "\n\nSources: " + "; ".join(labels)
    return answer.rstrip() + "\n\nSources: " + "; ".join(labels)


def generate_answer(
    company_name: str,
    message: str,
    chunks: list[RetrievedChunk],
    is_voice: bool,
    with_citations: bool,
    omit_claims: Optional[list[str]] = None,
) -> str:
    context_text = tagged_context(chunks) if chunks else ""
    prompt = build_answer_prompt(
        company_name=company_name,
        message=message,
        context_text=context_text,
        is_voice=is_voice,
        with_citations=with_citations and not is_voice,
        omit_claims=omit_claims,
    )
    text = generate_with_fallback(prompt)
    if not text:
        return "I could not generate a reply due to service limits."
    if with_citations and not is_voice and chunks:
        return _attach_human_citations(text, chunks)
    return text


def run_rag_pipeline(
    *,
    message: str,
    user_id: int,
    company_name: str,
    query_vector: Sequence[float],
    client: QdrantClient,
    collection_name: str,
    config: RagConfig,
    is_voice: bool = False,
    append_escalate_signal: bool = False,
) -> RagResult:
    t0 = time.perf_counter()
    latency = LatencyBreakdown()
    try:
        chunks, retrieve_ms, rerank_ms = retrieve_chunks(
            client=client,
            collection_name=collection_name,
            user_id=user_id,
            query=message,
            query_vector=query_vector,
            config=config,
        )
    except Exception as e:
        print(f"Qdrant Search Error: {e}")
        chunks, retrieve_ms, rerank_ms = [], 0.0, 0.0
    latency.retrieve_ms = retrieve_ms
    latency.rerank_ms = rerank_ms

    abstain, confidence = should_abstain(chunks, config)
    contexts = [c.text for c in chunks]

    if abstain:
        answer = ABSTAIN_VOICE if is_voice else ABSTAIN_CHAT
        if append_escalate_signal:
            answer = f"{answer} {ESCALATION_SIGNAL}"
        latency.total_ms = (time.perf_counter() - t0) * 1000
        return RagResult(
            answer=answer,
            contexts=contexts,
            chunks=chunks,
            abstained=True,
            escalate=True,
            confidence=confidence,
            latency=latency,
        )

    t_gen = time.perf_counter()
    answer = generate_answer(
        company_name=company_name,
        message=message,
        chunks=chunks,
        is_voice=is_voice,
        with_citations=config.enable_citations,
    )
    latency.generate_ms = (time.perf_counter() - t_gen) * 1000

    claims = []
    unsupported_rate = None
    coverage = None
    if config.enable_claim_verify and not is_voice:
        t_ver = time.perf_counter()
        extracted = extract_claims(answer)
        checks = verify_claims(extracted, chunks)
        unsupported = [c.claim for c in checks if not c.supported]
        retries = 0
        while unsupported and retries < config.max_verify_retries:
            retries += 1
            t_regen = time.perf_counter()
            answer = generate_answer(
                company_name=company_name,
                message=message,
                chunks=chunks,
                is_voice=is_voice,
                with_citations=config.enable_citations,
                omit_claims=unsupported,
            )
            latency.generate_ms += (time.perf_counter() - t_regen) * 1000
            extracted = extract_claims(answer)
            checks = verify_claims(extracted, chunks)
            unsupported = [c.claim for c in checks if not c.supported]
        claims = checks
        if checks:
            unsupported_rate = sum(1 for c in checks if not c.supported) / len(checks)
            coverage = citation_coverage(checks, chunks)
        still_unsupported = bool(unsupported)
        if still_unsupported:
            answer = ABSTAIN_VOICE if is_voice else ABSTAIN_CHAT
            if append_escalate_signal:
                answer = f"{answer} {ESCALATION_SIGNAL}"
            latency.verify_ms = (time.perf_counter() - t_ver) * 1000
            latency.total_ms = (time.perf_counter() - t0) * 1000
            return RagResult(
                answer=answer,
                contexts=contexts,
                chunks=chunks,
                abstained=True,
                escalate=True,
                confidence=confidence,
                latency=latency,
                claims=claims,
                unsupported_claim_rate=unsupported_rate,
                citation_coverage=coverage,
            )
        latency.verify_ms = (time.perf_counter() - t_ver) * 1000

    latency.total_ms = (time.perf_counter() - t0) * 1000
    return RagResult(
        answer=answer or "I could not generate a reply due to service limits.",
        contexts=contexts,
        chunks=chunks,
        abstained=False,
        escalate=False,
        confidence=confidence,
        latency=latency,
        claims=claims,
        unsupported_claim_rate=unsupported_rate,
        citation_coverage=coverage,
    )
