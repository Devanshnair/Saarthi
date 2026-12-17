from __future__ import annotations

import time
from typing import Any

from qdrant_client import QdrantClient
from qdrant_client.models import FieldCondition, Filter, MatchValue

from app.services.rag.bm25 import Bm25Index
from app.services.rag.payload import (
    chunk_text_from_payload,
    document_id_from_payload,
    file_name_from_payload,
    page_from_payload,
    user_id_from_payload,
)
from app.services.rag.types import RetrievedChunk

_CACHE: dict[tuple[str, int], tuple[float, dict[str, RetrievedChunk], Bm25Index]] = {}
_CACHE_TTL_S = 60.0


def tenant_filter(user_id: int) -> Filter:
    return Filter(
        must=[
            FieldCondition(
                key="metadata.user_id",
                match=MatchValue(value=user_id),
            )
        ]
    )


def point_to_chunk(point: Any, user_id: int) -> RetrievedChunk | None:
    payload = point.payload if isinstance(getattr(point, "payload", None), dict) else {}
    text = chunk_text_from_payload(payload)
    if not text:
        return None
    pid = str(getattr(point, "id", ""))
    score = getattr(point, "score", None)
    return RetrievedChunk(
        point_id=pid,
        text=text,
        user_id=user_id_from_payload(payload) if user_id_from_payload(payload) is not None else user_id,
        document_id=document_id_from_payload(payload),
        file_name=file_name_from_payload(payload),
        page=page_from_payload(payload),
        dense_score=float(score) if score is not None else None,
        payload=payload,
    )


def scroll_tenant_chunks(
    client: QdrantClient,
    collection_name: str,
    user_id: int,
) -> dict[str, RetrievedChunk]:
    chunks: dict[str, RetrievedChunk] = {}
    offset = None
    while True:
        points, offset = client.scroll(
            collection_name=collection_name,
            scroll_filter=tenant_filter(user_id),
            limit=256,
            offset=offset,
            with_payload=True,
        )
        for hit in points:
            chunk = point_to_chunk(hit, user_id)
            if chunk and chunk.point_id:
                chunks[chunk.point_id] = chunk
        if offset is None:
            break
    return chunks


def get_bm25_index(
    client: QdrantClient,
    collection_name: str,
    user_id: int,
) -> tuple[dict[str, RetrievedChunk], Bm25Index]:
    key = (collection_name, user_id)
    now = time.monotonic()
    cached = _CACHE.get(key)
    if cached and (now - cached[0]) < _CACHE_TTL_S:
        return cached[1], cached[2]

    chunks = scroll_tenant_chunks(client, collection_name, user_id)
    index = Bm25Index.build([(cid, ch.text) for cid, ch in chunks.items()])
    _CACHE[key] = (now, chunks, index)
    return chunks, index


def invalidate_bm25_cache(collection_name: str | None = None, user_id: int | None = None) -> None:
    if collection_name is None and user_id is None:
        _CACHE.clear()
        return
    for key in list(_CACHE):
        cname, uid = key
        if collection_name is not None and cname != collection_name:
            continue
        if user_id is not None and uid != user_id:
            continue
        _CACHE.pop(key, None)
