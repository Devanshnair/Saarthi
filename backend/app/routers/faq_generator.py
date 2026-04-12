from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
import models, database, auth
from schemas.faq_generator import (
    AIComponentResponse, 
    FAQGenerationState, 
    ChoiceButtonsPayload, 
    ChoiceOption,
    DocumentSelectorPayload,
    DocumentItem,
    FAQBatchSaveRequest
)

router = APIRouter(
    prefix="/api/dashboard/faq-generator",
    tags=["FAQ Generator"]
)

@router.post("/next", response_model=AIComponentResponse)
async def get_next_step(
    state: FAQGenerationState,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
    """
    The main interaction engine. Based on the current state, 
    decides which UI component to return.
    """
    
    # Step 1: Initial Choice - How to generate?
    if state.current_step == 1:
        return AIComponentResponse(
            type="choice_buttons",
            payload=ChoiceButtonsPayload(
                title="How would you like to generate FAQs?",
                options=[
                    ChoiceOption(label="Use existing docs", value="existing_docs"),
                    ChoiceOption(label="New upload / Text", value="new_upload")
                ]
            )
        )

    # Step 2: Branching based on Step 1 choice
    if state.current_step == 2:
        if state.selected_source == "existing_docs":
            # Fetch user documents from DB
            user_docs = db.query(models.Document).filter(models.Document.user_id == current_user.id).all()
            doc_items = [DocumentItem(id=str(d.id), name=d.file_name) for d in user_docs]
            
            return AIComponentResponse(
                type="document_selector",
                payload=DocumentSelectorPayload(documents=doc_items)
            )
        else:
            return AIComponentResponse(
                type="input_prompt",
                payload={
                    "label": "What topics should these FAQs cover?",
                    "placeholder": "e.g. Refund policy, Shipping times..."
                }
            )

    # Step 3: Generation (AI Simulation for now)
    if state.current_step == 3:
        # This is where the LLM logic will live in Phase 2
        # For now, return a placeholder FAQ list to test UI
        mock_faqs = [
            {"id": "mock-1", "question": "What is the return policy?", "answer": "You can return items within 30 days."},
            {"id": "mock-2", "question": "How do I track my order?", "answer": "Check your email for the tracking link."}
        ]
        return AIComponentResponse(
            type="faq_list",
            payload={"faqs": mock_faqs}
        )

    # Step 4: Confirmation
    if state.current_step == 4:
        return AIComponentResponse(
            type="confirmation",
            payload={
                "message": "Ready to save these FAQs to your knowledge base?",
                "actions": ["Save", "Regenerate"]
            }
        )

    # placeholder for next phases
    raise HTTPException(status_code=400, detail="Step not implemented yet.")

@router.post("/save")
async def save_generated_faqs(
    request: FAQBatchSaveRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
    """
    Final step: Save the approved FAQs to the database.
    """
    for faq_data in request.faqs:
        new_faq = models.FAQ(
            user_id=current_user.id,
            question=faq_data.question,
            answer=faq_data.answer,
            category="AI Generated"
        )
        db.add(new_faq)
    
    db.commit()
    return {"status": "success", "message": f"Saved {len(request.faqs)} FAQs"}
