# RAG improvement results

Scores are macro-averaged across the four evaluation domains (400 questions).
Blank cells mean the metric is not supported by the installed RAGAS version or was not recorded yet.

The 400-question set is fully answerable, so `correct_abstention_rate` cannot be measured here; `unsupported_rate` on this set is treated as incorrect abstention.

| Version | Faithfulness | Answer Relevancy | Context Precision | Context Recall | Answer Correctness | Semantic Similarity | Unsupported Rate | Latency |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline |  |  |  |  |  |  |  |  |
| Top-10 + RRF |  |  |  |  |  |  |  |  |
| + Hybrid BM25 |  |  |  |  |  |  |  |  |
| + Confidence |  |  |  |  |  |  |  |  |
| + Claim Verification |  |  |  |  |  |  |  |  |

## Latency breakdown (ms, mean)

| Version | Retrieve | Rerank | Generate | Verify | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baseline |  |  |  |  |  |
| Top-10 + RRF |  |  |  |  |  |
| + Hybrid BM25 |  |  |  |  |  |
| + Confidence |  |  |  |  |  |
| + Claim Verification |  |  |  |  |  |
