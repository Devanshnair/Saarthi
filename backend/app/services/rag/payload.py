from __future__ import annotations

from typing import Any, Optional


def chunk_text_from_payload(payload: Any) -> str:
    if not isinstance(payload, dict):
        return ""
    text = payload.get("page_content") or payload.get("text") or payload.get("content")
    if isinstance(text, str) and text.strip():
        return text
    meta = payload.get("metadata")
    if isinstance(meta, dict):
        inner = meta.get("page_content") or meta.get("text")
        if isinstance(inner, str) and inner.strip():
            return inner
    return ""


def _meta(payload: Any) -> dict:
    if not isinstance(payload, dict):
        return {}
    meta = payload.get("metadata")
    return meta if isinstance(meta, dict) else {}


def user_id_from_payload(payload: Any) -> Optional[int]:
    meta = _meta(payload)
    raw = meta.get("user_id")
    if raw is None and isinstance(payload, dict):
        raw = payload.get("user_id")
    if raw is None:
        return None
    try:
        return int(raw)
    except (TypeError, ValueError):
        return None


def document_id_from_payload(payload: Any) -> Optional[str]:
    meta = _meta(payload)
    did = meta.get("document_id")
    if did is None and isinstance(payload, dict):
        did = payload.get("document_id")
    if did is None:
        return None
    return str(did)


def file_name_from_payload(payload: Any) -> Optional[str]:
    meta = _meta(payload)
    for key in ("file_name", "source", "filename"):
        val = meta.get(key)
        if isinstance(val, str) and val.strip():
            name = val.strip().replace("\\", "/").split("/")[-1]
            return name
    return None


def page_from_payload(payload: Any) -> Optional[int]:
    meta = _meta(payload)
    page = meta.get("page")
    if page is None and isinstance(payload, dict):
        page = payload.get("page")
    if page is None:
        return None
    try:
        # langchain PDF loader is 0-indexed
        return int(page) + 1
    except (TypeError, ValueError):
        return None
