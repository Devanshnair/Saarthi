# List of Gemini models to try sequentially in case of quota or availability issues.
# Reordered based on actual success in logs (Pro and Lite are currently more available).

FALLBACK_MODELS = [
    "gemini-2.5-flash",           # Current Stable Flash
    "gemini-2.0-flash",           # Deprecated (June 2026 shutdown)
    "gemini-2.5-flash-lite",      # High-speed / Low-cost
    "gemini-flash-latest",        # Stable Alias
    "gemini-pro-latest",          # Stable Alias
    "gemini-3.0-flash-preview",   # Newest Preview
]
