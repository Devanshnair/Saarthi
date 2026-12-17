# RAG test-data build progress

Purpose: track the 400-question ground-truth build for `backend/chatbot_eval.py`.

## Verification standard

- Each question is grounded only in its source PDF and records the source page(s).
- `verified_passes: 2` means the question and answer were checked once immediately after drafting and once again against the page-level extraction before the document was marked complete.
- The PDFs contain text-based tables. The in-app browser renderer was unavailable, so no browser screenshots could be captured. Table values were cross-checked against the surrounding prose and repeated table headers/rows using `pypdf` page extraction.

## Status

| Source document | Questions generated | Verification pass 1 | Verification pass 2 | Status |
|---|---:|---:|---:|---|
| CloudSync Service Level Agreement (SLA) & API Limits.pdf | 100/100 | complete | complete | complete |
| SkillStream Course Policies & Technical Requirements 2024.pdf | 100/100 | complete | complete | complete |
| ThreadBox Shipping and Returns Guide.pdf | 100/100 | complete | complete | complete |
| VaultPay Dispute Resolution & Fee Schedule.pdf | 100/100 | complete | complete | complete |

The committed per-document JSON files are the durable checkpoints. The aggregate dataset is rebuilt only from documents marked complete.

## Final aggregate

- Per-document checkpoints: 4
- Total verified questions: 400
- Questions per document: 100
- Verification passes per question: 2
- RAGAS consumer: `backend/chatbot_eval.py`
