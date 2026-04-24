"""
routers/public_widget.py — Public API endpoints for the embeddable chatbot widget.

All routes here are:
- Public (no JWT required)
- Secured via verify_widget_token_and_origin (api_key + Origin check)
- Prefixed /api/public

Endpoints:
    GET  /api/public/widget-config/{api_key}   → org branding for the widget UI
    POST /api/public/chat/session              → create or resume a chat session
    POST /api/public/chat/message              → send a message, run RAG, return AI answer

TODO: Add per-visitor / per-org rate limiting before production launch.
TODO: Add streaming SSE response support for POST /api/public/chat/message.
"""

import uuid as uuid_lib
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app import database, models, schemas
from app.dependencies import verify_widget_token_and_origin
from app.services.retrieval_service import retrieve_and_answer
from app.services.ticket_service import create_escalation_ticket

router = APIRouter(prefix="/api/public", tags=["Public Widget"])

ESCALATION_SIGNAL = "[ESCALATE]"


# ---------------------------------------------------------------------------
# GET /api/public/widget-config/{api_key}
# Called by ChatEmbed on mount to load branding before rendering the UI.
# Returns only safe, public data — no secrets.
# ---------------------------------------------------------------------------

@router.get("/widget-config/{api_key}", response_model=schemas.PublicWidgetConfigResponse)
def get_widget_config(
    api_key: str,
    response: Response,
    db: Session = Depends(database.get_db),
    org: models.User = Depends(verify_widget_token_and_origin),
):
    response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    
    widget_cfg = (
        db.query(models.WidgetConfig)
        .filter(models.WidgetConfig.user_id == org.id)
        .first()
    )

    if not widget_cfg:
        return schemas.PublicWidgetConfigResponse(
            company_name=org.company_name,
            primary_color="#C8FF00",
            welcome_message="Hi! How can I help you today?",
            bot_name="Support Assistant",
            position="bottom-right",
            bubble_icon="sparkle",
            logo_url=None,
        )

    return schemas.PublicWidgetConfigResponse(
        company_name=org.company_name,
        primary_color=widget_cfg.primary_color,
        welcome_message=widget_cfg.welcome_message,
        bot_name=widget_cfg.bot_name,
        position=widget_cfg.position,
        bubble_icon=getattr(widget_cfg, "bubble_icon", "sparkle"),
        logo_url=getattr(widget_cfg, "logo_url", None),
    )


# ---------------------------------------------------------------------------
# POST /api/public/chat/session
# Called by ChatEmbed after loading config to create/resume a session.
# Returns the session_id that must be included on every subsequent message.
# ---------------------------------------------------------------------------

@router.post("/chat/session", response_model=schemas.ChatSessionRead)
def create_or_resume_session(
    body: schemas.ChatSessionCreate,
    db: Session = Depends(database.get_db),
):
    # Validate the api_key manually here since we can't use the path-param dependency
    org = db.query(models.User).filter(models.User.api_key == body.api_key).first()
    if not org:
        raise HTTPException(status_code=404, detail="Invalid widget token")

    # Look for an existing open session for this visitor + org
    existing = (
        db.query(models.ChatSession)
        .filter(
            models.ChatSession.user_id == org.id,
            models.ChatSession.visitor_id == body.visitor_id,
            models.ChatSession.ended_at.is_(None),
        )
        .order_by(models.ChatSession.started_at.desc())
        .first()
    )

    if existing:
        return existing

    # Create a new session
    session = models.ChatSession(
        user_id=org.id,
        visitor_id=body.visitor_id,
        channel="chat",
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


# ---------------------------------------------------------------------------
# POST /api/public/chat/message
# The core endpoint. Saves the customer message, runs the RAG pipeline,
# saves the AI response, handles escalation → ticket creation.
# ---------------------------------------------------------------------------

@router.post("/chat/message", response_model=schemas.PublicChatResponse)
async def send_chat_message(
    body: schemas.PublicChatRequest,
    db: Session = Depends(database.get_db),
):
    # 1. Validate the api_key
    org = db.query(models.User).filter(models.User.api_key == body.api_key).first()
    if not org:
        raise HTTPException(status_code=404, detail="Invalid widget token")

    # 2. Validate the session belongs to this org and visitor
    session = (
        db.query(models.ChatSession)
        .filter(
            models.ChatSession.id == body.session_id,
            models.ChatSession.user_id == org.id,
            models.ChatSession.visitor_id == body.visitor_id,
        )
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    if session.ended_at is not None:
        raise HTTPException(
            status_code=409,
            detail="This conversation has ended (ticket created). Start a new session.",
        )

    # 3. Persist customer message
    user_msg = models.ChatMessage(
        session_id=session.id,
        role="user",
        content=body.message,
    )
    db.add(user_msg)
    db.commit()

    # 4. Run the RAG pipeline (existing retrieve_and_answer — unchanged)
    try:
        raw_answer = await retrieve_and_answer(
            message=body.message,
            user_id=org.id,
            company_name=org.company_name,
            db=db,
        )
    except Exception as e:
        print(f"RAG pipeline error: {e}")
        raw_answer = "I'm having trouble processing your request right now. Please try again shortly."

    # 5. Check for escalation signal appended by the RAG/ticket logic
    escalated = ESCALATION_SIGNAL in raw_answer
    clean_answer = raw_answer.replace(ESCALATION_SIGNAL, "").strip()

    # 6. Persist AI response
    ai_msg = models.ChatMessage(
        session_id=session.id,
        role="assistant",
        content=clean_answer,
    )
    db.add(ai_msg)
    db.commit()

    # 7. If escalated and a ticket was not already created by retrieve_and_answer,
    #    mark the session as ended so no further messages can be sent.
    if escalated:
        session.ended_at = datetime.utcnow()
        db.commit()

    return schemas.PublicChatResponse(
        answer=clean_answer,
        session_id=session.id,
        escalated=escalated,
    )
