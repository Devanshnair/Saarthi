"""
Configuration for the Twilio Voice Stack.
"""
from __future__ import annotations

import os
from functools import lru_cache
from typing import Optional


@lru_cache
def twilio_account_sid() -> Optional[str]:
    return os.getenv("TWILIO_ACCOUNT_SID")


@lru_cache
def twilio_auth_token() -> Optional[str]:
    return os.getenv("TWILIO_AUTH_TOKEN")


@lru_cache
def deepgram_api_key() -> Optional[str]:
    return os.getenv("DEEPGRAM_API_KEY")


@lru_cache
def voice_public_base_url() -> Optional[str]:
    """HTTPS base used to build URLs."""
    u = (os.getenv("VOICE_PUBLIC_BASE_URL") or "").strip().rstrip("/")
    return u or None


def voice_media_wss_url(endpoint="/api/public/voice/twilio/media-deepgram") -> Optional[str]:
    base = voice_public_base_url()
    if not base:
        return None
    if base.startswith("https://"):
        return "wss://" + base[len("https://") :] + endpoint
    if base.startswith("http://"):
        return "ws://" + base[len("http://") :] + endpoint
    return None


@lru_cache
def voice_default_org_api_key() -> Optional[str]:
    return os.getenv("VOICE_DEFAULT_ORG_API_KEY")


def voice_stack_configured() -> bool:
    sid = twilio_account_sid()
    auth = twilio_auth_token()
    url = voice_public_base_url()
    return bool(sid and auth and url)


def voice_incoming_webhook_url(endpoint="/api/public/voice/twilio/incoming-native") -> Optional[str]:
    """Full URL Twilio POSTs to."""
    explicit = (os.getenv("VOICE_INCOMING_WEBHOOK_URL") or "").strip()
    if explicit:
        return explicit
    base = voice_public_base_url()
    if not base:
        return None
    return f"{base}{endpoint}"
