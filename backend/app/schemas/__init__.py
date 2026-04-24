from pydantic import BaseModel, ConfigDict, HttpUrl
from typing import Optional, List
from datetime import datetime
import uuid


class UserBase(BaseModel):
    username: str
    company_name: str
    domain: str
    website_url: str


class UserCreate(UserBase):
    password: str


class UserOut(UserBase):
    id: int
    api_key: str
    company_name: str
    voice_twilio_number: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class UserMePatch(BaseModel):
    """Dashboard: set the Twilio number that routes voice to this org (E.164)."""
    voice_twilio_number: Optional[str] = None


class Token(BaseModel):
    access_token: str
    token_type: str


class DocumentOut(BaseModel):
    id: int
    file_name: str
    file_type: str
    storage_path: str
    status: str
    uploaded_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ChatRequest(BaseModel):
    message: str
    visitor_id: str


class ChatResponse(BaseModel):
    answer: str


class TicketSchema(BaseModel):
    id: int
    customer_query: str
    customer_email: Optional[str]
    source: str
    status: str
    priority: str
    created_at: datetime

    class Config:
        from_attributes = True

class TicketUpdate(BaseModel):
    status: str


# ---------------------------------------------------------------------------
# Widget config schemas
# ---------------------------------------------------------------------------

class WidgetConfigSchema(BaseModel):
    primary_color: str = "#C8FF00"
    welcome_message: str = "Hi! How can I help you today?"
    bot_name: str = "Support Assistant"
    position: str = "bottom-right"
    bubble_icon: str = "sparkle"
    logo_url: Optional[str] = None
    allowed_domains: List[str] = []
    # FAQ widget
    faq_selected_ids: Optional[List[str]] = []
    faq_show_searchbar: Optional[str] = "auto"   # "always" | "never" | "auto"
    faq_accent_color: Optional[str] = "#C8FF00"

    model_config = ConfigDict(from_attributes=True)


class PublicWidgetConfigResponse(BaseModel):
    company_name: str
    primary_color: str
    welcome_message: str
    bot_name: str
    position: str
    bubble_icon: str = "sparkle"
    logo_url: Optional[str] = None
    voice_enabled: bool = False
    voice_number: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------------------------
# Chat session + message schemas
# ---------------------------------------------------------------------------

class ChatSessionCreate(BaseModel):
    """Body for POST /api/public/chat/session."""
    api_key: str
    visitor_id: str


class ChatSessionRead(BaseModel):
    id: uuid.UUID
    visitor_id: str
    channel: str
    started_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ChatMessageRead(BaseModel):
    id: uuid.UUID
    session_id: uuid.UUID
    role: str       # "user" | "assistant"
    content: str
    sent_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PublicChatRequest(BaseModel):
    """Body for POST /api/public/chat/message."""
    api_key: str
    session_id: uuid.UUID
    visitor_id: str
    message: str


class PublicChatResponse(BaseModel):
    """Response from POST /api/public/chat/message."""
    answer: str
    session_id: uuid.UUID
    escalated: bool = False


# ---------------------------------------------------------------------------
# Public FAQ schemas
# ---------------------------------------------------------------------------

class PublicFAQItem(BaseModel):
    id: str
    question: str
    answer: str
    category: str

    model_config = ConfigDict(from_attributes=True)


class PublicFAQResponse(BaseModel):
    faqs: List[PublicFAQItem]
    accent_color: str
    show_searchbar: str  # "always" | "never" | "auto"
    company_name: str
