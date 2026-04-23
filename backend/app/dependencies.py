"""
app/dependencies.py — shared FastAPI dependencies for the public widget endpoints.

verify_widget_token_and_origin
    Validates that:
    1. The api_key path param maps to a real org in Postgres.
    2. If that org has an allowed_domains list configured, the request Origin
       (or Referer as fallback) must match one of those domains.

    This provides two-layer security for all /api/public/* endpoints:
    - Layer 1: api_key ties the request to a specific org (cross-org access blocked)
    - Layer 2: Origin check stops unauthorized browser-based embedding

    Note — rate limiting and quota enforcement are future scope.
    TODO: Add per-visitor, per-org rate limiting here once infra is ready.
"""

from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app import database, models


def verify_widget_token_and_origin(
    api_key: str,
    request: Request,
    db: Session = Depends(database.get_db),
) -> models.User:
    """
    FastAPI dependency injected into every public widget endpoint.

    Returns the resolved User (org) object if the request is valid.
    Raises HTTP 404 if the api_key is unknown.
    Raises HTTP 403 if the request Origin is not on the org's allowed_domains list.

    Usage:
        @router.get("/api/public/widget-config/{api_key}")
        def get_config(org: User = Depends(verify_widget_token_and_origin)):
            ...
    """
    # 1. Look up the org by api_key — this also implicitly validates the token
    org = db.query(models.User).filter(models.User.api_key == api_key).first()
    if not org:
        raise HTTPException(status_code=404, detail="Invalid widget token")

    # 2. Load widget config (may not exist yet — that's fine, means no domain restriction)
    widget_cfg = (
        db.query(models.WidgetConfig)
        .filter(models.WidgetConfig.user_id == org.id)
        .first()
    )

    allowed_domains: list[str] = []
    if widget_cfg and widget_cfg.allowed_domains:
        allowed_domains = widget_cfg.allowed_domains

    # 3. Domain allowlist check (only enforced if the org has configured domains)
    if allowed_domains:
        origin = request.headers.get("origin") or request.headers.get("referer", "")
        if not any(domain in origin for domain in allowed_domains):
            raise HTTPException(
                status_code=403,
                detail="Origin not permitted. Add this domain to your widget's allowed domains list.",
            )

    return org
