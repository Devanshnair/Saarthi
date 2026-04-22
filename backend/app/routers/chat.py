from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app import database, models, schemas
from app.services.retrieval_service import retrieve_and_answer

router = APIRouter(prefix="/api/public/chat", tags=["Public Chat"])

@router.post("/{api_key}", response_model=schemas.ChatResponse)
async def public_chat(api_key: str, request: schemas.ChatRequest, db: Session = Depends(database.get_db)):
    # 1. Look up org by api_key
    user = db.query(models.User).filter(models.User.api_key == api_key).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid widget API key"
        )
    
    # 2. In a real app we'd save the chat session and message here.
    # We will simulate the Retrieval / LLM Answer directly now.
    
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
