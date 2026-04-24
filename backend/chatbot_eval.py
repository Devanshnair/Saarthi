import os
import time
from datasets import Dataset
from dotenv import load_dotenv

# LangChain, Qdrant, and Gemini
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings
from langchain_qdrant import QdrantVectorStore
from qdrant_client import models

# Ragas evaluation tools
from ragas import evaluate
from ragas.metrics import faithfulness, answer_relevancy, context_precision, context_recall
from ragas.llms import LangchainLLMWrapper
from ragas.embeddings import LangchainEmbeddingsWrapper
from ragas.run_config import RunConfig

load_dotenv()

# 1. SETTINGS & AUTH
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
COLLECTION_NAME = "AIPCSAS_EVAL_TEMP"
USER_ID = 1
COMPANY_NAME = "TSEC Study Buddy"

# Initialize Gemini Models
eval_llm = ChatGoogleGenerativeAI(model="models/gemini-flash-lite-latest")
embeddings = GoogleGenerativeAIEmbeddings(model="gemini-embedding-001")

ragas_llm = LangchainLLMWrapper(eval_llm)
ragas_emb = LangchainEmbeddingsWrapper(embeddings)

# 2. HARDCODED TEST DATASET
test_samples = [
    {
        "question": "What is the specific procedure a learner must follow to submit a formal refund request?",
        "ground_truth": "To submit a formal refund request, a learner must use the Learner Portal by navigating to my.skillstream.io, selecting 'Billing', and then 'Request Refund'. SkillStream explicitly states that requests sent via email or chat are not accepted as formal submissions."
    },
    {
        "question": "Compare the refund eligibility for a 'Self-Paced' course versus an 'Instructor-Led' course that is 6 weeks long.",
        "ground_truth": "For a Self-Paced course, a full refund is available within 14 days of purchase if no modules are completed, while a 50% partial refund is available between days 15-21 if less than 20% of the course is complete. In contrast, for a 6-week Instructor-Led course, a full refund is only available up to 7 days before the cohort starts, and a 50% partial refund is available within 7 days of the cohort start provided no sessions were attended."
    },
    {
        "question": "A student is using an M1 Mac with 4 GB of RAM for a Data Science course. Does this meet the recommended specifications?",
        "ground_truth": "The M1 Mac is supported, but 4 GB RAM does not meet recommended specs. Data Science courses require 16 GB recommended RAM."
    },
    {
        "question": "What is the difference between a 'Drop' and a 'Withdrawal' regarding a student's transcript?",
        "ground_truth": "A 'Drop' removes the course entirely from the transcript. A 'Withdrawal' records a 'W' grade but does not affect completion rates."
    },
    {
        "question": "Under what circumstances will an 'Incomplete' grade be granted?",
        "ground_truth": "An 'Incomplete' is granted when at least 70% coursework is done and a documented emergency occurs. If unfinished, it converts to earned grade or F."
    },
    {
        "question": "What are the consequences for a student using ChatGPT in graded assessments for the first time?",
        "ground_truth": "First offense leads to zero marks and a formal warning."
    },
    {
        "question": "If a student joins a live Zoom session 20 minutes late, how is their attendance affected?",
        "ground_truth": "They may be marked absent. Multiple absences can lead to forced withdrawal."
    },
    {
        "question": "Which browser/OS combination has 'Limited' support?",
        "ground_truth": "ChromeOS has limited support, especially for Zoom Desktop."
    },
    {
        "question": "Does a score of 72% provide completion credit in certificate track?",
        "ground_truth": "No, 72% does not count for certificate track completion."
    },
    {
        "question": "What is the policy regarding VPN usage?",
        "ground_truth": "VPN usage is discouraged due to latency, and disconnections are not covered."
    }
]

# 3. VECTORSTORE SETUP
def prepare_eval_vectorstore(file_path):
    print(f"📄 Loading and chunking: {file_path}")
    loader = PyPDFLoader(file_path)
    pages = loader.load()

    splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
    chunks = splitter.split_documents(pages)

    for chunk in chunks:
        chunk.metadata["user_id"] = USER_ID
        chunk.metadata["company_name"] = COMPANY_NAME

    vectorstore = QdrantVectorStore.from_documents(
        chunks,
        embeddings,
        location=":memory:",
        collection_name=COLLECTION_NAME,
    )
    return vectorstore


# 4. SAFE RESPONSE PARSER (MAIN FIX)
def extract_string_response(raw_response):
    if hasattr(raw_response, "content"):
        content = raw_response.content

        if isinstance(content, str):
            return content

        elif isinstance(content, list):
            return " ".join(
                chunk.get("text", "") if isinstance(chunk, dict) else str(chunk)
                for chunk in content
            )

        else:
            return str(content)

    return str(raw_response)


# 5. EXECUTION & EVALUATION
def run_evaluation(doc_path):
    vectorstore = prepare_eval_vectorstore(doc_path)
    eval_data = []

    print(f"🔄 Running pipeline on {len(test_samples)} samples...")

    for item in test_samples:
        query = item["question"]

        retrieved_docs = vectorstore.similarity_search(
            query,
            k=3,
            filter=models.Filter(
                must=[
                    models.FieldCondition(
                        key="metadata.user_id",
                        match=models.MatchValue(value=USER_ID),
                    )
                ]
            )
        )

        # Ensure string contexts
        context_chunks = [str(doc.page_content) for doc in retrieved_docs]

        prompt = f"""You are a question answering system for {COMPANY_NAME}.  

Use ONLY the provided documents to answer the question. 

Documents:
{" ".join(context_chunks)}

Question:
{query}

Instructions: 
- Answer using only the documents, do not directly share the document text, rather create an answer using the documents and share that.
- Do not make the answer too long, stick to the main points only and answer within 100-150 words with a hard upper limit of 200 words.
- Do not highlight important terms with double astericks "** point **", instead follow a point based format (use numbers 1, 2 etc) if necessary to highlight certain points. 
- If the answer is not present or No relevant documents found then say 'Sorry I cannot help you with that'.

Answer:
"""

        print(f"⏳ Generating answer: {query[:50]}...")
        time.sleep(15)

        try:
            raw_response = eval_llm.invoke(prompt)
            answer_string = extract_string_response(raw_response)

            if not answer_string.strip():
                answer_string = "Sorry I cannot help you with that"

            eval_data.append({
                "user_input": query,
                "retrieved_contexts": context_chunks,
                "response": answer_string,
                "reference": item["ground_truth"]
            })

        except Exception as e:
            print(f"⚠️ Skipped due to error: {e}")

    dataset = Dataset.from_list(eval_data)

    run_config = RunConfig(timeout=240, max_retries=15, max_workers=1)

    print("⚖️ Running Ragas evaluation...")

    score = evaluate(
        dataset=dataset,
        metrics=[faithfulness, answer_relevancy, context_precision, context_recall],
        llm=ragas_llm,
        embeddings=ragas_emb,
        column_map={
            "question": "user_input",
            "answer": "response",
            "contexts": "retrieved_contexts",
            "ground_truth": "reference"
        },
        run_config=run_config,
        raise_exceptions=False,
        show_progress=True
    )

    return score


# 6. MAIN
if __name__ == "__main__":
    PDF_FILE = "SkillStream Course Policies & Technical Requirements 2024.pdf"

    if not os.path.exists(PDF_FILE):
        print(f"❌ File not found: {PDF_FILE}")
    else:
        results = run_evaluation(PDF_FILE)

        print("\n" + "=" * 40)
        print("FINAL EVALUATION SCORES")
        print("=" * 40)
        print(results)