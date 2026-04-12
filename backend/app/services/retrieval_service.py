import os
import json
import uuid
import google.generativeai as genai
from qdrant_client import QdrantClient
from qdrant_client.models import Filter, FieldCondition, MatchValue, MatchAny
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from dotenv import load_dotenv

load_dotenv()

# Initialize GenAI
genai.configure(api_key=os.getenv("GOOGLE_API_KEY"))
model = genai.GenerativeModel("gemini-flash-latest")

qdrant = QdrantClient(url="http://localhost:6333")
embeddings = GoogleGenerativeAIEmbeddings(model="models/gemini-embedding-001")
COLLECTION_NAME = "AIPCSAS"

async def retrieve_and_answer(message: str, user_id: int, company_name: str) -> str:
    # 1. Embed the query
    query_vector = embeddings.embed_query(message)

    # 2. Query Qdrant with tenant filter
    try:
        search_result = qdrant.query_points(
            collection_name=COLLECTION_NAME,
            query=query_vector,
            query_filter=Filter(
                must=[
                    FieldCondition(
                        key="metadata.user_id",
                        match=MatchValue(value=user_id)
                    )
                ]
            ),
            limit=3
        )
        
        # 3. Extract text from chunks
        context_chunks = [hit.payload.get("page_content", "") for hit in search_result.points]
        context_text = "\n\n---\n\n".join(context_chunks)
        
    except Exception as e:
        print(f"Qdrant Search Error: {e}")
        context_text = ""

    # 4. Construct prompt
    prompt = f"""You are a helpful customer support AI agent for {company_name}.
    
Answer the user's question using ONLY the provided context. If the answer is not contained in the context, politely say that you don't have that information.

Context from Knowledge Base:
{context_text if context_text else 'No relevant documents found.'}

User's Question: {message}

Answer:"""

    # 5. Call LLM
    response = model.generate_content(prompt)
    return response.text
async def generate_faqs_from_docs(document_ids: list[str], user_id: int) -> list[dict]:
    try:
        from qdrant_client.models import CountResult
        
        # Scroll points doesn't exist? Yeah it's scroll
        result = qdrant.scroll(
            collection_name=COLLECTION_NAME,
            scroll_filter=Filter(
                must=[
                    FieldCondition(
                        key="metadata.user_id",
                        match=MatchValue(value=user_id)
                    ),
                    FieldCondition(
                        key="metadata.document_id",
                        match=MatchAny(any=document_ids)
                    )
                ]
            ),
            limit=20
        )[0]
        
        context_chunks = [hit.payload.get("page_content", "") for hit in result]
        context_text = "\n\n---\n\n".join(context_chunks)

        if not context_text.strip():
            # If documents haven't finished crawling into Qdrant yet
            return [{"question": "Document Processing", "answer": "The selected documents are currently being indexed. Please try extracting FAQs again in a few moments once they appear as 'Active' in your Documents tab."}]

        prompt = f'''Generate 5 helpful Frequently Asked Questions (FAQs) based ONLY on the following text context from a knowledge base.
Return the output strictly in the following JSON format without any markdown code block wrappers:
[
  {{"question": "What is...", "answer": "It is..."}}
]

Context:
{context_text}
'''
        response = model.generate_content(prompt)
        text = response.text.strip()
        if text.startswith('`json'): text = text[7:]
        if text.endswith('`'): text = text[:-3]
        return json.loads(text.strip())
    except Exception as e:
        print(f"FAQ Generation Error: {e}")
        return []

async def generate_faqs_from_topic(topic: str, user_id: int) -> list[dict]:
    try:
        query_vector = embeddings.embed_query(topic)
        search_result = qdrant.query_points(
            collection_name=COLLECTION_NAME,
            query=query_vector,
            query_filter=Filter(
                must=[
                    FieldCondition(
                        key="metadata.user_id",
                        match=MatchValue(value=user_id)
                    )
                ]
            ),
            limit=10
        )

        context_chunks = [hit.payload.get("page_content", "") for hit in search_result.points]
        context_text = "\n\n---\n\n".join(context_chunks)
        
        prompt = f'''You are generating FAQs for a specific topic: "{topic}".
Generate up to 5 highly relevant Frequently Asked Questions (FAQs) based on the provided topic and the context from the knowledge base (if available).
Return the output strictly in the following JSON format without any markdown code block wrappers:
[
  {{"question": "What is...", "answer": "It is..."}}
]

Context:
{context_text if context_text.strip() else 'No relevant documents found. Generate logical FAQs based solely on the topic and general support knowledge.'}
'''
        response = model.generate_content(prompt)
        text = response.text.strip()
        if text.startswith('`json'): text = text[7:]
        if text.endswith('`'): text = text[:-3]
        return json.loads(text.strip())
    except Exception as e:
        print(f"FAQ Generation from Topic Error: {e}")
        return []
