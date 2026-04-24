import os
import sys
from sqlalchemy import create_engine, text
from dotenv import load_dotenv

# Add parent dir to path so we can import app if needed
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

load_dotenv()

def migrate():
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        print("Error: DATABASE_URL not found in .env")
        return

    # Handle postgres:// vs postgresql://
    if database_url.startswith("postgres://"):
        database_url = database_url.replace("postgres://", "postgresql://", 1)

    engine = create_engine(database_url)
    
    print(f"Connecting to database...")
    with engine.connect() as conn:
        print("Applying schema updates...")
        
        # 1. Add call_sid to chat_sessions
        try:
            conn.execute(text("ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS call_sid VARCHAR"))
            conn.commit()
            print("Successfully added 'call_sid' to 'chat_sessions' table.")
        except Exception as e:
            print(f"Note: Could not add call_sid (it might already exist). Error: {e}")

        print("\nSync complete!")

if __name__ == "__main__":
    migrate()
