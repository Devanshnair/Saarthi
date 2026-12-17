import os
import json
from typing import List
import google.generativeai as genai
from schemas.faq_generator import FAQItem

# Initialize Gemini Client
# The API key is fetched STRICTLY from environment variables
api_key = os.getenv("GOOGLE_API_KEY")
if not api_key:
    # We allow the app to start but will log/raise when the service is actually called
    print("WARNING: GOOGLE_API_KEY not found in environment variables.")
else:
    genai.configure(api_key=api_key)

class LLMService:
    @staticmethod
    async def generate_faqs_from_chunks(chunks: List[str], company_name: str) -> List[FAQItem]:
        """
        Generates FAQs using extracted document chunks (RAG-lite approach).
        """
        model = genai.GenerativeModel(
            'gemini-flash-latest',
            generation_config=genai.GenerationConfig(temperature=0.2)
        )
        
        context_text = "\n---\n".join(chunks)
        
        system_instructions = f"""
        You are an expert support knowledge engineer for {company_name}.
        Extract high-quality Frequently Asked Questions (FAQs) from the provided knowledge base context.
        
        Context:
        {context_text}
        
        Rules:
        1. Each FAQ must have a 'question' and a helpful 'answer' based ONLY on the context.
        2. Format the response as a strict JSON list of objects: [{"id": "...", "question": "...", "answer": "..."}]
        3. Only return the JSON. No Markdown formatting backticks.
        """
        
        try:
            response = model.generate_content(system_instructions)
            
            # Clean response text and parse JSON
            content_text = response.text.strip()
            if content_text.startswith("```json"):
                content_text = content_text.replace("```json", "").replace("```", "").strip()
            
            faq_data = json.loads(content_text)
            return [FAQItem(**item) for item in faq_data]
            
        except Exception as e:
            print(f"Gemini LLM Error: {e}")
            return [FAQItem(id="err-1", question="Sample Question?", answer="Fallback: Could not reach Gemini API.")]

    @staticmethod
    async def generate_faqs_from_prompt(prompt: str, company_name: str) -> List[FAQItem]:
        """
        Generates FAQs based on a user-provided topic.
        """
        model = genai.GenerativeModel(
            'gemini-flash-latest',
            generation_config=genai.GenerationConfig(temperature=0.2)
        )
        
        instruction = f"""
        As a support agent for {company_name}, generate 5 common FAQs about: {prompt}.
        Return only a JSON list of objects with 'id', 'question', and 'answer'.
        """
        
        try:
            response = model.generate_content(instruction)
            content_text = response.text.strip()
            if content_text.startswith("```json"):
                content_text = content_text.replace("```json", "").replace("```", "").strip()
                
            faq_data = json.loads(content_text)
            return [FAQItem(**item) for item in faq_data]
        except:
            return []
