from __future__ import annotations

import math
import re
from dataclasses import dataclass, field

TOKEN_RE = re.compile(r"[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*")


def tokenize(text: str) -> list[str]:
    return [tok.lower() for tok in TOKEN_RE.findall(text or "")]


@dataclass
class Bm25Index:
    doc_ids: list[str]
    doc_tokens: list[list[str]]
    doc_len: list[int]
    avgdl: float
    df: dict[str, int]
    n_docs: int
    k1: float = 1.5
    b: float = 0.75
    text_by_id: dict[str, str] = field(default_factory=dict)

    @classmethod
    def build(cls, documents: list[tuple[str, str]], k1: float = 1.5, b: float = 0.75) -> "Bm25Index":
        doc_ids: list[str] = []
        doc_tokens: list[list[str]] = []
        text_by_id: dict[str, str] = {}
        df: dict[str, int] = {}
        for doc_id, text in documents:
            tokens = tokenize(text)
            doc_ids.append(doc_id)
            doc_tokens.append(tokens)
            text_by_id[doc_id] = text
            for term in set(tokens):
                df[term] = df.get(term, 0) + 1
        lengths = [len(toks) for toks in doc_tokens]
        n_docs = len(doc_ids)
        avgdl = (sum(lengths) / n_docs) if n_docs else 0.0
        return cls(
            doc_ids=doc_ids,
            doc_tokens=doc_tokens,
            doc_len=lengths,
            avgdl=avgdl or 1.0,
            df=df,
            n_docs=n_docs,
            k1=k1,
            b=b,
            text_by_id=text_by_id,
        )

    def _idf(self, term: str) -> float:
        df = self.df.get(term, 0)
        return math.log(1.0 + (self.n_docs - df + 0.5) / (df + 0.5))

    def score_query(self, query: str, top_k: int = 10) -> list[tuple[str, float]]:
        q_terms = tokenize(query)
        if not q_terms or self.n_docs == 0:
            return []
        scores: list[tuple[str, float]] = []
        for i, doc_id in enumerate(self.doc_ids):
            tokens = self.doc_tokens[i]
            if not tokens:
                continue
            tf: dict[str, int] = {}
            for t in tokens:
                tf[t] = tf.get(t, 0) + 1
            dl = self.doc_len[i]
            score = 0.0
            for term in q_terms:
                freq = tf.get(term, 0)
                if freq == 0:
                    continue
                denom = freq + self.k1 * (1.0 - self.b + self.b * dl / self.avgdl)
                score += self._idf(term) * (freq * (self.k1 + 1.0)) / denom
            if score > 0:
                scores.append((doc_id, score))
        scores.sort(key=lambda item: item[1], reverse=True)
        return scores[:top_k]
