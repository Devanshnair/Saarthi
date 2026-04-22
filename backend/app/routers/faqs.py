from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID
from app import models, database, auth
from app.schemas.faq import FAQOut, FAQCreate, FAQUpdate, FAQDraftRequest, FAQDraftResponse
from app.services.retrieval_service import retrieve_and_answer

router = APIRouter(
    prefix="/api/dashboard/faqs",
    tags=["FAQs Management"]
)

@router.get("", response_model=List[FAQOut])
async def get_faqs(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
    faqs = db.query(models.FAQ).filter(models.FAQ.user_id == current_user.id).all()
    return faqs

@router.post("", response_model=FAQOut)
async def create_faq(
    faq_in: FAQCreate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
    new_faq = models.FAQ(
        user_id=current_user.id,
        question=faq_in.question,
        answer=faq_in.answer,
        category=faq_in.category
    )
    db.add(new_faq)
    db.commit()
    db.refresh(new_faq)
    return new_faq

@router.put("/{faq_id}", response_model=FAQOut)
async def update_faq(
    faq_id: UUID,
    faq_in: FAQUpdate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
    faq = db.query(models.FAQ).filter(models.FAQ.id == faq_id, models.FAQ.user_id == current_user.id).first()
    if not faq:
        raise HTTPException(status_code=404, detail="FAQ not found")
        
    if faq_in.question is not None:
        faq.question = faq_in.question
    if faq_in.answer is not None:
        faq.answer = faq_in.answer
    if faq_in.category is not None:
        faq.category = faq_in.category
        
    db.commit()
    db.refresh(faq)
    return faq

@router.delete("/{faq_id}")
async def delete_faq(
    faq_id: UUID,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
    faq = db.query(models.FAQ).filter(models.FAQ.id == faq_id, models.FAQ.user_id == current_user.id).first()
    if not faq:
        raise HTTPException(status_code=404, detail="FAQ not found")
        
    db.delete(faq)
    db.commit()
    return {"status": "success"}

@router.post("/draft", response_model=FAQDraftResponse)
async def draft_faq_answer(
    req: FAQDraftRequest,
    current_user: models.User = Depends(auth.get_current_user), db: Session = Depends(database.get_db)
):
    # Overwrite company_name/instruction slightly to fit an FAQ format if desired,
    # but the normal retrival logic works just fine
    answer = await retrieve_and_answer(req.question, current_user.id, current_user.company_name, db=db)
    return FAQDraftResponse(answer=answer)
