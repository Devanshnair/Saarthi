from pydantic import BaseModel, Field, field_validator
from typing import Any, List, Optional, Union, Literal

class ChoiceOption(BaseModel):
    label: str
    value: str

class ChoiceButtonsPayload(BaseModel):
    title: str
    options: List[ChoiceOption]

class DocumentItem(BaseModel):
    id: str
    name: str
    type: Optional[str] = None
    size: Optional[str] = None

class DocumentSelectorPayload(BaseModel):
    title: str = "Knowledge Base Documents"
    documents: List[DocumentItem]

class InputPromptPayload(BaseModel):
    label: str
    placeholder: str
    title: Optional[str] = None
    description: Optional[str] = None


class CategoryOption(BaseModel):
    label: str
    value: str


class CategorySelectorPayload(BaseModel):
    title: str = "FAQ category"
    description: Optional[str] = None
    categories: List[CategoryOption]


class FAQItem(BaseModel):
    id: str
    question: str
    answer: str
    category: Optional[str] = None

class FAQListPayload(BaseModel):
    faqs: List[FAQItem]

class ConfirmationPayload(BaseModel):
    message: str
    actions: List[str]

class AIComponent(BaseModel):
    type: Literal[
        "choice_buttons",
        "document_selector",
        "input_prompt",
        "category_selector",
        "faq_list",
        "confirmation",
    ]
    payload: Union[
        ChoiceButtonsPayload,
        DocumentSelectorPayload,
        InputPromptPayload,
        CategorySelectorPayload,
        FAQListPayload,
        ConfirmationPayload,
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
    """Persisted topic for the topic/upload-without-docs path (sent on follow-up requests)."""
    topic_context: Optional[str] = None
    """Slug: all | orders | account | refunds | shipping | technical"""
    faq_category: Optional[str] = None

    @field_validator("selected_document_ids", mode="before")
    @classmethod
    def coerce_document_ids_to_str(cls, v: Any) -> List[str]:
        """JSON may send numeric ids (upload_document returns integer id)."""
        if v is None:
            return []
        if not isinstance(v, list):
            return [str(v)]
        return [str(x) for x in v]

class FAQBatchSaveRequest(BaseModel):
    faqs: List[FAQItem]
    """Default Postgres category when FAQ rows omit per-item category."""
    default_category: Optional[str] = None
