"""
routers/public_faq.py — Public endpoint for the embeddable FAQ widget.

Returns only the FAQs the org has chosen to display, in the configured order.
No authentication required — identified purely by api_key.

Prefix: /api/public
"""

from fastapi import APIRouter, HTTPException
from sqlalchemy.orm import Session
from fastapi import Depends, Response

from app import database, models, schemas

router = APIRouter(prefix="/api/public", tags=["Public - FAQ Widget"])


@router.get("/faqs/{api_key}", response_model=schemas.PublicFAQResponse)
def get_public_faqs(
    api_key: str,
    response: Response,
    db: Session = Depends(database.get_db),
):
    response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    """
    Return the org's selected FAQs in configured order, along with widget styling.
    Called by the embedded FAQ widget on external websites.
    """
    org = db.query(models.User).filter(models.User.api_key == api_key).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organisation not found")

    widget_cfg = (
        db.query(models.WidgetConfig)
        .filter(models.WidgetConfig.user_id == org.id)
        .first()
    )

    selected_ids: list[str] = getattr(widget_cfg, "faq_selected_ids", []) or []
    accent_color: str = getattr(widget_cfg, "faq_accent_color", "#C8FF00") or "#C8FF00"
    show_searchbar: str = getattr(widget_cfg, "faq_show_searchbar", "auto") or "auto"

    if not selected_ids:
        return schemas.PublicFAQResponse(
            faqs=[],
            accent_color=accent_color,
            show_searchbar=show_searchbar,
            company_name=org.company_name,
        )

    # Fetch all FAQs that belong to this org and are in the selected list
    all_faqs = (
        db.query(models.FAQ)
        .filter(
            models.FAQ.user_id == org.id,
            models.FAQ.id.in_([_id for _id in selected_ids]),
        )
        .all()
    )

    # Build a lookup dict then sort by the order stored in faq_selected_ids
    faq_map = {str(f.id): f for f in all_faqs}
    ordered = [
        schemas.PublicFAQItem(
            id=str(faq_map[fid].id),
            question=faq_map[fid].question,
            answer=faq_map[fid].answer,
            category=faq_map[fid].category,
        )
        for fid in selected_ids
        if fid in faq_map
    ]

    return schemas.PublicFAQResponse(
        faqs=ordered,
        accent_color=accent_color,
        show_searchbar=show_searchbar,
        company_name=org.company_name,
    )
