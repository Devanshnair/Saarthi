from __future__ import annotations

from app.services.rag.config import RagConfig
from app.services.rag.types import RetrievedChunk


def retrieval_confidence(chunks: list[RetrievedChunk], config: RagConfig) -> float:
    if not chunks:
        return 0.0

    dense_scores = [c.dense_score for c in chunks if c.dense_score is not None]
    rrf_scores = [c.rrf_score for c in chunks if c.rrf_score is not None]
    bm25_scores = [c.bm25_score for c in chunks if c.bm25_score is not None]

    parts: list[float] = []
    if dense_scores:
        parts.append(max(0.0, min(1.0, dense_scores[0])))
        if len(dense_scores) >= 2:
            gap = dense_scores[0] - dense_scores[1]
            parts.append(max(0.0, min(1.0, 0.5 + gap)))
    if rrf_scores:
        # Typical RRF top score is ~0.016–0.033 for k=60 and 2 lists.
        parts.append(min(1.0, rrf_scores[0] * 40.0))
    if bm25_scores and not dense_scores:
        parts.append(min(1.0, bm25_scores[0] / (bm25_scores[0] + 2.0)))

    if not parts:
        return 0.0
    return sum(parts) / len(parts)


def should_abstain(chunks: list[RetrievedChunk], config: RagConfig) -> tuple[bool, float]:
    confidence = retrieval_confidence(chunks, config)
    if not config.enable_confidence:
        return False, confidence
    if not chunks:
        return True, 0.0
    return confidence < config.confidence_threshold, confidence
