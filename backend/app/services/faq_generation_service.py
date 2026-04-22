"""
Server-driven FAQ wizard: validates state, loads documents, delegates to retrieval/LLM.
"""
from __future__ import annotations

import uuid
from typing import List, Tuple

from sqlalchemy.orm import Session

from app import models
from app.schemas.faq_generator import (
    AIComponentResponse,
    AIComponent,
    FAQGenerationState,
    ChoiceButtonsPayload,
    ChoiceOption,
    DocumentSelectorPayload,
    DocumentItem,
    FAQListPayload,
    FAQItem,
    InputPromptPayload,
    ConfirmationPayload,
    CategoryOption,
    CategorySelectorPayload,
)
from app.services.retrieval_service import generate_faqs_from_docs, generate_faqs_from_topic

SLUG_TO_LABEL = {
    "all": "All categories",
    "orders": "Orders",
    "account": "Account",
    "refunds": "Refunds & billing",
    "shipping": "Shipping & delivery",
    "technical": "Technical",
}

_NOT_FOUND_CATEGORY = (
    "Nothing related to this category was found in your selected material. "
    "Try a different category, other documents, or choose **All categories**."
)

_NOT_FOUND_TOPIC = (
    "Nothing related to this category was found for your topic in the knowledge base. "
    "Try a different category, rephrase your topic, or choose **All categories**."
)

_TECHNICAL_EMPTY = (
    "The model did not return usable FAQ pairs (empty or blocked response, or JSON we could not read). "
    "Check the API terminal for `FAQ doc-gen:` / `FAQ topic-gen:`, verify `GOOGLE_API_KEY`, "
    "and confirm documents are indexed in Qdrant."
)


def _choice_step1() -> AIComponent:
    return AIComponent(
        type="choice_buttons",
        payload=ChoiceButtonsPayload(
            title="How would you like to generate FAQs?",
            options=[
                ChoiceOption(label="From Existing Documents", value="existing_docs"),
                ChoiceOption(label="From a specific Topic", value="new_upload"),
            ],
        ),
    )


def _category_selector() -> AIComponent:
    return AIComponent(
        type="category_selector",
        payload=CategorySelectorPayload(
            title="What category should these FAQs belong to?",
            description="We only keep FAQs that match this theme in your sources. Pick **All categories** to skip this filter.",
            categories=[
                CategoryOption(label="All categories", value="all"),
                CategoryOption(label="Orders", value="orders"),
                CategoryOption(label="Account", value="account"),
                CategoryOption(label="Refunds & billing", value="refunds"),
                CategoryOption(label="Shipping & delivery", value="shipping"),
                CategoryOption(label="Technical", value="technical"),
            ],
        ),
    )


def _normalize_document_ids(raw: List[str]) -> List[int]:
    out: List[int] = []
    for x in raw:
        try:
            out.append(int(x))
        except (TypeError, ValueError):
            continue
    return out


def _validate_owned_active_documents(
    db: Session, user_id: int, document_ids: List[str]
) -> Tuple[List[int], str]:
    int_ids = _normalize_document_ids(document_ids)
    if not int_ids:
        return [], "No valid document IDs were provided."
    unique = list(dict.fromkeys(int_ids))
    rows = (
        db.query(models.Document)
        .filter(
            models.Document.user_id == user_id,
            models.Document.id.in_(unique),
            models.Document.status == "active",
        )
        .all()
    )
    if len(rows) != len(unique):
        return [], "One or more documents are missing, not indexed yet, or do not belong to your account."
    return unique, ""


def _meta_prompt(prompt: str) -> bool:
    pl = prompt.lower().strip()
    return (
        pl.startswith("discard")
        or pl.startswith("approve")
        or pl.startswith("please extract faqs")
        or pl.startswith("i've selected")
    )


def _has_documents(state: FAQGenerationState) -> bool:
    return bool(state.selected_document_ids)


def _has_topic_context(state: FAQGenerationState) -> bool:
    t = (state.topic_context or "").strip()
    if t:
        return True
    p = (state.input_prompt or "").strip()
    if not p or _meta_prompt(p):
        return False
    return True


def _category_chosen(state: FAQGenerationState) -> bool:
    return bool((state.faq_category or "").strip())


def _category_slug(state: FAQGenerationState) -> str:
    return (state.faq_category or "all").strip().lower()


def _category_label_for_slug(slug: str) -> str:
    return SLUG_TO_LABEL.get(slug, slug.replace("_", " ").title())


def _restricted_category(state: FAQGenerationState) -> bool:
    return _category_slug(state) not in ("all", "", "none")


async def compute_faq_wizard_response(
    state: FAQGenerationState, user: models.User, db: Session
) -> AIComponentResponse:
    prompt = (state.input_prompt or "").strip()
    prompt_lower = prompt.lower()

    # --- Step 1: path selection ---
    if state.current_step == 1:
        return AIComponentResponse(
            next_step=2,
            content="Let's generate some FAQs. How would you like to start?",
            components=[_choice_step1()],
        )

    # --- Step 2: context gathering (documents or topic / upload prompt UI) ---
    if state.current_step == 2:
        if state.selected_source == "existing_docs":
            user_docs = (
                db.query(models.Document)
                .filter(
                    models.Document.user_id == user.id,
                    models.Document.status == "active",
                )
                .order_by(models.Document.uploaded_at.desc())
                .all()
            )
            doc_items = [
                DocumentItem(
                    id=str(d.id),
                    name=d.file_name,
                    type=d.file_type,
                    size="—",
                )
                for d in user_docs
            ]
            return AIComponentResponse(
                next_step=3,
                content="Select the indexed documents you want to extract FAQs from.",
                components=[
                    AIComponent(
                        type="document_selector",
                        payload=DocumentSelectorPayload(
                            title="Knowledge Base Documents",
                            documents=doc_items,
                        ),
                    )
                ],
            )

        if state.selected_source == "new_upload":
            return AIComponentResponse(
                next_step=3,
                content="Upload files to index, or describe a topic to search your knowledge base.",
                components=[
                    AIComponent(
                        type="input_prompt",
                        payload=InputPromptPayload(
                            label="What topic should these FAQs cover?",
                            title="New upload / topic",
                            placeholder="e.g. Refund policy, Shipping times…",
                            description="Upload PDF, DOCX, or TXT, or type a topic and press Send in the chat bar.",
                        ),
                    )
                ],
            )

        raise ValueError("Choose a source (existing documents or topic) before continuing.")

    # --- Step 3: after context — require category before generation ---
    if state.current_step == 3:
        if prompt_lower.startswith("discard"):
            return AIComponentResponse(
                next_step=1,
                content="I've discarded those drafts. Let's start fresh. How would you like to begin?",
                components=[_choice_step1()],
            )

        if _has_documents(state) or _has_topic_context(state):
            if not _category_chosen(state):
                return AIComponentResponse(
                    next_step=4,
                    content="Choose a category for these FAQs. This filters what we extract from your sources.",
                    components=[_category_selector()],
                )

        return AIComponentResponse(
            next_step=3,
            content="Select at least one document, upload and index files, or enter a topic in chat to continue.",
            components=[],
        )

    # --- Step 4: category chosen — run generation ---
    if state.current_step == 4:
        if prompt_lower.startswith("discard"):
            return AIComponentResponse(
                next_step=1,
                content="I've discarded those drafts. Let's start fresh. How would you like to begin?",
                components=[_choice_step1()],
            )

        if not _category_chosen(state):
            return AIComponentResponse(
                next_step=4,
                content="Please pick a category (or **All categories**) to continue.",
                components=[_category_selector()],
            )

        slug = _category_slug(state)
        cat_label = _category_label_for_slug(slug)
        restrict = _restricted_category(state)

        faqs: List[FAQItem] = []

        if _has_documents(state):
            valid_ids, err = _validate_owned_active_documents(
                db, user.id, state.selected_document_ids
            )
            if err:
                return AIComponentResponse(
                    next_step=4,
                    content=err,
                    components=[
                        AIComponent(
                            type="document_selector",
                            payload=DocumentSelectorPayload(
                                title="Knowledge Base Documents",
                                documents=[
                                    DocumentItem(id=str(d.id), name=d.file_name, type=d.file_type, size="—")
                                    for d in db.query(models.Document)
                                    .filter(
                                        models.Document.user_id == user.id,
                                        models.Document.status == "active",
                                    )
                                    .order_by(models.Document.uploaded_at.desc())
                                    .all()
                                ],
                            ),
                        ),
                        _category_selector(),
                    ],
                )
            faqs_dict = await generate_faqs_from_docs(
                [str(i) for i in valid_ids],
                user.id,
                user.company_name,
                faq_category=slug,
            )
            for f in faqs_dict:
                q = (f.get("question") or "").strip()
                a = (f.get("answer") or "").strip()
                if not q or not a:
                    continue
                faqs.append(
                    FAQItem(
                        id=str(uuid.uuid4()),
                        question=q,
                        answer=a,
                        category=cat_label if slug != "all" else None,
                    )
                )
        elif _has_topic_context(state):
            topic = (state.topic_context or state.input_prompt or "").strip()
            if _meta_prompt(topic):
                return AIComponentResponse(
                    next_step=3,
                    content="Enter a topic in chat (not only the upload confirmation text), then continue.",
                    components=[],
                )
            faqs_dict = await generate_faqs_from_topic(
                topic,
                user.id,
                user.company_name,
                faq_category=slug,
            )
            for f in faqs_dict:
                q = (f.get("question") or "").strip()
                a = (f.get("answer") or "").strip()
                if not q or not a:
                    continue
                faqs.append(
                    FAQItem(
                        id=str(uuid.uuid4()),
                        question=q,
                        answer=a,
                        category=cat_label if slug != "all" else None,
                    )
                )
        else:
            return AIComponentResponse(
                next_step=4,
                content="We need either selected documents or a topic before generating.",
                components=[_category_selector()],
            )

        if not faqs:
            if restrict:
                msg = _NOT_FOUND_CATEGORY if _has_documents(state) else _NOT_FOUND_TOPIC
            else:
                msg = _TECHNICAL_EMPTY
            return AIComponentResponse(
                next_step=4,
                content=msg,
                components=[_category_selector()],
            )

        return AIComponentResponse(
            next_step=5,
            content="Here are the generated FAQ drafts. Select the ones you want, then click Approve.",
            components=[
                AIComponent(
                    type="faq_list",
                    payload=FAQListPayload(faqs=faqs),
                )
            ],
        )

    # --- Step 5: review (discard / approve-after-save) ---
    if state.current_step == 5:
        if prompt_lower.startswith("discard"):
            return AIComponentResponse(
                next_step=1,
                content="I've discarded those drafts. Let's start fresh. How would you like to begin?",
                components=[_choice_step1()],
            )
        if prompt_lower.startswith("approve"):
            return AIComponentResponse(
                next_step=6,
                content="Success! I've synchronized the selected FAQ pairs with your organization's live knowledge base.",
                components=[
                    AIComponent(
                        type="confirmation",
                        payload=ConfirmationPayload(
                            message="FAQ pairs were added to your library and are available to the chatbot and FAQ widget.",
                            actions=["Done"],
                        ),
                    )
                ],
            )
        return AIComponentResponse(
            next_step=5,
            content="Use Approve to save your selection, or Discard to start over.",
            components=[],
        )

    # --- Step 6: post-save ---
    if state.current_step == 6:
        return AIComponentResponse(
            next_step=6,
            content="Your FAQs are saved. Use “Start Another” in the confirmation card when you want a new run.",
            components=[
                AIComponent(
                    type="confirmation",
                    payload=ConfirmationPayload(
                        message="You're all set.",
                        actions=["Done"],
                    ),
                )
            ],
        )

    raise ValueError(f"Invalid wizard step: {state.current_step}")
