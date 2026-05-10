import os
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "")
DB_PATH = os.path.join(os.path.expanduser("~"), ".daily_tracker", "tracker.db")
SYNC_ENABLED = bool(SUPABASE_URL and SUPABASE_KEY)
