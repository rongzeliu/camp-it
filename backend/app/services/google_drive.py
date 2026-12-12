import html
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from dotenv import load_dotenv

load_dotenv()

GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files"
DRIVE_UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart"


def extract_drive_folder_id(raw: str | None) -> str | None:
    if not raw or not raw.strip():
        return None
    text = raw.strip()
    match = re.search(r"/folders/([a-zA-Z0-9_-]+)", text)
    if match:
        return match.group(1)
    return text


def refresh_access_token(refresh_token: str) -> str:
    client_id = os.getenv("GOOGLE_CLIENT_ID", "")
    client_secret = os.getenv("GOOGLE_CLIENT_SECRET", "")
    body = urllib.parse.urlencode(
        {
            "client_id": client_id,
            "client_secret": client_secret,
            "refresh_token": refresh_token,
            "grant_type": "refresh_token",
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        GOOGLE_TOKEN_URL,
        data=body,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=10) as res:
        payload = json.loads(res.read().decode("utf-8"))
        return payload["access_token"]


def _drive_request(
    url: str,
    access_token: str,
    method: str = "GET",
    body: bytes | None = None,
    content_type: str = "application/json",
) -> dict:
    headers = {"Authorization": f"Bearer {access_token}"}
    if body is not None:
        headers["Content-Type"] = content_type
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=10) as res:
        return json.loads(res.read().decode("utf-8"))


def ensure_subfolder(parent_id: str, folder_name: str, access_token: str) -> str:
    escaped = folder_name.replace("'", "\\'")
    q = (
        f"name = '{escaped}' and '{parent_id}' in parents "
        "and mimeType = 'application/vnd.google-apps.folder' and trashed = false"
    )
    query_url = f"{DRIVE_FILES_URL}?q={urllib.parse.quote(q)}&fields=files(id,name)"
    result = _drive_request(query_url, access_token)
    files = result.get("files", [])
    if files:
        return files[0]["id"]

    meta = json.dumps(
        {
            "name": folder_name,
            "mimeType": "application/vnd.google-apps.folder",
            "parents": [parent_id],
        }
    ).encode("utf-8")
    created = _drive_request(DRIVE_FILES_URL, access_token, method="POST", body=meta)
    return created["id"]


def upload_link_file(
    folder_id: str,
    label: str,
    kind: str,
    target_url: str,
    access_token: str,
) -> tuple[str, str]:
    safe_label = html.escape(label)
    safe_url = html.escape(target_url, quote=True)
    html_content = (
        "<!doctype html><html><head>"
        f"<meta charset='utf-8'><meta http-equiv='refresh' content='0;url={safe_url}'>"
        f"<title>{safe_label}</title></head>"
        f"<body><p>Opening <a href='{safe_url}'>{safe_label}</a> ({html.escape(kind)})...</p></body></html>"
    )

    boundary = "camp_it_drive_boundary_938472"
    metadata = json.dumps(
        {
            "name": f"[{kind}] {label}.html",
            "parents": [folder_id],
        }
    )
    multipart_body = (
        f"--{boundary}\r\n"
        "Content-Type: application/json; charset=UTF-8\r\n\r\n"
        f"{metadata}\r\n"
        f"--{boundary}\r\n"
        "Content-Type: text/html; charset=UTF-8\r\n\r\n"
        f"{html_content}\r\n"
        f"--{boundary}--"
    ).encode("utf-8")

    created = _drive_request(
        DRIVE_UPLOAD_URL,
        access_token,
        method="POST",
        body=multipart_body,
        content_type=f"multipart/related; boundary={boundary}",
    )
    file_id = created["id"]
    return file_id, f"https://drive.google.com/file/d/{file_id}/view"
