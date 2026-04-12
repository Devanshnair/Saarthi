import uuid
from sqlalchemy import Column, Integer, String
from database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    company_name = Column(String, unique=True, index=True)
    domain = Column(String)
    website_url = Column(String, unique=True)
    api_key = Column(String, unique=True, index=True, default=lambda: str(uuid.uuid4()))