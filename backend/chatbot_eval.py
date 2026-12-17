import argparse
import json
import os
import sys
import time
from pathlib import Path
from statistics import mean

from datasets import Dataset
from dotenv import load_dotenv
from langchain_community.document_loaders import PyPDFLoader
from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings
from langchain_qdrant import QdrantVectorStore
from langchain_text_splitters import RecursiveCharacterTextSplitter
from ragas import evaluate
from ragas.embeddings import LangchainEmbeddingsWrapper
from ragas.llms import LangchainLLMWrapper
from ragas.metrics import answer_relevancy, context_precision, context_recall, faithfulness
from ragas.run_config import RunConfig

load_dotenv()

BACKEND_ROOT = Path(__file__).resolve().parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.services.rag.config import ABSTAIN_CHAT, RagConfig, RagPhase
from app.services.rag.corpus import invalidate_bm25_cache
from app.services.rag.pipeline import run_rag_pipeline

EVAL_DATASET_PATH = BACKEND_ROOT / "evaluation_data" / "rag_test_dataset.json"
SOURCE_DIR = BACKEND_ROOT / "evaluation_data" / "source_documents"
RESULTS_JSON = BACKEND_ROOT / "evaluation_data" / "rag_improvement_results.json"
RESULTS_MD = BACKEND_ROOT / "evaluation_data" / "rag_improvement_results.md"

USER_ID = 1
PHASE_LABELS = {
    "baseline": "Baseline",
    "phase1": "Top-10 + RRF",
    "phase2": "+ Hybrid BM25",
    "phase3": "+ Confidence",
    "phase4": "+ Claim Verification",
}

COMPANY_BY_PREFIX = {
    "CloudSync": "CloudSync",
    "SkillStream": "SkillStream",
    "ThreadBox": "ThreadBox",
    "VaultPay": "VaultPay",
}

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
embeddings = GoogleGenerativeAIEmbeddings(model="gemini-embedding-001")
eval_llm = ChatGoogleGenerativeAI(model="models/gemini-flash-lite-latest", temperature=0.2)
ragas_llm = LangchainLLMWrapper(eval_llm)
ragas_emb = LangchainEmbeddingsWrapper(embeddings)


def _load_ragas_metrics():
    metrics = [faithfulness, answer_relevancy, context_precision, context_recall]
    names = ["faithfulness", "answer_relevancy", "context_precision", "context_recall"]
    extra = [
        ("answer_correctness", "answer_correctness"),
        ("answer_similarity", "answer_similarity"),
        ("semantic_similarity", "semantic_similarity"),
    ]
    import importlib

    ragas_metrics = importlib.import_module("ragas.metrics")
    for attr, label in extra:
        obj = getattr(ragas_metrics, attr, None)
        if obj is not None:
            metrics.append(obj)
            names.append(label)
    return metrics, names


def company_for_pdf(pdf_name: str) -> str:
    for prefix, company in COMPANY_BY_PREFIX.items():
        if pdf_name.startswith(prefix):
            return company
    return "SupportOS"


def load_dataset():
    if not EVAL_DATASET_PATH.exists():
        raise FileNotFoundError(f"Evaluation dataset not found: {EVAL_DATASET_PATH}")
    return json.loads(EVAL_DATASET_PATH.read_text(encoding="utf-8"))


def prepare_eval_vectorstore(file_path: Path, company_name: str, collection_name: str):
    print(f"Loading and chunking: {file_path.name}")
    loader = PyPDFLoader(str(file_path))
    pages = loader.load()
    splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
    chunks = splitter.split_documents(pages)
    for chunk in chunks:
        chunk.metadata["user_id"] = USER_ID
        chunk.metadata["company_name"] = company_name
        chunk.metadata["file_name"] = file_path.name
    vectorstore = QdrantVectorStore.from_documents(
        chunks,
        embeddings,
        location=":memory:",
        collection_name=collection_name,
    )
    invalidate_bm25_cache(collection_name=collection_name, user_id=USER_ID)
    return vectorstore


def is_abstention(answer: str) -> bool:
    text = (answer or "").lower()
    return (
        "sorry i cannot help you with that" in text
        or ABSTAIN_CHAT.lower() in text
        or "don't have that information" in text
        or "do not have that information" in text
    )


def run_pipeline_on_samples(client, collection_name, samples, company_name, config: RagConfig, sleep_s: float):
    eval_data = []
    latencies = []
    claim_unsupported = []
    citation_cov = []
    abstentions = 0

    print(f"Running {config.phase.value} on {len(samples)} samples for {company_name}...")
    for i, item in enumerate(samples, start=1):
        query = item["question"]
        query_vector = embeddings.embed_query(query)
        result = run_rag_pipeline(
            message=query,
            user_id=USER_ID,
            company_name=company_name,
            query_vector=query_vector,
            client=client,
            collection_name=collection_name,
            config=config,
            is_voice=False,
            append_escalate_signal=False,
        )
        answer = result.answer or "Sorry I cannot help you with that"
        if is_abstention(answer):
            abstentions += 1
        latencies.append(
            {
                "retrieve_ms": result.latency.retrieve_ms,
                "rerank_ms": result.latency.rerank_ms,
                "generate_ms": result.latency.generate_ms,
                "verify_ms": result.latency.verify_ms,
                "total_ms": result.latency.total_ms,
            }
        )
        if result.unsupported_claim_rate is not None:
            claim_unsupported.append(result.unsupported_claim_rate)
        if result.citation_coverage is not None:
            citation_cov.append(result.citation_coverage)

        eval_data.append(
            {
                "user_input": query,
                "retrieved_contexts": result.contexts or [""],
                "response": answer,
                "reference": item["ground_truth"],
            }
        )
        print(f"  [{i}/{len(samples)}] {query[:64]}...")
        if sleep_s > 0:
            time.sleep(sleep_s)

    custom = {
        "unsupported_rate": abstentions / len(samples) if samples else 0.0,
        "incorrect_abstention_rate": abstentions / len(samples) if samples else 0.0,
        "correct_abstention_rate": None,
        "latency_retrieve_ms": mean(x["retrieve_ms"] for x in latencies) if latencies else 0.0,
        "latency_rerank_ms": mean(x["rerank_ms"] for x in latencies) if latencies else 0.0,
        "latency_generate_ms": mean(x["generate_ms"] for x in latencies) if latencies else 0.0,
        "latency_verify_ms": mean(x["verify_ms"] for x in latencies) if latencies else 0.0,
        "latency_total_ms": mean(x["total_ms"] for x in latencies) if latencies else 0.0,
        "unsupported_claim_rate": mean(claim_unsupported) if claim_unsupported else None,
        "citation_coverage": mean(citation_cov) if citation_cov else None,
        "n": len(samples),
    }
    return eval_data, custom


def ragas_scores(eval_data, metric_names):
    metrics, _names = _load_ragas_metrics()
    dataset = Dataset.from_list(eval_data)
    run_config = RunConfig(timeout=240, max_retries=15, max_workers=1)
    print("Running Ragas evaluation...")
    score = evaluate(
        dataset=dataset,
        metrics=metrics,
        llm=ragas_llm,
        embeddings=ragas_emb,
        column_map={
            "question": "user_input",
            "answer": "response",
            "contexts": "retrieved_contexts",
            "ground_truth": "reference",
        },
        run_config=run_config,
        raise_exceptions=False,
        show_progress=True,
    )
    raw = score.to_pandas().mean(numeric_only=True).to_dict()
    out = {}
    for name in metric_names:
        if name in raw and raw[name] == raw[name]:  # drop NaN
            out[name] = float(raw[name])
        else:
            match = next((k for k in raw if name in k and raw[k] == raw[k]), None)
            if match:
                out[name] = float(raw[match])
    if "answer_similarity" in raw and raw["answer_similarity"] == raw["answer_similarity"]:
        out.setdefault("answer_similarity", float(raw["answer_similarity"]))
    return out


def load_results():
    if RESULTS_JSON.exists():
        return json.loads(RESULTS_JSON.read_text(encoding="utf-8"))
    return {"versions": {}, "notes": "This benchmark is fully answerable, so abstention is treated as incorrect abstention."}


def write_results_md(store: dict):
    headers = [
        "Version",
        "Faithfulness",
        "Answer Relevancy",
        "Context Precision",
        "Context Recall",
        "Answer Correctness",
        "Semantic Similarity",
        "Unsupported Rate",
        "Latency",
    ]
    keys = [
        "faithfulness",
        "answer_relevancy",
        "context_precision",
        "context_recall",
        "answer_correctness",
        "semantic_similarity",
        "unsupported_rate",
        "latency",
    ]
    lines = [
        "# RAG improvement results",
        "",
        "Scores are macro-averaged across the four evaluation domains (400 questions).",
        "Blank cells mean the metric is not supported by the installed RAGAS version or was not recorded yet.",
        "",
        "The 400-question set is fully answerable, so `correct_abstention_rate` cannot be measured here; "
        "`unsupported_rate` on this set is treated as incorrect abstention.",
        "",
        "| " + " | ".join(headers) + " |",
        "| " + " | ".join(["---"] + [("---:") ] * (len(headers) - 1)) + " |",
    ]
    for phase in ["baseline", "phase1", "phase2", "phase3", "phase4"]:
        row = store.get("versions", {}).get(phase, {})
        cells = [PHASE_LABELS[phase]]
        for key in keys:
            val = row.get(key)
            cells.append("" if val is None else f"{val:.3f}" if isinstance(val, float) else str(val))
        lines.append("| " + " | ".join(cells) + " |")

    lines.extend(
        [
            "",
            "## Latency breakdown (ms, mean)",
            "",
            "| Version | Retrieve | Rerank | Generate | Verify | Total |",
            "| --- | ---: | ---: | ---: | ---: | ---: |",
        ]
    )
    for phase in ["baseline", "phase1", "phase2", "phase3", "phase4"]:
        row = store.get("versions", {}).get(phase, {})
        lat = row.get("latency_breakdown") or {}
        def fmt(k):
            v = lat.get(k)
            return "" if v is None else f"{v:.1f}"
        lines.append(
            f"| {PHASE_LABELS[phase]} | {fmt('retrieve_ms')} | {fmt('rerank_ms')} | "
            f"{fmt('generate_ms')} | {fmt('verify_ms')} | {fmt('total_ms')} |"
        )
    RESULTS_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")


def persist_phase(phase: str, summary: dict):
    store = load_results()
    store.setdefault("versions", {})[phase] = summary
    RESULTS_JSON.write_text(json.dumps(store, indent=2), encoding="utf-8")
    write_results_md(store)


def evaluate_phase(phase: str, limit: int | None, sleep_s: float, pdf_filter: str | None):
    if not GOOGLE_API_KEY:
        raise RuntimeError("GOOGLE_API_KEY is not set; cannot run evaluation.")

    config = RagConfig.from_phase(phase)
    dataset = load_dataset()
    items = dataset["items"]
    grouped: dict[str, list] = {}
    for item in items:
        grouped.setdefault(item["source_document"], []).append(item)

    all_eval = []
    custom_rows = []
    metric_names = _load_ragas_metrics()[1]

    for source_name, samples in grouped.items():
        if pdf_filter and Path(pdf_filter).name != source_name and pdf_filter not in source_name:
            continue
        pdf_path = SOURCE_DIR / source_name
        if not pdf_path.exists():
            print(f"Skipping missing PDF: {pdf_path}")
            continue
        if limit:
            samples = samples[:limit]
        company = company_for_pdf(source_name)
        collection = f"EVAL_{phase}_{company}"
        vectorstore = prepare_eval_vectorstore(pdf_path, company, collection)
        client = getattr(vectorstore, "client", None) or getattr(vectorstore, "_client", None)
        if client is None:
            raise RuntimeError("Could not access the in-memory Qdrant client from QdrantVectorStore.")
        eval_data, custom = run_pipeline_on_samples(
            client, collection, samples, company, config, sleep_s
        )
        all_eval.extend(eval_data)
        custom_rows.append(custom)

    if not all_eval:
        raise RuntimeError("No evaluation samples were produced. Check source PDFs.")

    scores = ragas_scores(all_eval, metric_names)
    semantic = scores.get("answer_similarity", scores.get("semantic_similarity"))
    summary = {
        "label": PHASE_LABELS[phase],
        "n": len(all_eval),
        "faithfulness": scores.get("faithfulness"),
        "answer_relevancy": scores.get("answer_relevancy"),
        "context_precision": scores.get("context_precision"),
        "context_recall": scores.get("context_recall"),
        "answer_correctness": scores.get("answer_correctness"),
        "semantic_similarity": semantic,
        "unsupported_rate": mean(r["unsupported_rate"] for r in custom_rows),
        "incorrect_abstention_rate": mean(r["incorrect_abstention_rate"] for r in custom_rows),
        "correct_abstention_rate": None,
        "unsupported_claim_rate": mean(
            r["unsupported_claim_rate"] for r in custom_rows if r["unsupported_claim_rate"] is not None
        )
        if any(r["unsupported_claim_rate"] is not None for r in custom_rows)
        else None,
        "citation_coverage": mean(
            r["citation_coverage"] for r in custom_rows if r["citation_coverage"] is not None
        )
        if any(r["citation_coverage"] is not None for r in custom_rows)
        else None,
        "latency": mean(r["latency_total_ms"] for r in custom_rows) / 1000.0,
        "latency_breakdown": {
            "retrieve_ms": mean(r["latency_retrieve_ms"] for r in custom_rows),
            "rerank_ms": mean(r["latency_rerank_ms"] for r in custom_rows),
            "generate_ms": mean(r["latency_generate_ms"] for r in custom_rows),
            "verify_ms": mean(r["latency_verify_ms"] for r in custom_rows),
            "total_ms": mean(r["latency_total_ms"] for r in custom_rows),
        },
        "ragas_raw": scores,
        "partial": bool(limit or pdf_filter),
    }
    if limit or pdf_filter:
        print("Partial run; not writing official comparison table.")
    else:
        persist_phase(phase, summary)
    print(json.dumps(summary, indent=2))
    return summary


def parse_args():
    parser = argparse.ArgumentParser(description="SupportOS 400-question RAGAS evaluation")
    parser.add_argument(
        "--phase",
        default=os.getenv("RAG_EVAL_PHASE", "baseline"),
        choices=["baseline", "phase1", "phase2", "phase3", "phase4", "all"],
        help="Pipeline version to evaluate",
    )
    parser.add_argument("--limit", type=int, default=None, help="Cap questions per domain (debug)")
    parser.add_argument(
        "--sleep",
        type=float,
        default=float(os.getenv("RAG_EVAL_SLEEP", "15")),
        help="Seconds to wait between generations",
    )
    parser.add_argument(
        "--pdf",
        default=os.getenv("RAG_EVAL_PDF"),
        help="Optional single source PDF name or path",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    write_results_md(load_results())
    phases = list(RagPhase) if args.phase == "all" else [args.phase]
    for phase in phases:
        phase_name = phase.value if isinstance(phase, RagPhase) else phase
        print("\n" + "=" * 40)
        print(f"PHASE: {phase_name}")
        print("=" * 40)
        evaluate_phase(phase_name, args.limit, args.sleep, args.pdf)
