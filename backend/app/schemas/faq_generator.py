from pydantic import BaseModel, Field
from typing import List, Optional, Union, Literal
from uuid import UUID

# --- Component Payloads ---

class ChoiceOption(BaseModel):
    label: str
    value: str

class ChoiceButtonsPayload(BaseModel):
    title: str
    options: List[ChoiceOption]

class DocumentItem(BaseModel):
    id: str
    name: str

class DocumentSelectorPayload(BaseModel):
    documents: List[DocumentItem]

class InputPromptPayload(BaseModel):
    label: str
    placeholder: str

class FAQItem(BaseModel):
    id: str
    question: str
    answer: str

class FAQListPayload(BaseModel):
    faqs: List[FAQItem]

class ConfirmationPayload(BaseModel):
    message: str
    actions: List[str] # ["Save", "Regenerate"]

# --- Main AI Component Response ---

class AIComponentResponse(BaseModel):
    type: Literal["choice_buttons", "document_selector", "input_prompt", "faq_list", "confirmation"]
    payload: Union[
        ChoiceButtonsPayload, 
        DocumentSelectorPayload, 
        InputPromptPayload, 
        FAQListPayload, 
        ConfirmationPayload
    ]

# --- State Persistence (for multi-step flows) ---

class FAQGenerationState(BaseModel):
    current_step: int = 1
    selected_source: Optional[str] = None
    selected_document_id: Optional[str] = None
    generated_faqs: List[FAQItem] = Field(default_factory=list)
    
class FAQBatchSaveRequest(BaseModel):
    faqs: List[FAQItem]
