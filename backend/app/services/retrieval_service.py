import json
import os
import re
from typing import Any, List, Optional, Tuple

import google.generativeai as genai
from dotenv import load_dotenv
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from qdrant_client import QdrantClient
from qdrant_client.models import FieldCondition, Filter, MatchAny, MatchValue, MinShould
from sqlalchemy.orm import Session

load_dotenv()

from app.services.gemini_models import FALLBACK_MODELS
from app.services.ticket_service import create_escalation_ticket

genai.configure(api_key=os.getenv("GOOGLE_API_KEY"))

# We will instantiate models on-demand to handle fallbacks
def _get_model(model_name: str) -> genai.GenerativeModel:
    return genai.GenerativeModel(model_name)

qdrant = QdrantClient(url=os.getenv("QDRANT_URL", "http://localhost:6333"), api_key=os.getenv("QDRANT_API_KEY", None))
embeddings = GoogleGenerativeAIEmbeddings(model="models/gemini-embedding-001")
COLLECTION_NAME = "AIPCSAS"

_MAX_CONTEXT_CHARS = 48_000


def _category_is_restricted(faq_category: Optional[str]) -> bool:
    if not faq_category:
        return False
    return faq_category.strip().lower() not in ("all", "none", "")


def _category_instruction(company_name: str, faq_category: Optional[str]) -> Tuple[str, str]:
    """
    Returns (instruction_block, human_label) for prompts.
    """
    slug = (faq_category or "all").strip().lower()
    labels = {
        "all": "All categories",
        "orders": "Orders",
        "account": "Account",
        "refunds": "Refunds & billing",
        "shipping": "Shipping & delivery",
        "technical": "Technical",
    }
    label = labels.get(slug, slug.replace("_", " ").title())
    if not _category_is_restricted(faq_category):
        return (
            f'Generate FAQs across any themes that appear in the context for "{company_name}".',
            label,
        )
    return (
        f'The user chose category "{label}". Only output FAQ pairs that are clearly about this category '
        f'and are directly supported by the context for "{company_name}". '
        "If the context contains no usable information for this category, return exactly an empty JSON array [] "
        "with no other keys or text.",
        label,
    )


def _chunk_text_from_payload(payload: Any) -> str:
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


def _document_id_from_payload(payload: Any) -> Optional[int]:
    if not isinstance(payload, dict):
        return None
    meta = payload.get("metadata")
    if not isinstance(meta, dict):
        return None
    did = meta.get("document_id")
    if did is None:
        return None
    try:
        return int(did)
    except (TypeError, ValueError):
        return None


def _safe_gemini_text(response: Any) -> str:
    """Avoid exceptions on blocked / empty candidates; return raw model text."""
    try:
        if getattr(response, "candidates", None) is not None and len(response.candidates) == 0:
            return ""
        t = getattr(response, "text", None)
        return (t or "").strip()
    except Exception as e:
        print(f"Gemini response.text unavailable: {e}")
        return ""


def _coerce_faq_dict(obj: Any) -> Optional[dict]:
    if not isinstance(obj, dict):
        return None
    q = obj.get("question") or obj.get("Question") or obj.get("q")
    a = obj.get("answer") or obj.get("Answer") or obj.get("a")
    if q is None or a is None:
        return None
    qs, ans = str(q).strip(), str(a).strip()
    if not qs and not ans:
        return None
    return {"question": qs, "answer": ans}


def _parse_json_faq_list(raw: str) -> List[dict]:
    """Parse Gemini output into a list of {question, answer} dicts."""
    text = (raw or "").strip()
    for prefix in ("```json", "```JSON", "```"):
        if text.startswith(prefix):
            text = text[len(prefix) :].strip()
    if text.endswith("```"):
        text = text[:-3].strip()

    def _extract_list(data: Any) -> List[dict]:
        if isinstance(data, list):
            out: List[dict] = []
            for x in data:
                coerced = _coerce_faq_dict(x)
                if coerced:
                    out.append(coerced)
            return out
        if isinstance(data, dict):
            for key in ("faqs", "questions", "items", "data", "results"):
                if key in data and isinstance(data[key], list):
                    return _extract_list(data[key])
            coerced = _coerce_faq_dict(data)
            return [coerced] if coerced else []
        return []

    try:
        return _extract_list(json.loads(text))
    except json.JSONDecodeError:
        pass

    match = re.search(r"\[[\s\S]*\]", text)
    if match:
        try:
            return _extract_list(json.loads(match.group(0)))
        except json.JSONDecodeError:
            pass
    return []


def _faq_generation_config() -> Any:
    """Prefer strict JSON array output when the SDK supports it."""
    try:
        return genai.GenerationConfig(response_mime_type="application/json")
    except Exception:
        return None


async def retrieve_and_answer(message: str, user_id: int, company_name: str, db: Session, is_voice: bool = False) -> str:
    # 0. Pre-process message for voice-to-text artifacts if needed
    msg_lower = message.lower()
    processed_message = message
    if is_voice:
        # Common voice-to-text errors for emails
        # Replace " at " with "@", " dot " with "."
        # Only do this if they seem to be part of an email-like sequence
        processed_message = re.sub(r'\s+at\s+', '@', message, flags=re.IGNORECASE)
        processed_message = re.sub(r'\s+dot\s+', '.', processed_message, flags=re.IGNORECASE)
        processed_message = processed_message.replace(" ", "") # Remove spaces in voice-to-text emails

    email_pattern = r'[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+'
    found_email = re.search(email_pattern, processed_message)
    email = found_email.group() if found_email else None

    # Fallback for voice: if regex fails but "email" or "@" mentioned, try Gemini extraction
    if not email and is_voice and any(x in msg_lower for x in ["email", "@", " at ", " dot "]):
        try:
            extract_prompt = f"""Extract ONLY the email address from the following voice transcription. 
            If no email is present, return exactly "NONE".
            Transcript: "{message}"
            Email:"""
            model = _get_model("gemini-1.5-flash") # Use fast model
            res = model.generate_content(extract_prompt)
            extracted = _safe_gemini_text(res).strip()
            if "@" in extracted and "." in extracted and " " not in extracted:
                email = extracted
        except Exception as e:
            print(f"Gemini Email Extraction Error: {e}")

    if email:
        ticket = create_escalation_ticket(
            db=db, 
            user_id=user_id, 
            query=message, 
            email=email,
            priority="high" if any(word in msg_lower for word in ["urgent", "angry", "broken"]) else "medium"
        )
        if is_voice:
            return f"Thank you. I have created a high priority ticket for you. Our team will contact you at {email}."
        return f"Thank you. I have created ticket #{ticket.id} for you. Our team will contact you at {email}."

    escalation_triggers = ["human", "agent", "representative", "help", "support"]
    if any(word in msg_lower for word in escalation_triggers):
        if is_voice:
            return "I can certainly help you with that. Please tell me your email address so a human agent can reach out to you."
        return "I can certainly help you with that. Please reply with your **email address** so a human agent can reach out to you."

    query_vector = embeddings.embed_query(message)

    try:
        search_result = qdrant.query_points(
            collection_name=COLLECTION_NAME,
            query=query_vector,
            query_filter=Filter(
                must=[
                    FieldCondition(
                        key="metadata.user_id",
                        match=MatchValue(value=user_id),
                    )
                ]
            ),
            limit=3,
        )

        context_chunks = [
            _chunk_text_from_payload(hit.payload) for hit in search_result.points
        ]
        context_text = "\n\n---\n\n".join(t for t in context_chunks if t)

    except Exception as e:
        print(f"Qdrant Search Error: {e}")
        context_text = ""

    # 4. Construct prompt based on mode
    if is_voice:
        prompt = f"""You are a conversational voice assistant for {company_name}. 
Use ONLY the provided context to answer the user's question briefly and naturally.

Context:
{context_text if context_text else 'No relevant info found.'}

User Question:
{message}

Instructions for VOICE:
- Be extremely concise. Stick to 1-2 short sentences (max 40 words).
- Use a natural, helpful, and professional speaking tone.
- Do NOT use lists, numbers, bullet points, or any special formatting.
- If you don't know the answer from the context, say: "I'm sorry, I don't have that information. Would you like to leave your email for a human agent?"

Answer:
"""
    else:
        prompt = f"""You are a question answering system for {company_name}.  

Use ONLY the provided documents to answer the question. 

Documents:
{context_text if context_text else 'No relevant documents found.'}

Question:
{message}

Instructions for CHAT: 
- Answer using only the documents.
- Keep it professional and structured.
- Stick to main points only (100-150 words).
- Use a point-based format (1, 2 etc.) if necessary to highlight points. 
- Do NOT use double asterisks for bolding.
- If unknown, say 'Sorry I cannot help you with that'.

Answer:
"""

    # 5. Generate content with fallback
    last_err = None
    for mname in FALLBACK_MODELS:
        try:
            model = _get_model(mname)
            response = model.generate_content(prompt)
            text = _safe_gemini_text(response)
            if text:
                return text
        except Exception as e:
            last_err = e
            print(f"Model {mname} failed: {e}")
            continue

    print(f"All Gemini models failed. Last error: {last_err}")
    return "I could not generate a reply due to service limits."


def _scroll_chunks_for_documents(document_ids: List[int], user_id: int) -> List[str]:
    """Retrieve all stored chunks for the given documents (tenant-scoped)."""
    if not document_ids:
        return []

    id_set = set(document_ids)
    # MatchAny requires a homogeneous list (all int or all str), not mixed.
    unique_int_ids = list(dict.fromkeys(document_ids))
    unique_str_ids = [str(i) for i in unique_int_ids]

    scroll_filter = Filter(
        must=[
            FieldCondition(
                key="metadata.user_id",
                match=MatchValue(value=user_id),
            ),
            FieldCondition(
                key="metadata.document_id",
                match=MatchAny(any=unique_int_ids),
            ),
        ]
    )

    texts: List[str] = []
    offset = None
    while True:
        points, offset = qdrant.scroll(
            collection_name=COLLECTION_NAME,
            scroll_filter=scroll_filter,
            limit=256,
            offset=offset,
            with_payload=True,
        )
        for hit in points:
            t = _chunk_text_from_payload(hit.payload)
            if t:
                texts.append(t)
        if offset is None:
            break

    # Fallback: some indexed points may not match MatchAny (type mismatch in Qdrant).
    if not texts:
        offset = None
        while True:
            points, offset = qdrant.scroll(
                collection_name=COLLECTION_NAME,
                scroll_filter=Filter(
                    must=[
                        FieldCondition(
                            key="metadata.user_id",
                            match=MatchValue(value=user_id),
                        ),
                    ]
                ),
                limit=256,
                offset=offset,
                with_payload=True,
            )
            for hit in points:
                did = _document_id_from_payload(hit.payload)
                if did is not None and did in id_set:
                    t = _chunk_text_from_payload(hit.payload)
                    if t:
                        texts.append(t)
            if offset is None:
                break

    return texts


async def generate_faqs_from_docs(
    document_ids: List[str],
    user_id: int,
    company_name: str,
    faq_category: Optional[str] = None,
) -> List[dict]:
    try:
        int_ids: List[int] = []
        for x in document_ids:
            try:
                int_ids.append(int(x))
            except (TypeError, ValueError):
                continue
        if not int_ids:
            return []

        chunk_texts = _scroll_chunks_for_documents(int_ids, user_id)
        joined = "\n\n---\n\n".join(chunk_texts)

        if not joined.strip():
            return [
                {
                    "question": "Document processing",
                    "answer": "No indexed text was found for the selected documents. "
                    "Confirm they are marked Active in Documents and try again after indexing finishes.",
                }
            ]

        if len(joined) > _MAX_CONTEXT_CHARS:
            joined = joined[:_MAX_CONTEXT_CHARS] + "\n\n[Context truncated for length.]"

        cat_block, cat_label = _category_instruction(company_name, faq_category)
        prompt = f"""You are a knowledge-base editor for "{company_name}".
Generate up to 8 clear, accurate FAQ pairs from ONLY the following context.
Each answer must be grounded in the context; do not invent policies.

{cat_block}

Return a JSON array of objects. Each object must use exactly these keys: "question" and "answer" (strings).

Context:
{joined}
"""
        # Try fallback models
        raw = ""
        last_err = None
        for mname in FALLBACK_MODELS:
            try:
                model = _get_model(mname)
                gcfg = _faq_generation_config()
                if gcfg is not None:
                    response = model.generate_content(prompt, generation_config=gcfg)
                else:
                    response = model.generate_content(prompt)
                raw = _safe_gemini_text(response)
                if raw:
                    break
            except Exception as e:
                last_err = e
                print(f"Model {mname} failed (FAQ doc-gen): {e}")
                continue
        
        if not raw:
            print(f"All models failed for FAQ doc-gen. Last err: {last_err}")
            return []

        parsed = _parse_json_faq_list(raw)
        if parsed:
            return parsed
        print(f"FAQ doc-gen: empty parse. Model output preview: {raw[:500]!r}")
        return []
    except Exception as e:
        print(f"FAQ Generation Error: {e}")
        return []


async def generate_faqs_from_topic(
    topic: str,
    user_id: int,
    company_name: str,
    faq_category: Optional[str] = None,
) -> List[dict]:
    try:
        query_vector = embeddings.embed_query(topic)
        search_result = qdrant.query_points(
            collection_name=COLLECTION_NAME,
            query=query_vector,
            query_filter=Filter(
                must=[
                    FieldCondition(
                        key="metadata.user_id",
                        match=MatchValue(value=user_id),
                    )
                ]
            ),
            limit=12,
        )

        context_chunks = [
            _chunk_text_from_payload(hit.payload) for hit in search_result.points
        ]
        context_text = "\n\n---\n\n".join(t for t in context_chunks if t)
        if len(context_text) > _MAX_CONTEXT_CHARS:
            context_text = context_text[:_MAX_CONTEXT_CHARS] + "\n\n[Context truncated.]"

        cat_block, cat_label = _category_instruction(company_name, faq_category)
        restrict = _category_is_restricted(faq_category)
        empty_ctx = not context_text.strip()
        topic_line = f'User topic / query: "{topic}".'
        if restrict:
            grounding = (
                "Use only the knowledge-base context below. Each FAQ must be clearly about BOTH the user topic "
                f'and the category "{cat_label}". If nothing in the context supports that combination, '
                "return exactly an empty JSON array []."
            )
        else:
            grounding = (
                "Generate up to 8 FAQ pairs grounded in the context when possible. "
                "If the context is empty or insufficient, you may give one brief FAQ stating that documentation "
                "was not found; avoid inventing company-specific policies."
            )

        prompt = f"""You are a knowledge-base editor for "{company_name}".
{topic_line}

{cat_block}
{grounding}

Return a JSON array of objects. Each object must use exactly these keys: "question" and "answer" (strings).

Context from knowledge base:
{context_text if not empty_ctx else "(no matching chunks.)"}
"""
        # Try fallback models
        raw = ""
        last_err = None
        for mname in FALLBACK_MODELS:
            try:
                model = _get_model(mname)
                gcfg = _faq_generation_config()
                if gcfg is not None:
                    response = model.generate_content(prompt, generation_config=gcfg)
                else:
                    response = model.generate_content(prompt)
                raw = _safe_gemini_text(response)
                if raw:
                    break
            except Exception as e:
                last_err = e
                print(f"Model {mname} failed (FAQ topic-gen): {e}")
                continue

        if not raw:
            print(f"All models failed for FAQ topic-gen. Last err: {last_err}")
            return []

        parsed = _parse_json_faq_list(raw)
        if parsed:
            return parsed
        print(f"FAQ topic-gen: empty parse. Model output preview: {raw[:500]!r}")
        return []
    except Exception as e:
        print(f"FAQ Generation from Topic Error: {e}")
        return []
