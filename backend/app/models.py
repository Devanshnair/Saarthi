import uuid
from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Text, JSON
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from datetime import datetime
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    company_name = Column(String, unique=True, index=True)
    domain = Column(String)
    website_url = Column(String, unique=True)
    api_key = Column(String, unique=True, index=True, default=lambda: str(uuid.uuid4()))
    # E.164 from Twilio "Called" (e.g. +15551234567) — maps inbound voice to this org
    voice_twilio_number = Column(String, unique=True, nullable=True, index=True)

    documents = relationship("Document", back_populates="owner", cascade="all, delete")
    faqs = relationship("FAQ", back_populates="user", cascade="all, delete-orphan")
    widget_config = relationship("WidgetConfig", back_populates="user", uselist=False, cascade="all, delete-orphan")


class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    file_name = Column(String, nullable=False)
    file_type = Column(String, nullable=False)
    storage_path = Column(String, nullable=False)
    status = Column(String, default="pending")
    error_message = Column(Text, nullable=True)
    uploaded_at = Column(DateTime(timezone=True), server_default=func.now())

    owner = relationship("User", back_populates="documents")


class FAQ(Base):
    __tablename__ = "faqs"

    id = Column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    question = Column(Text, nullable=False)
    answer = Column(Text, nullable=False)
    category = Column(String, nullable=False, default="General")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationship back to User
    user = relationship("User", back_populates="faqs")


class Ticket(Base):
    __tablename__ = "tickets"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    source = Column(String, default="chat")
    customer_query = Column(Text, nullable=False)
    customer_email = Column(String, nullable=True)
    status = Column(String, default="open")    # open, resolved
    priority = Column(String, default="medium")  # low, medium, high
    ticket_metadata = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User")


# ---------------------------------------------------------------------------
# Widget config — one row per org, created lazily when the org first visits
# the Integrations page or calls the PATCH endpoint.
# ---------------------------------------------------------------------------

class WidgetConfig(Base):
    """
    Embeddable widget configuration for an org.
    Kept as a separate table so the core User/auth model stays clean.
    """
    __tablename__ = "widget_configs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    primary_color = Column(String, default="#C8FF00")
    welcome_message = Column(String, default="Hi! How can I help you today?")
    bot_name = Column(String, default="Support Assistant")
    position = Column(String, default="bottom-right")   # "bottom-right" | "bottom-left"
    bubble_icon = Column(String, default="sparkle")     # key from the curated icon list
    logo_url = Column(String, nullable=True)            # Cloudinary URL for org logo in chat UI
    # JSON array of allowed embedding domains, e.g. ["skillstream.com", "app.skillstream.com"]
    allowed_domains = Column(JSON, default=list)
    # FAQ widget config
    faq_selected_ids = Column(JSON, default=list)       # ordered list of FAQ UUIDs to show
    faq_show_searchbar = Column(String, default="auto") # "always" | "never" | "auto" (auto = show when >6)
    faq_accent_color = Column(String, default="#C8FF00")
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    user = relationship("User", back_populates="widget_config")


# ---------------------------------------------------------------------------
# Chat sessions + messages — written by the embeddable widget, never org staff.
# ---------------------------------------------------------------------------

class ChatSession(Base):
    """
    One continuous conversation between an anonymous customer and the AI chatbot.
    visitor_id is an opaque UUID generated by the widget on first load and stored
    in the customer's browser localStorage (key: ss_visitor_<api_key>).
    A session becomes a Ticket when the AI or customer triggers escalation.
    """
    __tablename__ = "chat_sessions"

    id = Column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    visitor_id = Column(String, nullable=False, index=True)
    call_sid = Column(String, nullable=True, index=True) # Twilio Call SID
    channel = Column(String, default="chat")            # "chat" | "voice"
    started_at = Column(DateTime(timezone=True), server_default=func.now())
    ended_at = Column(DateTime(timezone=True), nullable=True)

    messages = relationship("ChatMessage", back_populates="session", cascade="all, delete-orphan",
                            order_by="ChatMessage.sent_at")


class ChatMessage(Base):
    """
    Every turn in a ChatSession.
    role = "user"      — customer's message
    role = "assistant" — AI's response
    System prompts are never persisted (constructed at runtime only).
    """
    __tablename__ = "chat_messages"

    id = Column(PG_UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    session_id = Column(PG_UUID(as_uuid=True), ForeignKey("chat_sessions.id", ondelete="CASCADE"), nullable=False)
    role = Column(String, nullable=False)   # "user" | "assistant"
    content = Column(Text, nullable=False)
    sent_at = Column(DateTime(timezone=True), server_default=func.now())

    session = relationship("ChatSession", back_populates="messages")