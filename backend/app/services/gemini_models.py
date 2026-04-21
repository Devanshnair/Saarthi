# List of Gemini models to try sequentially in case of quota or availability issues.
# Reordered based on actual success in logs (Pro and Lite are currently more available).

FALLBACK_MODELS = [
    "models/gemini-pro-latest",
    "models/gemini-flash-lite-latest",
    "models/gemini-1.5-flash",
    "models/gemini-2.5-flash",
    "models/gemini-2.0-flash",
    "models/gemini-flash-latest",
]
