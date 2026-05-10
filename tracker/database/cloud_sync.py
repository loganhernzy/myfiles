from config import SUPABASE_URL, SUPABASE_KEY, SYNC_ENABLED
from database.local_db import get_connection

_client = None


def get_client():
    global _client
    if _client is None and SYNC_ENABLED:
        from supabase import create_client
        _client = create_client(SUPABASE_URL, SUPABASE_KEY)
    return _client


def sync_table(table: str, rows: list[dict]):
    client = get_client()
    if not client or not rows:
        return
    try:
        client.table(table).upsert(rows).execute()
    except Exception as e:
        print(f"[Sync] Failed syncing {table}: {e}")


def push_pending():
    if not SYNC_ENABLED:
        return
    conn = get_connection()
    tables = ["trades", "workouts", "meals", "goals", "habits", "transactions"]
    for table in tables:
        try:
            rows = conn.execute(
                f"SELECT * FROM {table} WHERE synced = 0"
            ).fetchall()
            if rows:
                data = [dict(r) for r in rows]
                sync_table(table, data)
                ids = [r["id"] for r in data]
                conn.execute(
                    f"UPDATE {table} SET synced = 1 WHERE id IN ({','.join('?'*len(ids))})",
                    ids
                )
                conn.commit()
        except Exception as e:
            print(f"[Sync] Error pushing {table}: {e}")
    conn.close()
