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

    model_config = ConfigDict(from_attributes=True)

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



