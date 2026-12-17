from __future__ import annotations

import os
from dataclasses import dataclass
from enum import Enum


class RagPhase(str, Enum):
    BASELINE = "baseline"
    PHASE1 = "phase1"
    PHASE2 = "phase2"
    PHASE3 = "phase3"
    PHASE4 = "phase4"


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _env_float(name: str, default: float) -> float:
    raw = os.getenv(name)
    if raw is None:
        return default
    try:
        return float(raw)
    except ValueError:
        return default


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None:
        return default
    try:
        return int(raw)
    except ValueError:
        return default


@dataclass(frozen=True)
class RagConfig:
    phase: RagPhase = RagPhase.BASELINE
    candidate_k: int = 3
    final_k: int = 3
    rrf_k: int = 60
    confidence_threshold: float = 0.38
    enable_rrf: bool = False
    enable_hybrid_bm25: bool = False
    enable_confidence: bool = False
    enable_claim_verify: bool = False
    enable_citations: bool = False
    max_verify_retries: int = 1

    @classmethod
    def from_phase(cls, phase: RagPhase | str) -> "RagConfig":
        if isinstance(phase, RagPhase):
            phase_enum = phase
        else:
            phase_enum = RagPhase(str(phase).strip().lower())
        if phase_enum == RagPhase.BASELINE:
            return cls(phase=phase_enum, candidate_k=3, final_k=3)
        if phase_enum == RagPhase.PHASE1:
            return cls(
                phase=phase_enum,
                candidate_k=10,
                final_k=3,
                enable_rrf=True,
            )
        if phase_enum == RagPhase.PHASE2:
            return cls(
                phase=phase_enum,
                candidate_k=10,
                final_k=3,
                enable_rrf=True,
                enable_hybrid_bm25=True,
            )
        if phase_enum == RagPhase.PHASE3:
            return cls(
                phase=phase_enum,
                candidate_k=10,
                final_k=3,
                enable_rrf=True,
                enable_hybrid_bm25=True,
                enable_confidence=True,
            )
        return cls(
            phase=phase_enum,
            candidate_k=10,
            final_k=3,
            enable_rrf=True,
            enable_hybrid_bm25=True,
            enable_confidence=True,
            enable_claim_verify=True,
            enable_citations=True,
        )

    @classmethod
    def from_env(cls) -> "RagConfig":
        phase = os.getenv("RAG_PHASE", "phase4").strip().lower()
        try:
            cfg = cls.from_phase(phase)
        except ValueError:
            cfg = cls.from_phase(RagPhase.PHASE4)
        return cls(
            phase=cfg.phase,
            candidate_k=_env_int("RAG_CANDIDATE_K", cfg.candidate_k),
            final_k=_env_int("RAG_FINAL_K", cfg.final_k),
            rrf_k=_env_int("RAG_RRF_K", cfg.rrf_k),
            confidence_threshold=_env_float("RAG_CONFIDENCE_THRESHOLD", cfg.confidence_threshold),
            enable_rrf=_env_bool("RAG_ENABLE_RRF", cfg.enable_rrf),
            enable_hybrid_bm25=_env_bool("RAG_ENABLE_HYBRID", cfg.enable_hybrid_bm25),
            enable_confidence=_env_bool("RAG_ENABLE_CONFIDENCE", cfg.enable_confidence),
            enable_claim_verify=_env_bool("RAG_ENABLE_CLAIM_VERIFY", cfg.enable_claim_verify),
            enable_citations=_env_bool("RAG_ENABLE_CITATIONS", cfg.enable_citations),
            max_verify_retries=_env_int("RAG_VERIFY_RETRIES", cfg.max_verify_retries),
        )


ABSTAIN_CHAT = (
    "Sorry I cannot help you with that. If you would like a human agent to follow up, "
    "please reply with your email address."
)
ABSTAIN_VOICE = (
    "I'm sorry, I don't have that information. Would you like to leave your email for a human agent?"
)
ESCALATION_SIGNAL = "[ESCALATE]"
