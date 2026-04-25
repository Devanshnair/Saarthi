from __future__ import annotations

import logging
import xml.sax.saxutils as xml_esc
import urllib.parse
import time
from typing import Annotated

from fastapi import APIRouter, Depends, Form, HTTPException, Request, Response
from sqlalchemy.orm import Session

from app import database
from app import models
from app.services import voice_config
from app.services.retrieval_service import retrieve_and_answer

from twilio.rest import Client
from app import auth

from app.services.websocket_manager import manager
from fastapi import WebSocket, WebSocketDisconnect

router = APIRouter(prefix="/api/public/voice", tags=["Voice"])
logger = logging.getLogger(__name__)

# Dashboard WebSocket for live call transcriptions
@router.websocket("/ws/live-calls/{org_id}")
async def websocket_endpoint(websocket: WebSocket, org_id: int):
    await manager.connect(websocket, org_id)
    try:
        while True:
            # Keep connection alive
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket, org_id)

# PREFERRED PREMIUM VOICE
VOICE = "Google.en-US-Neural2-J"

def _called_e164_variants(called: str | None) -> list[str]:
    raw = (called or "").strip()
    if not raw:
        return []
    variants = {raw}
    if raw.startswith("+"):
        variants.add(raw[1:])
    else:
        variants.add("+" + raw)
    return list(variants)

async def _resolve_org(db: Session, all_params: dict) -> models.User | None:
    # 1. Check for explicit api_key first (most reliable)
    api_key = all_params.get("api_key")
    if api_key:
        return db.query(models.User).filter(models.User.api_key == api_key).first()

    # 2. Fallback to Called number variants
    called = all_params.get("Called")
    variants = _called_e164_variants(called)
    org = None
    if variants:
        org = db.query(models.User).filter(models.User.voice_twilio_number.in_(variants)).first()
    
    if not org:
        fallback = voice_config.voice_default_org_api_key()
        if fallback:
            org = db.query(models.User).filter(models.User.api_key == fallback).first()
    return org

@router.api_route("/twilio/incoming", methods=["GET", "POST"])
async def incoming(request: Request, db: Session = Depends(database.get_db)) -> Response:
    form = await request.form()
    all_params = {**{k: str(v) for k, v in form.items()}, **request.query_params}

    org = await _resolve_org(db, all_params)
    logger.info(f"[Twilio Incoming] Params: {all_params}")
    
    if not org:
        body = f'<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  <Say voice="alice">Service not configured.</Say>\n  <Hangup/>\n</Response>'
        return Response(content=body, media_type="application/xml; charset=utf-8")

    base = voice_config.voice_public_base_url() or ""
    action_url = f"{base}/api/public/voice/twilio/process?api_key={org.api_key}"
    partial_url = f"{base}/api/public/voice/twilio/partial?api_key={org.api_key}"
    safe_action = xml_esc.escape(action_url)
    safe_partial = xml_esc.escape(partial_url)

    greeting = f"Hi, you have reached {org.company_name} support. How can I help you today?"
    twiml = f'<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  <Gather input="speech" action="{safe_action}" partialResultCallback="{safe_partial}" speechTimeout="auto">\n    <Say voice="{VOICE}">{xml_esc.escape(greeting)}</Say>\n  </Gather>\n</Response>'
    
    logger.info(f"[Twilio Incoming] Response TwiML: {twiml}")
    return Response(content=twiml, media_type="application/xml; charset=utf-8")

@router.api_route("/twilio/partial", methods=["GET", "POST"])
async def partial(request: Request, db: Session = Depends(database.get_db)) -> Response:
    """Handles partial transcription results for the live dashboard."""
    form = await request.form()
    all_params = {**{k: str(v) for k, v in form.items()}, **request.query_params}
    
    api_key = all_params.get("api_key")
    call_sid = all_params.get("CallSid")
    unstable_result = all_params.get("UnstableSpeechResult", "").strip()
    
    if unstable_result:
        org = db.query(models.User).filter(models.User.api_key == api_key).first()
        if org:
            await manager.broadcast_to_org({
                "type": "transcript",
                "call_sid": call_sid,
                "role": "user",
                "content": unstable_result,
                "is_partial": True
            }, org.id)
            
    return Response(content="")

@router.api_route("/twilio/process", methods=["GET", "POST"])
async def process(request: Request, db: Session = Depends(database.get_db)) -> Response:
    """Intermediate step: Says 'One moment' and redirects to buy more time."""
    form = await request.form()
    all_params = {**{k: str(v) for k, v in form.items()}, **request.query_params}

    api_key = all_params.get("api_key")
    speech_result = all_params.get("SpeechResult", "").strip()
    org = db.query(models.User).filter(models.User.api_key == api_key).first()
    if not org:
        return Response(content='<Response><Hangup/></Response>', media_type="application/xml")

    base = voice_config.voice_public_base_url() or ""
    
    if not speech_result:
        action_url = f"{base}/api/public/voice/twilio/process?api_key={org.api_key}"
        partial_url = f"{base}/api/public/voice/twilio/partial?api_key={org.api_key}"
        twiml = f'<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  <Gather input="speech" action="{xml_esc.escape(action_url)}" partialResultCallback="{xml_esc.escape(partial_url)}" speechTimeout="auto">\n    <Say voice="{VOICE}">I\'m sorry, I didn\'t catch that. Could you repeat?</Say>\n  </Gather>\n</Response>'
        return Response(content=twiml, media_type="application/xml; charset=utf-8")

    logger.info(f"[Twilio Process] SpeechResult received. Redirecting to RAG.")

    # Redirect to a dedicated RAG endpoint to refresh the 5s timeout
    encoded_speech = urllib.parse.quote(speech_result)
    rag_url = f"{base}/api/public/voice/twilio/process-rag?api_key={org.api_key}&SpeechResult={encoded_speech}"
    
    twiml = (
        f'<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n'
        f'  <Say voice="{VOICE}">One moment please...</Say>\n'
        f'  <Redirect>{xml_esc.escape(rag_url)}</Redirect>\n'
        f'</Response>'
    )
    return Response(content=twiml, media_type="application/xml; charset=utf-8")

@router.api_route("/twilio/process-rag", methods=["GET", "POST"])
async def process_rag(request: Request, db: Session = Depends(database.get_db)) -> Response:
    """The heavy-lifting RAG endpoint."""
    form = await request.form()
    all_params = {**{k: str(v) for k, v in form.items()}, **request.query_params}

    api_key = all_params.get("api_key")
    speech_result = all_params.get("SpeechResult", "").strip()
    org = db.query(models.User).filter(models.User.api_key == api_key).first()
    
    if not org:
        return Response(content='<Response><Hangup/></Response>', media_type="application/xml")

    # 1. Ensure a session exists for this call
    call_sid = all_params.get("CallSid")
    session = db.query(models.ChatSession).filter(models.ChatSession.call_sid == call_sid).first()
    if not session:
        session = models.ChatSession(
            user_id=org.id,
            visitor_id=all_params.get("From", "anonymous"),
            call_sid=call_sid,
            channel="voice"
        )
        db.add(session)
        db.flush() # Get ID

    # 2. Save User Message
    user_msg = models.ChatMessage(session_id=session.id, role="user", content=speech_result)
    db.add(user_msg)
    
    # Broadcast final user message to live dashboard (replace any partials)
    await manager.broadcast_to_org({
        "type": "transcript",
        "call_sid": call_sid,
        "role": "user",
        "content": speech_result,
        "is_partial": False,
        "timestamp": user_msg.sent_at.isoformat() if user_msg.sent_at else None
    }, org.id)

    logger.info(f"[Twilio RAG] Starting retrieval for: \"{speech_result}\"")
    
    start_time = time.perf_counter()
    try:
        answer = await retrieve_and_answer(speech_result, org.id, org.company_name, db=db, is_voice=True)
    except Exception as e:
        logger.error(f"[Twilio RAG] Error: {e}")
        answer = "I'm sorry, I'm having trouble retrieving information right now."

    # 3. Save AI Message
    ai_msg = models.ChatMessage(session_id=session.id, role="assistant", content=answer)
    db.add(ai_msg)
    db.commit()

    # Broadcast AI response to live dashboard
    await manager.broadcast_to_org({
        "type": "transcript",
        "call_sid": call_sid,
        "role": "assistant",
        "content": answer,
        "is_partial": False,
        "timestamp": ai_msg.sent_at.isoformat() if ai_msg.sent_at else None
    }, org.id)

    duration = time.perf_counter() - start_time
    logger.info(f"[Twilio RAG] took {duration:.2f}s")

    base = voice_config.voice_public_base_url() or ""
    action_url = f"{base}/api/public/voice/twilio/process?api_key={org.api_key}"
    partial_url = f"{base}/api/public/voice/twilio/partial?api_key={org.api_key}"

    twiml = (
        f'<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n'
        f'  <Gather input="speech" action="{xml_esc.escape(action_url)}" partialResultCallback="{xml_esc.escape(partial_url)}" speechTimeout="auto">\n'
        f'    <Say voice="{VOICE}">{xml_esc.escape(answer)}</Say>\n'
        f'  </Gather>\n</Response>'
    )
    return Response(content=twiml, media_type="application/xml; charset=utf-8")

@router.post("/twilio/trigger-test-call")
async def trigger_test_call(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
    """Triggers an outbound test call to the user's configured number or a default."""
    return await _execute_trigger_call(current_user.voice_twilio_number, current_user.api_key)

@router.post("/twilio/trigger-callback")
async def trigger_callback(
    request: Request,
    db: Session = Depends(database.get_db)
):
    """Public version of trigger-test-call for embed widget, requires api_key."""
    try:
        body = await request.json()
        api_key = body.get("api_key")
    except:
        api_key = request.query_params.get("api_key")

    if not api_key:
        raise HTTPException(status_code=400, detail="api_key required")
        
    org = db.query(models.User).filter(models.User.api_key == api_key).first()
    if not org:
        raise HTTPException(status_code=404, detail="Org not found")
        
    return await _execute_trigger_call(org.voice_twilio_number, org.api_key)

async def _execute_trigger_call(from_number: str | None, api_key: str):
    import os
    account_sid = voice_config.twilio_account_sid()
    auth_token = voice_config.twilio_auth_token()
    
    # We always call the "test recipient" or the org's callback number
    # For now, following original logic of calling a fixed test number
    to_number = os.getenv("VOICE_TEST_RECIPIENT_NUMBER") or "+917045074330"
    
    # Use org's number as 'from' if they have one, else system default
    caller_id = from_number or "+16624904215"
    
    if not account_sid or not auth_token:
        raise HTTPException(status_code=500, detail="Twilio credentials not configured.")
        
    base = voice_config.voice_public_base_url()
    if not base:
        raise HTTPException(status_code=500, detail="VOICE_PUBLIC_BASE_URL not configured.")
        
    import urllib.parse
    safe_caller_id = urllib.parse.quote(caller_id)
    webhook_url = f"{base}/api/public/voice/twilio/incoming?api_key={api_key}&Called={safe_caller_id}"
    
    try:
        client = Client(account_sid, auth_token)
        call = client.calls.create(
            to=to_number,
            from_=caller_id,
            url=webhook_url
        )
        return {"message": "Call triggered", "call_sid": call.sid, "to": to_number}
    except Exception as e:
        logger.error(f"[Voice] Trigger Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
