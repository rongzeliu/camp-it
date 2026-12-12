from pathlib import Path
from sqlalchemy import text
from app.database import engine


def main() -> None:
    with engine.begin() as conn:
        exists = conn.execute(text("SELECT to_regclass('public.camp')")).scalar()
        if exists is not None:
            print("Base schema already exists; skipping schema.sql")
            return

        schema_path = Path(__file__).resolve().parents[1] / "db" / "schema.sql"
        sql = schema_path.read_text(encoding="utf-8")
        raw_conn = conn.connection
        with raw_conn.cursor() as cur:
            cur.execute(sql)
        print("Applied db/schema.sql to fresh database")


if __name__ == "__main__":
    main()
