from __future__ import annotations

from collections import defaultdict


def reciprocal_rank_fusion(
    rank_lists: list[list[str]],
    k: int = 60,
) -> list[tuple[str, float]]:
    """Fuse multiple ranked id lists with Reciprocal Rank Fusion."""
    scores: dict[str, float] = defaultdict(float)
    for ranking in rank_lists:
        seen: set[str] = set()
        for rank, doc_id in enumerate(ranking, start=1):
            if not doc_id or doc_id in seen:
                continue
            seen.add(doc_id)
            scores[doc_id] += 1.0 / (k + rank)
    return sorted(scores.items(), key=lambda item: item[1], reverse=True)
