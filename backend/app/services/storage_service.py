import os
import uuid
from typing import Optional
from app.config import settings


class StorageService:
    def __init__(self):
        self.provider = settings.STORAGE_PROVIDER
        self.local_path = settings.LOCAL_STORAGE_PATH
        if self.provider == "local":
            os.makedirs(self.local_path, exist_ok=True)

    def _key(self, filename: str) -> str:
        ext = os.path.splitext(filename)[1].lower() or ".jpg"
        return f"receipts/{uuid.uuid4().hex}{ext}"

    def upload(self, file_bytes: bytes, filename: str, content_type: str) -> str:
        key = self._key(filename)
        if self.provider == "supabase":
            from supabase import create_client
            client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_KEY)
            client.storage.from_(settings.SUPABASE_BUCKET).upload(
                key, file_bytes, {"content-type": content_type, "x-upsert": "false"}
            )
            return key
        # local fallback
        dest = os.path.join(self.local_path, key.replace("/", os.sep))
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, "wb") as f:
            f.write(file_bytes)
        return key

    def get_signed_url(self, key: str) -> Optional[str]:
        if self.provider == "supabase":
            from supabase import create_client
            client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_KEY)
            res = client.storage.from_(settings.SUPABASE_BUCKET).create_signed_url(
                key, settings.SIGNED_URL_EXPIRE_SECONDS
            )
            # supabase-py v2 returns dict with signedURL or signed_url
            if isinstance(res, dict):
                return res.get("signedURL") or res.get("signed_url")
            return None
        # local: return a local-serving path (backend serves it)
        return f"/api/receipts/file/{key.replace('receipts/', '')}"

    def get_local_path(self, key: str) -> str:
        return os.path.join(self.local_path, key.replace("/", os.sep))


storage_service = StorageService()
