import os
import sys
from twilio.rest import Client
from dotenv import load_dotenv

# Load from the root .env
load_dotenv()

def trigger():
    account_sid = os.getenv("TWILIO_ACCOUNT_SID")
    auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    
    # Configuration
    FROM_NUMBER = "+16624904215" # Your Twilio number
    TO_NUMBER = "+919867705221"   # Your verified personal number
    WEBHOOK_URL = "https://plainly-modern-escargot.ngrok-free.app/api/public/voice/twilio/incoming"

    if not account_sid or not auth_token:
        print("Error: TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN not found in .env")
        return

    print(f"[*] Triggering outbound call from {FROM_NUMBER} to {TO_NUMBER}...")
    
    try:
        client = Client(account_sid, auth_token)
        call = client.calls.create(
            to=TO_NUMBER,
            from_=FROM_NUMBER,
            url=WEBHOOK_URL
        )
        print(f"[+] Call triggered successfully!")
        print(f"[+] Call SID: {call.sid}")
        print("[*] Your phone should ring in a few seconds. Answer it to start the AI session.")
    except Exception as e:
        print(f"[-] Failed to trigger call: {e}")

if __name__ == "__main__":
    trigger()
