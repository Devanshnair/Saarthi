# List of Gemini models to try sequentially in case of quota or availability issues.
# Reordered based on actual success in logs (Pro and Lite are currently more available).

FALLBACK_MODELS = [
    "gemini-2.0-flash",           # New primary
    "gemini-1.5-flash",           # Best for speed
    "models/gemini-2.0-flash",    # Prefixed variants for older SDKs
    "models/gemini-1.5-flash",
    "gemini-1.5-pro",
    "models/gemini-1.5-pro",
    "gemini-1.0-pro",
]
