from __future__ import annotations

import logging
import xml.sax.saxutils as xml_esc
import urllib.parse
from typing import Annotated

from fastapi import APIRouter, Depends, Form, HTTPException, Request, Response
from sqlalchemy.orm import Session

from app import database
from app import models
from app.services import voice_config
from app.services.retrieval_service import retrieve_and_answer

from twilio.rest import Client
from app import auth

router = APIRouter(prefix="/api/public/voice", tags=["Voice"])
logger = logging.getLogger(__name__)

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
    safe_action = xml_esc.escape(action_url)

    greeting = f"Hi, you have reached {org.company_name} support. How can I help you today?"
    twiml = f'<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  <Gather input="speech" action="{safe_action}" speechTimeout="auto">\n    <Say voice="{VOICE}">{xml_esc.escape(greeting)}</Say>\n  </Gather>\n</Response>'
    
    logger.info(f"[Twilio Incoming] Response TwiML: {twiml}")
    return Response(content=twiml, media_type="application/xml; charset=utf-8")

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
        twiml = f'<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  <Gather input="speech" action="{xml_esc.escape(action_url)}" speechTimeout="auto">\n    <Say voice="{VOICE}">I\'m sorry, I didn\'t catch that. Could you repeat?</Say>\n  </Gather>\n</Response>'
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

    logger.info(f"[Twilio RAG] Starting retrieval for: \"{speech_result}\"")
    
    import time
    start_time = time.perf_counter()
    try:
        answer = await retrieve_and_answer(speech_result, org.id, org.company_name, db=db, is_voice=True)
    except Exception as e:
        logger.error(f"[Twilio RAG] Error: {e}")
        answer = "I'm sorry, I'm having trouble retrieving information right now."

    duration = time.perf_counter() - start_time
    logger.info(f"[Twilio RAG] took {duration:.2f}s")

    base = voice_config.voice_public_base_url() or ""
    action_url = f"{base}/api/public/voice/twilio/process?api_key={org.api_key}"

    twiml = (
        f'<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n'
        f'  <Gather input="speech" action="{xml_esc.escape(action_url)}" speechTimeout="auto">\n'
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
    to_number = os.getenv("VOICE_TEST_RECIPIENT_NUMBER") or "+919867705221"
    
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
