from pydantic import BaseModel, Field
from typing import List, Optional, Union, Literal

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
    actions: List[str]

class AIComponent(BaseModel):
    type: Literal["choice_buttons", "document_selector", "input_prompt", "faq_list", "confirmation"]
    payload: Union[
        ChoiceButtonsPayload, 
        DocumentSelectorPayload, 
        InputPromptPayload, 
        FAQListPayload, 
        ConfirmationPayload
    ]

class AIComponentResponse(BaseModel):
    next_step: int
    content: str
    components: List[AIComponent]

class FAQGenerationState(BaseModel):
    current_step: int = 1
    selected_source: Optional[str] = None
    selected_document_ids: List[str] = Field(default_factory=list)
    generated_faqs: List[FAQItem] = Field(default_factory=list)
    input_prompt: Optional[str] = None
    
class FAQBatchSaveRequest(BaseModel):
    faqs: List[FAQItem]
