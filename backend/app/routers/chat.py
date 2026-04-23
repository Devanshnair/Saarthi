"""
routers/chat.py — Legacy public chat endpoint.
DEPRECATED: Use app.routers.public_widget for all widget-based chat interactions.
This file is kept for backward compatibility if any external API consumers are 
still hitting the old /api/public/chat/{api_key} endpoint, but it is 
no longer the primary path for the support widget.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app import database, models, schemas
from app.services.retrieval_service import retrieve_and_answer

router = APIRouter(prefix="/api/legacy/chat", tags=["Legacy Chat"])

@router.post("/{api_key}", response_model=schemas.ChatResponse)
async def public_chat(api_key: str, request: schemas.ChatRequest, db: Session = Depends(database.get_db)):
    """Old stateless chat endpoint. Moved to /api/legacy/chat to avoid route collisions."""
    user = db.query(models.User).filter(models.User.api_key == api_key).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid widget API key"
        )
    
    try:
        answer = await retrieve_and_answer(
            message=request.message,
            user_id=user.id,
            company_name=user.company_name,
            db=db
        )
        return schemas.ChatResponse(answer=answer)
    except Exception as e:
        print(f"Error generating answer: {e}")
        raise HTTPException(status_code=500, detail="Failed to get AI generation")
