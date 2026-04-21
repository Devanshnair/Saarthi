from sqlalchemy import create_engine, text
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    print("[!] DATABASE_URL not found in .env")
    exit(1)

engine = create_engine(DATABASE_URL)

def run_migration():
    try:
        with engine.connect() as conn:
            print("[*] Connected to database. Running migrations...")
            
            # 1. Add column and Index
            conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS voice_twilio_number VARCHAR UNIQUE;"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_users_voice_twilio_number ON users (voice_twilio_number);"))
            conn.commit()
            print("[+] Schema verified.")

            # 2. Update your number (HARDCODED FOR YOUR TEST)
            # Find the first user and assign your number
            target_number = "+16624904215"
            conn.execute(text(f"UPDATE users SET voice_twilio_number = '{target_number}' WHERE id = (SELECT id FROM users LIMIT 1);"))
            conn.commit()
            print(f"[+] Successfully assigned {target_number} to your first user!")
            
            # 3. List status
            result = conn.execute(text("SELECT id, company_name, voice_twilio_number FROM users;"))
            print("\n--- Current Users Status ---")
            for row in result:
                print(f"ID: {row[0]} | Name: {row[1]} | Voice #: {row[2] or 'NOT SET'}")
            print("---------------------------\n")

    except Exception as e:
        print(f"[!] Migration failed: {e}")

if __name__ == "__main__":
    run_migration()
