from __future__ import annotations

import time
from typing import Sequence

from qdrant_client import QdrantClient

from app.services.rag.bm25 import Bm25Index
from app.services.rag.config import RagConfig
from app.services.rag.corpus import get_bm25_index, point_to_chunk, tenant_filter
from app.services.rag.rrf import reciprocal_rank_fusion
from app.services.rag.types import RetrievedChunk


def dense_search(
    client: QdrantClient,
    collection_name: str,
    user_id: int,
    query_vector: Sequence[float],
    limit: int,
) -> list[RetrievedChunk]:
    result = client.query_points(
        collection_name=collection_name,
        query=list(query_vector),
        query_filter=tenant_filter(user_id),
        limit=limit,
        with_payload=True,
    )
    chunks: list[RetrievedChunk] = []
    for hit in result.points:
        chunk = point_to_chunk(hit, user_id)
        if chunk:
            chunks.append(chunk)
    return chunks


def retrieve_chunks(
    client: QdrantClient,
    collection_name: str,
    user_id: int,
    query: str,
    query_vector: Sequence[float],
    config: RagConfig,
) -> tuple[list[RetrievedChunk], float, float]:
    t_dense = time.perf_counter()
    dense = dense_search(
        client,
        collection_name,
        user_id,
        query_vector,
        limit=config.candidate_k,
    )
    dense_ms = (time.perf_counter() - t_dense) * 1000
    by_id: dict[str, RetrievedChunk] = {c.point_id: c for c in dense}

    if config.phase.value == "baseline" or not config.enable_rrf:
        return dense[: config.final_k], dense_ms, 0.0

    dense_ids = [c.point_id for c in dense]
    rank_lists = [dense_ids]

    t_rank = time.perf_counter()
    if config.enable_hybrid_bm25:
        corpus, bm25 = get_bm25_index(client, collection_name, user_id)
        by_id.update(corpus)
        bm25_hits = bm25.score_query(query, top_k=config.candidate_k)
        bm25_ids: list[str] = []
        for doc_id, score in bm25_hits:
            bm25_ids.append(doc_id)
            if doc_id in by_id:
                by_id[doc_id].bm25_score = score
        rank_lists.append(bm25_ids)
    else:
        # Phase 1: fuse dense rank with lexical rank over the dense candidate pool only.
        pool = [(c.point_id, c.text) for c in dense]
        local = Bm25Index.build(pool)
        lexical_ids = [doc_id for doc_id, score in local.score_query(query, top_k=config.candidate_k)]
        rank_lists.append(lexical_ids)

    fused = reciprocal_rank_fusion(rank_lists, k=config.rrf_k)
    ranked: list[RetrievedChunk] = []
    for doc_id, rrf_score in fused:
        chunk = by_id.get(doc_id)
        if not chunk:
            continue
        chunk.rrf_score = rrf_score
        ranked.append(chunk)
        if len(ranked) >= config.final_k:
            break
    rank_ms = (time.perf_counter() - t_rank) * 1000
    return ranked, dense_ms, rank_ms
