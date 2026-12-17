"""
Celery tasks for background document processing.

Logic mirrors worker.py exactly — but instead of polling for any pending doc,
each task receives a specific doc_id fired immediately after upload.
"""
import os
from dotenv import load_dotenv

load_dotenv()

from app.celery_app import celery_app
from app.database import SessionLocal
from app import models
from app.services.rag.corpus import invalidate_bm25_cache

from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_qdrant import QdrantVectorStore
from langchain_google_genai import GoogleGenerativeAIEmbeddings

QDRANT_URL = os.getenv("QDRANT_URL", "http://localhost:6333")
QDRANT_API_KEY = os.getenv("QDRANT_API_KEY", None)
COLLECTION_NAME = "AIPCSAS"

embeddings = GoogleGenerativeAIEmbeddings(model="models/gemini-embedding-001")


@celery_app.task(bind=True, max_retries=3, default_retry_delay=10)
def process_document_task(self, doc_id: int):
    """
    Process a single document: load → chunk → embed → index into Qdrant.
    Updates the document's status in Postgres as it progresses.
    """
    db = SessionLocal()
    try:
        doc = db.query(models.Document).filter(models.Document.id == doc_id).first()
        if not doc:
            print(f"[!] Task: Document {doc_id} not found in DB.")
            return

        # Mark as processing so the UI shows the right badge
        doc.status = "processing"
        db.commit()
        print(f"[*] Task: Processing document: {doc.file_name} (ID: {doc.id})")

        # Load pages from the stored URL (Cloudinary CDN link)
        loader = PyPDFLoader(doc.storage_path)
        pages = loader.load()

        # Chunk
        text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
        chunks = text_splitter.split_documents(pages)

        # Attach metadata to every chunk so Qdrant queries can filter by org
        for chunk in chunks:
            chunk.metadata["user_id"] = doc.user_id
            chunk.metadata["document_id"] = doc.id
            chunk.metadata["company_name"] = doc.owner.company_name

        # Embed + index
        QdrantVectorStore.from_documents(
            chunks,
            embeddings,
            url=QDRANT_URL,
            api_key=QDRANT_API_KEY,
            collection_name=COLLECTION_NAME,
            force_recreate=False,
        )

        doc.status = "active"
        db.commit()
        invalidate_bm25_cache(collection_name=COLLECTION_NAME, user_id=doc.user_id)
        print(f"[+] Task: Successfully indexed: {doc.file_name}")

    except Exception as exc:
        db.rollback()
        doc = db.query(models.Document).filter(models.Document.id == doc_id).first()
        if doc:
            doc.status = "error"
            doc.error_message = str(exc)
            db.commit()
        print(f"[!] Task: Error processing doc {doc_id}: {exc}")
        # Retry up to max_retries with exponential-ish back-off
        raise self.retry(exc=exc)
    finally:
        db.close()
