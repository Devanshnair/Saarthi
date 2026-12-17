# RAG evaluation data

This directory contains the four source PDFs and the verified RAGAS question set.

- `source_documents/` contains the PDFs used for retrieval.
- `ground_truth/` contains one 100-item JSON checkpoint per PDF.
- `rag_test_dataset.json` contains all 400 items in one RAGAS-ready dataset.
- `rag_test_progress.md` records generation and two-pass verification status.

Each item has `question`, `ground_truth`, `source_pages`, and `verified_passes: 2`.

`backend/chatbot_eval.py` runs the modular RAG pipeline against all four domains (400 questions) unless you pass `--pdf` / `RAG_EVAL_PDF`.

```bash
python chatbot_eval.py --phase baseline
python chatbot_eval.py --phase phase1
python chatbot_eval.py --phase all
python chatbot_eval.py --phase baseline --limit 2 --sleep 0
```

Results are written to `rag_improvement_results.md` and `rag_improvement_results.json`. Production chat uses `RAG_PHASE` (`baseline` | `phase1` | `phase2` | `phase3` | `phase4`, default `phase4`).
