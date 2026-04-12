from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
import uuid
import database, auth, models
from schemas.faq_generator import (
    AIComponentResponse,
    AIComponent,
    FAQGenerationState,
    ChoiceButtonsPayload,
    ChoiceOption,
    DocumentSelectorPayload,
    DocumentItem,
    FAQListPayload,
    FAQItem,
    InputPromptPayload,
    ConfirmationPayload,
    FAQBatchSaveRequest
)
from services.retrieval_service import generate_faqs_from_docs, generate_faqs_from_topic

router = APIRouter()

@router.post("/api/dashboard/faq-generator/next", response_model=AIComponentResponse)
async def get_next_step(
    state: FAQGenerationState,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
    print("Received state:", state.model_dump())
    components = []
    
    if state.current_step == 1:
        components.append(
            AIComponent(
                type="choice_buttons",
                payload=ChoiceButtonsPayload(
                    title="How would you like to generate FAQs?",
                    options=[
                        ChoiceOption(label="From Existing Documents", value="existing_docs"),
                        ChoiceOption(label="From a specific Topic", value="new_upload")
                    ]
                )
            )
        )
        return AIComponentResponse(
            next_step=2,
            content="Let's generate some FAQs. How would you like to start?",
            components=components
        )

    if state.current_step == 2:
        if state.selected_source == "existing_docs":
            user_docs = db.query(models.Document).filter(models.Document.user_id == current_user.id).all()
            doc_items = [DocumentItem(id=str(d.id), name=d.file_name) for d in user_docs]
            components.append(
                AIComponent(
                    type="document_selector",
                    payload=DocumentSelectorPayload(documents=doc_items)
                )
            )
            return AIComponentResponse(
                next_step=3,
                content="Select the documents you want to extract FAQs from.",
                components=components
            )
        else:
            components.append(
                AIComponent(
                    type="input_prompt",
                    payload=InputPromptPayload(
                        label="What topic should these FAQs cover?",
                        placeholder="e.g. Refund policy, Shipping times..."
                    )
                )
            )
            return AIComponentResponse(
                next_step=3,
                content="Please enter the topic you want to generate FAQs for.",
                components=components
            )

    if state.current_step == 3:
        if state.input_prompt and state.input_prompt.lower().startswith("approve"):
            # They already saved via the save endpoint, just return confirmation
            return AIComponentResponse(
                next_step=4,
                content="Success! I've synchronized the selected FAQ pairs with your organization's live knowledge base.",
                components=[
                    AIComponent(
                        type="confirmation",
                        payload=ConfirmationPayload(
                            message=f"FAQ pairs successfully added to your library.",
                            actions=["Done"]
                        )
                    )
                ]
            )
        elif state.input_prompt and state.input_prompt.lower().startswith("discard"):
            # Go back to step 1
            return AIComponentResponse(
                next_step=1,
                content="Alright, I've discarded those drafts. Let's start fresh. What would you like to use for context this time?",
                components=[
                    AIComponent(
                        type="choice_buttons",
                        payload=ChoiceButtonsPayload(
                            title="How would you like to generate FAQs?",
                            options=[
                                ChoiceOption(label="From Existing Documents", value="existing_docs"),
                                ChoiceOption(label="From a specific Topic", value="new_upload")
                            ]
                        )
                    )
                ]
            )
            
        faqs = []
        if state.selected_document_ids:
            faqs_dict = await generate_faqs_from_docs(state.selected_document_ids, current_user.id)
            for f in faqs_dict:
                faqs.append(FAQItem(id=str(uuid.uuid4()), question=f.get('question', ''), answer=f.get('answer', '')))
        elif state.input_prompt:
            faqs_dict = await generate_faqs_from_topic(state.input_prompt, current_user.id)
            for f in faqs_dict:
                faqs.append(FAQItem(id=str(uuid.uuid4()), question=f.get('question', ''), answer=f.get('answer', '')))
        
        components.append(
            AIComponent(
                type="faq_list",
                payload=FAQListPayload(faqs=faqs)
            )
        )
        components.append(
            AIComponent(
                type="confirmation",
                payload=ConfirmationPayload(
                    message="Ready to save these FAQs to your knowledge base?",
                    actions=["Save"]
                )
            )
        )
        return AIComponentResponse(
            next_step=4,
            content="Here are the generated FAQs:",
            components=components
        )

    raise HTTPException(status_code=400, detail="Invalid step.")

@router.post("/api/dashboard/faq-generator/save")
async def save_generated_faqs(
    request: FAQBatchSaveRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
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
