import time
import os
from sqlalchemy.orm import Session
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_qdrant import QdrantVectorStore
from qdrant_client import QdrantClient
from langchain_google_genai import GoogleGenerativeAIEmbeddings
import models, database
from dotenv import load_dotenv

load_dotenv()

client = QdrantClient(url=os.getenv("QDRANT_URL", "http://localhost:6333"), api_key=os.getenv("QDRANT_API_KEY", None)) 
embeddings = GoogleGenerativeAIEmbeddings(model="models/gemini-embedding-001")
COLLECTION_NAME = "AIPCSAS"

def process_pending_files():
    db = next(database.get_db())
    doc = db.query(models.Document).filter(models.Document.status == "pending").first()
    if not doc:
        return
    try:
        doc.status = "processing"
        db.commit()
        print(f"[*] Processing document: {doc.file_name} (ID: {doc.id})")
        loader = PyPDFLoader(doc.storage_path)
        pages = loader.load()
        text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
        chunks = text_splitter.split_documents(pages)
        for chunk in chunks:
            chunk.metadata["user_id"] = doc.user_id
            chunk.metadata["document_id"] = doc.id
            chunk.metadata["company_name"] = doc.owner.company_name
        QdrantVectorStore.from_documents(
            chunks,
            embeddings,
            url=os.getenv("QDRANT_URL", "http://localhost:6333"),
            api_key=os.getenv("QDRANT_API_KEY", None),
            collection_name=COLLECTION_NAME,
            force_recreate=False
        )
        doc.status = "active"
        db.commit()
        try:
            from app.services.rag.corpus import invalidate_bm25_cache
            invalidate_bm25_cache(collection_name=COLLECTION_NAME, user_id=doc.user_id)
        except Exception:
            pass
        print(f"[+] Successfully indexed: {doc.file_name}")

    except Exception as e:
        db.rollback()
        doc.status = "error"
        doc.error_message = str(e)
        db.commit()
        print(f"[!] Error processing {doc.file_name}: {e}")

if __name__ == "__main__":
    print("[*] Worker started. Monitoring for pending files...")
    while True:
        process_pending_files()
        time.sleep(5)