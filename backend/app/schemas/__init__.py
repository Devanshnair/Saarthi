from pydantic import BaseModel, ConfigDict, HttpUrl
from typing import Optional
from datetime import datetime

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
    #api_key: str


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

