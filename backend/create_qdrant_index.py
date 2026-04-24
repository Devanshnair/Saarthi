import os
from qdrant_client import QdrantClient
from qdrant_client.models import PayloadSchemaType
from dotenv import load_dotenv

load_dotenv()

client = QdrantClient(
    url=os.getenv("QDRANT_URL"),
    api_key=os.getenv("QDRANT_API_KEY")
)

try:
    client.create_payload_index(
        collection_name="AIPCSAS",
        field_name="metadata.user_id",
        field_schema=PayloadSchemaType.INTEGER
    )
    print("SUCCESS: created payload index for 'metadata.user_id'!")
except Exception as e:
    print(f"FAILED to create payload index: {e}")
