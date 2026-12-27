import os
from fastapi import FastAPI, HTTPException
import psycopg

app = FastAPI(title="Puranakosh API", version="0.1.0")

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://puranakosh:change_me_local_only@localhost:5433/puranakosh_staging",
)


@app.get("/health")
def health():
    return {"status": "ok", "service": "puranakosh-api"}


@app.get("/sites/{slug}")
def get_site(slug: str):
    with psycopg.connect(DATABASE_URL) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, slug, name_en, name_local, asi_p1371_id, state, district,
                       protection_status, architectural_style
                FROM sites
                WHERE slug = %s
                """,
                (slug,),
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Site not indexed yet")
            return {
                "site": {
                    "id": str(row[0]),
                    "slug": row[1],
                    "name_en": row[2],
                    "name_local": row[3],
                    "asi_p1371_id": row[4],
                    "state": row[5],
                    "district": row[6],
                    "protection_status": row[7],
                    "architectural_style": row[8],
                },
                "layers": {
                    "asi_and_epigraphy": [],
                    "sthala_purana_and_vedic": [],
                    "correlations": [],
                },
            }
