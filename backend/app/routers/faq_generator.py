from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app import auth, database, models
from app.schemas.faq_generator import FAQBatchSaveRequest, FAQGenerationState
from app.services.faq_generation_service import compute_faq_wizard_response

router = APIRouter()


@router.post("/api/dashboard/faq-generator/next")
async def get_next_step(
    state: FAQGenerationState,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    try:
        return await compute_faq_wizard_response(state, current_user, db)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) from e


@router.post("/api/dashboard/faq-generator/save")
async def save_generated_faqs(
    request: FAQBatchSaveRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    default_cat = (request.default_category or "").strip() or "AI Generated"
    for faq_data in request.faqs:
        row_cat = (faq_data.category or "").strip() or default_cat
        new_faq = models.FAQ(
            user_id=current_user.id,
            question=faq_data.question,
            answer=faq_data.answer,
            category=row_cat,
        )
        db.add(new_faq)
    db.commit()
    return {"status": "success", "message": f"Saved {len(request.faqs)} FAQs"}
