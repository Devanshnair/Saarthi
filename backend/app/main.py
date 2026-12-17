# SupportOS API - v1.0.1 (Stable)
from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
import logging
from app import models, auth, database, schemas
import cloudinary.uploader

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

from qdrant_client import QdrantClient
from qdrant_client.http import models as qdrant_models
from app.routers import faq_generator, chat, faqs, voice, tickets, public_widget, widget_config, public_faq
from app.tasks import process_document_task
from app.services.voice_config import voice_stack_configured

app = FastAPI()

# Initial diagnostics on startup
@app.on_event("startup")
async def startup_event():
    print("\n--- APP STARTUP ---")
    voice_stack_configured()
    print("-------------------\n")

import os
qdrant_client = QdrantClient(url=os.getenv("QDRANT_URL", "http://localhost:6333"), api_key=os.getenv("QDRANT_API_KEY", None))
COLLECTION_NAME = "AIPCSAS"

app.add_middleware(
    CORSMiddleware, 
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:8080",
        "https://supportos-ruddy.vercel.app",
    ],
    allow_origin_regex=r"https://supportos-.*\.vercel\.app", # Support Vercel previews
    allow_credentials=True, 
    allow_methods=["*"],
    allow_headers=["*"],
)

models.Base.metadata.create_all(bind=database.engine)

# Include Routers
app.include_router(faq_generator.router)
app.include_router(chat.router)
app.include_router(faqs.router)
app.include_router(voice.router)
app.include_router(tickets.router)
app.include_router(public_widget.router)
app.include_router(widget_config.router)
app.include_router(public_faq.router)

@app.post("/register", response_model=schemas.UserOut)
def register(user_in: schemas.UserCreate, db: Session = Depends(database.get_db)):
    existing_user = db.query(models.User).filter(
        (models.User.username == user_in.username) | 
        (models.User.company_name == user_in.company_name)
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Username or Company name already registered"
        )
    
    new_user = models.User(
        username=user_in.username,
        hashed_password=auth.hash_password(user_in.password),
        company_name=user_in.company_name,
        domain=user_in.domain,
        website_url=str(user_in.website_url) # Ensure it's stored as a string
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    return new_user

@app.post("/login", response_model=schemas.Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(database.get_db)):
    user = db.query(models.User).filter(models.User.username == form_data.username).first()
    if not user or not auth.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = auth.create_access_token(data={"sub": str(user.id)})
    return {
        "access_token": token, 
        "token_type": "bearer"
    }


@app.post("/upload_document", response_model=schemas.DocumentOut)
async def upload_document(file: UploadFile = File(...), db: Session = Depends(database.get_db), current_user: models.User = Depends(auth.get_current_user)):
    ext = file.filename.split('.')[-1].lower()
    allowed_exts = ["pdf", "docx", "txt", "csv", "md"]
    if ext not in allowed_exts:
        raise HTTPException(status_code=400, detail=f"Extension .{ext} not supported")
    try:
        upload_result = cloudinary.uploader.upload(
            file.file,
            folder=f"user_{current_user.id}_docs",
            resource_type="auto"
        ) 
        storage_url = upload_result.get("secure_url")
        new_doc = models.Document(
            user_id=current_user.id,
            file_name=file.filename,
            file_type=ext,
            storage_path=storage_url,
            status="pending" 
        )
        db.add(new_doc)
        db.commit()
        db.refresh(new_doc)
        # Fire Celery task — worker will embed & index asynchronously
        process_document_task.delay(new_doc.id)
        return new_doc
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")

@app.get("/documents", response_model=list[schemas.DocumentOut])
def get_documents(db: Session = Depends(database.get_db), current_user: models.User = Depends(auth.get_current_user)):
    docs = db.query(models.Document).filter(models.Document.user_id == current_user.id).order_by(models.Document.uploaded_at.desc()).all()
    return docs

@app.delete("/documents/{document_id}")
def delete_document(document_id: int, db: Session = Depends(database.get_db), current_user: models.User = Depends(auth.get_current_user)):
    doc = db.query(models.Document).filter(models.Document.id == document_id, models.Document.user_id == current_user.id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # 1. Delete from Qdrant
    try:
        qdrant_client.delete(
            collection_name=COLLECTION_NAME,
            points_selector=qdrant_models.Filter(
                must=[
                    qdrant_models.FieldCondition(
                        key="metadata.document_id",
                        match=qdrant_models.MatchValue(value=document_id)
                    )
                ]
            )
        )
    except Exception as e:
        print(f"Error deleting from Qdrant: {e}")
        # Continue deleting from DB even if Qdrant fails

    # 2. Delete from Postgres
    db.delete(doc)
    db.commit()
    return {"message": "Document deleted successfully"}

@app.get("/me", response_model=schemas.UserOut)
def read_users_me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user


@app.patch("/me", response_model=schemas.UserOut)
def patch_users_me(
    body: schemas.UserMePatch,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    if body.voice_twilio_number is not None:
        v = body.voice_twilio_number.strip() or None
        if v and not v.startswith("+"):
            v = "+" + v.lstrip("+")
        if v:
            taken = (
                db.query(models.User)
                .filter(
                    models.User.voice_twilio_number == v,
                    models.User.id != current_user.id,
                )
                .first()
            )
            if taken:
                raise HTTPException(
                    status_code=409,
                    detail="That Twilio number is already assigned to another organization",
                )
        current_user.voice_twilio_number = v
        db.add(current_user)
        db.commit()
        db.refresh(current_user)
    return current_user