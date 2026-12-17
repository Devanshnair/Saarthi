from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Optional


@dataclass
class RetrievedChunk:
    point_id: str
    text: str
    user_id: Optional[int] = None
    document_id: Optional[str] = None
    file_name: Optional[str] = None
    page: Optional[int] = None
    dense_score: Optional[float] = None
    bm25_score: Optional[float] = None
    rrf_score: Optional[float] = None
    source_tag: Optional[str] = None
    payload: dict[str, Any] = field(default_factory=dict)

    def citation_label(self) -> str:
        name = self.file_name or "knowledge base"
        if self.page is not None:
            return f"{name} (p. {self.page})"
        return name


@dataclass
class LatencyBreakdown:
    retrieve_ms: float = 0.0
    rerank_ms: float = 0.0
    generate_ms: float = 0.0
    verify_ms: float = 0.0
    total_ms: float = 0.0


@dataclass
class ClaimCheck:
    claim: str
    supported: bool
    evidence: str = ""
    source_tag: Optional[str] = None


@dataclass
class ClaimExtraction:
    """Result of the claim extractor, including whether its JSON was valid."""

    claims: list[str] = field(default_factory=list)
    parsed: bool = False


@dataclass
class RagResult:
    answer: str
    contexts: list[str]
    chunks: list[RetrievedChunk]
    abstained: bool = False
    escalate: bool = False
    confidence: float = 0.0
    latency: LatencyBreakdown = field(default_factory=LatencyBreakdown)
    claims: list[ClaimCheck] = field(default_factory=list)
    unsupported_claim_rate: Optional[float] = None
    claim_verification_pass_rate: Optional[float] = None
    citation_coverage: Optional[float] = None
