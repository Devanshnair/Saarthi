from __future__ import annotations

import json
import re
from typing import Any

from app.services.rag.llm import generate_with_fallback
from app.services.rag.types import ClaimCheck, ClaimExtraction, RetrievedChunk


def _parse_json_list(raw: str) -> list[Any]:
    text = (raw or "").strip()
    for prefix in ("```json", "```JSON", "```"):
        if text.startswith(prefix):
            text = text[len(prefix) :].strip()
    if text.endswith("```"):
        text = text[:-3].strip()
    try:
        data = json.loads(text)
        if isinstance(data, list):
            return data
        if isinstance(data, dict):
            for key in ("claims", "items", "results"):
                if isinstance(data.get(key), list):
                    return data[key]
    except json.JSONDecodeError:
        pass
    match = re.search(r"\[[\s\S]*\]", text)
    if match:
        try:
            data = json.loads(match.group(0))
            if isinstance(data, list):
                return data
        except json.JSONDecodeError:
            return []
    return []


def extract_claims_with_status(answer: str) -> ClaimExtraction:
    prompt = f"""Extract the distinct factual claims from the support answer below.
Ignore greetings, apologies, and source lists.
Return a JSON array of strings. If there are no factual claims, return [].

Answer:
{answer}
"""
    raw = generate_with_fallback(prompt, temperature=0.0)
    if not raw.strip():
        return ClaimExtraction(parsed=False)
    items = _parse_json_list(raw)
    claims: list[str] = []
    for item in items:
        if isinstance(item, str) and item.strip():
            claims.append(item.strip())
        elif isinstance(item, dict):
            val = item.get("claim") or item.get("text")
            if isinstance(val, str) and val.strip():
                claims.append(val.strip())
    # An empty JSON array is valid; an empty/malformed model response is not.
    parsed = raw.strip().startswith("[") or any(
        raw.strip().startswith(prefix) for prefix in ("```json", "```JSON", "```")
    )
    return ClaimExtraction(claims=claims, parsed=parsed)


def extract_claims(answer: str) -> list[str]:
    """Backward-compatible claim extraction helper."""
    return extract_claims_with_status(answer).claims


def _coerce_bool(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return value.strip().lower() in {"1", "true", "yes", "supported"}
    return bool(value)


def verify_claims(claims: list[str], chunks: list[RetrievedChunk]) -> list[ClaimCheck]:
    if not claims:
        return []
    context = "\n\n".join(
        f"[{c.source_tag or 'S'}] {c.text}" for c in chunks
    )
    claim_block = "\n".join(f"{i}. {c}" for i, c in enumerate(claims, start=1))
    prompt = f"""You are a strict evidence judge.
For each numbered claim, decide whether it is fully supported by the retrieved context.
A citation tag is not enough; the context text must actually support the claim.

Context:
{context}

Claims:
{claim_block}

Return a JSON array of objects with keys:
- "claim": string
- "supported": boolean
- "evidence": short quote from context or empty string
- "source_tag": S1/S2/... or null
"""
    raw = generate_with_fallback(prompt, temperature=0.0)
    parsed = _parse_json_list(raw)
    out: list[ClaimCheck] = []
    used: set[str] = set()
    valid_tags = {c.source_tag for c in chunks if c.source_tag}
    for item in parsed:
        if not isinstance(item, dict):
            continue
        claim = str(item.get("claim") or "").strip()
        if not claim:
            continue
        used.add(claim)
        out.append(
            ClaimCheck(
                claim=claim,
                supported=_coerce_bool(item.get("supported")),
                evidence=str(item.get("evidence") or "").strip(),
                source_tag=(
                    str(item["source_tag"])
                    if item.get("source_tag") and str(item["source_tag"]) in valid_tags
                    else None
                ),
            )
        )
    for claim in claims:
        if claim not in used and claim not in {c.claim for c in out}:
            out.append(ClaimCheck(claim=claim, supported=False))
    return out


def citation_coverage(checks: list[ClaimCheck], chunks: list[RetrievedChunk]) -> float:
    supported = [c for c in checks if c.supported]
    if not supported:
        return 0.0
    tags = {c.source_tag for c in chunks if c.source_tag}
    cited = [c for c in supported if c.source_tag and (not tags or c.source_tag in tags)]
    return len(cited) / len(supported)
