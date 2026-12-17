from __future__ import annotations

import re
import time
from typing import Any, Optional

import google.generativeai as genai

from app.services.gemini_models import FALLBACK_MODELS
from app.services.rag.types import RetrievedChunk


def get_model(model_name: str, temperature: float = 0.2) -> genai.GenerativeModel:
    return genai.GenerativeModel(
        model_name,
        generation_config=genai.GenerationConfig(temperature=temperature),
    )


def safe_gemini_text(response: Any) -> str:
    try:
        if getattr(response, "candidates", None) is not None and len(response.candidates) == 0:
            return ""
        t = getattr(response, "text", None)
        return (t or "").strip()
    except Exception as e:
        print(f"Gemini response.text unavailable: {e}")
        return ""


def _is_quota_error(err: Exception) -> bool:
    text = str(err).lower()
    return "429" in text or "quota" in text or "resource exhausted" in text


def _is_not_found(err: Exception) -> bool:
    text = str(err).lower()
    return "404" in text or "not found" in text or "is not supported" in text


def _retry_seconds(err: Exception) -> float:
    text = str(err)
    match = re.search(r"retry in ([\d.]+)s", text, re.I)
    if match:
        return min(90.0, float(match.group(1)) + 1.0)
    match = re.search(r"seconds:\s*(\d+)", text)
    if match:
        return min(90.0, float(match.group(1)) + 1.0)
    return 20.0


def generate_with_fallback(prompt: str, temperature: float = 0.2) -> str:
    last_err: Optional[Exception] = None
    for mname in FALLBACK_MODELS:
        for attempt in range(1, 5):
            try:
                model = get_model(mname, temperature=temperature)
                response = model.generate_content(prompt)
                text = safe_gemini_text(response)
                if text:
                    return text
                break
            except Exception as e:
                last_err = e
                if _is_not_found(e):
                    print(f"Model {mname} unavailable, skipping.")
                    break
                if _is_quota_error(e) and attempt < 4:
                    wait = _retry_seconds(e)
                    print(f"Quota on {mname} (attempt {attempt}/4), waiting {wait:.0f}s")
                    time.sleep(wait)
                    continue
                print(f"Model {mname} failed: {e}")
                break
    print(f"All Gemini models failed. Last error: {last_err}")
    return ""


def tagged_context(chunks: list[RetrievedChunk]) -> str:
    blocks: list[str] = []
    for i, chunk in enumerate(chunks, start=1):
        chunk.source_tag = f"S{i}"
        header = f"[{chunk.source_tag}] {chunk.citation_label()}"
        blocks.append(f"{header}\n{chunk.text}")
    return "\n\n---\n\n".join(blocks)


def build_answer_prompt(
    company_name: str,
    message: str,
    context_text: str,
    is_voice: bool,
    with_citations: bool,
    omit_claims: Optional[list[str]] = None,
) -> str:
    docs = context_text if context_text else "No relevant documents found."
    omit_block = ""
    if omit_claims:
        joined = "\n".join(f"- {c}" for c in omit_claims)
        omit_block = f"\nDo NOT include these unsupported claims:\n{joined}\n"

    if is_voice:
        return f"""You are a conversational voice assistant for {company_name}.
Use ONLY the provided context to answer the user's question briefly and naturally.

Context:
{docs}

User Question:
{message}
{omit_block}
Instructions for VOICE:
- Be extremely concise. Stick to 1-2 short sentences (max 40 words).
- Use a natural, helpful, and professional speaking tone.
- Do NOT use lists, numbers, bullet points, or any special formatting.
- If you don't know the answer from the context, say: "I'm sorry, I don't have that information. Would you like to leave your email for a human agent?"

Answer:
"""

    cite_rules = ""
    if with_citations:
        cite_rules = (
            "- After the answer, add a line starting with 'Sources:' listing the document labels "
            "for claims you used (for example: Sources: S1, S2).\n"
            "- Only cite sources that actually support the answer.\n"
        )

    return f"""You are a question answering system for {company_name}.

Use ONLY the provided documents to answer the question.

Documents:
{docs}

Question:
{message}
{omit_block}
Instructions for CHAT:
- Answer using only the documents.
- Keep it professional and structured.
- Stick to main points only (100-150 words).
- Use a point-based format (1, 2 etc.) if necessary to highlight points.
- Do NOT use double asterisks for bolding.
- If unknown, say 'Sorry I cannot help you with that'.
{cite_rules}
Answer:
"""
