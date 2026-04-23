"""
routers/widget_config.py — JWT-protected dashboard endpoint for org staff to
configure their embeddable widget (branding, allowed domains, logo).

Prefix: /api/dashboard
Auth:   JWT (get_current_user dependency from auth.py)
"""

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session
import cloudinary.uploader

from app import database, models, schemas
from app.auth import get_current_user

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard - Widget Config"])


def _get_or_create_config(db: Session, user_id: int) -> models.WidgetConfig:
    """Return the WidgetConfig row for this user, creating one with defaults if absent."""
    cfg = db.query(models.WidgetConfig).filter(models.WidgetConfig.user_id == user_id).first()
    if not cfg:
        cfg = models.WidgetConfig(user_id=user_id)
        db.add(cfg)
        db.commit()
        db.refresh(cfg)
    return cfg


@router.get("/widget-config", response_model=schemas.WidgetConfigSchema)
def get_my_widget_config(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(database.get_db),
):
    """Return the current widget config for the authenticated org."""
    return _get_or_create_config(db, current_user.id)


@router.patch("/widget-config", response_model=schemas.WidgetConfigSchema)
def patch_my_widget_config(
    body: schemas.WidgetConfigSchema,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(database.get_db),
):
    """
    Create or update the widget config for the authenticated org.
    Called by the Integrations page when the org saves branding/security settings.
    """
    cfg = _get_or_create_config(db, current_user.id)

    cfg.primary_color = body.primary_color
    cfg.welcome_message = body.welcome_message
    cfg.bot_name = body.bot_name
    cfg.position = body.position
    cfg.bubble_icon = body.bubble_icon
    cfg.allowed_domains = body.allowed_domains
    cfg.faq_selected_ids = body.faq_selected_ids
    cfg.faq_show_searchbar = body.faq_show_searchbar
    cfg.faq_accent_color = body.faq_accent_color
    if body.logo_url is not None:
        cfg.logo_url = body.logo_url

    db.commit()
    db.refresh(cfg)
    return cfg


@router.post("/widget-config/logo", response_model=schemas.WidgetConfigSchema)
async def upload_widget_logo(
    file: UploadFile = File(...),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(database.get_db),
):
    """
    Upload an org logo image to Cloudinary and store the URL in widget_config.
    The logo replaces the default initial-letter avatar in the chat UI.
    """
    allowed = {"png", "jpg", "jpeg", "webp", "svg", "gif"}
    ext = (file.filename or "").rsplit(".", 1)[-1].lower()
    if ext not in allowed:
        raise HTTPException(status_code=400, detail=f"File type .{ext} not supported. Use PNG, JPG, WEBP or SVG.")

    try:
        result = cloudinary.uploader.upload(
            file.file,
            folder=f"user_{current_user.id}_widget",
            resource_type="image",
            transformation=[{"width": 128, "height": 128, "crop": "fill", "gravity": "face"}],
        )
        logo_url = result.get("secure_url")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Logo upload failed: {str(e)}")

    cfg = _get_or_create_config(db, current_user.id)
    cfg.logo_url = logo_url
    db.commit()
    db.refresh(cfg)
    return cfg


@router.delete("/widget-config/logo", response_model=schemas.WidgetConfigSchema)
def remove_widget_logo(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(database.get_db),
):
    """Remove the org logo and revert to the initial-letter avatar."""
    cfg = _get_or_create_config(db, current_user.id)
    cfg.logo_url = None
    db.commit()
    db.refresh(cfg)
    return cfg
