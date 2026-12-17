# List of Gemini models to try sequentially in case of quota or availability issues.
# The Gemini 3 entries are the exact model IDs exposed by Google AI Studio.
#
# Note: the Live, Live Translate, and Transcribe models are Live API models. They
# are included here because they are available in the user's AI Studio quota
# dashboard; the current text-generation client will skip them if the endpoint
# rejects generateContent for that model.

FALLBACK_MODELS = [
    "gemini-3-flash-preview",                  # Gemini 3 Flash
    "gemini-3.8-live",                          # Gemini 3.8 Live
    "gemini-3.8-live-extended-thinking",        # Gemini 3.8 Live Extended Thinking
    "gemini-2.5-flash",           # Current Stable Flash
    "gemini-2.0-flash",           # Deprecated (June 2026 shutdown)
    "gemini-2.5-flash-lite",      # High-speed / Low-cost
    "gemini-flash-latest",        # Stable Alias
    "gemini-pro-latest",          # Stable Alias
]
