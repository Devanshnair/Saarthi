from app.database import engine
from sqlalchemy import text

sqls = [
    "ALTER TABLE widget_configs ADD COLUMN IF NOT EXISTS faq_selected_ids JSON",
    "ALTER TABLE widget_configs ADD COLUMN IF NOT EXISTS faq_show_searchbar VARCHAR DEFAULT 'auto'",
    "ALTER TABLE widget_configs ADD COLUMN IF NOT EXISTS faq_accent_color VARCHAR DEFAULT '#C8FF00'",
]

with engine.connect() as conn:
    for sql in sqls:
        conn.execute(text(sql))
    conn.commit()

print("FAQ migration OK")
