from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .db import Base, SessionLocal, engine
from .models import MapStore, NoteStore
from .sanitize import sanitize_map_payload
from .starter_map import get_starter_map

Base.metadata.create_all(bind=engine)

app = FastAPI(title="EkoBrain API")

WINDOWS_DRIVE_RE = re.compile(r"^([a-zA-Z]):[\\/](.*)$")
DEFAULT_ALLOWED_FILE_DIRS = [
    "/home/ekoshv/.openclaw/workspace/projects/ekobrain-collab",
]


def normalize_file_path(raw: str) -> Path:
    path = raw.strip()
    if path.startswith("file://"):
        path = path[7:]

    m = WINDOWS_DRIVE_RE.match(path)
    if m:
        drive = m.group(1).lower()
        rest = m.group(2).replace('\\', '/')
        path = f"/mnt/{drive}/{rest}"

    return Path(path).expanduser().resolve()


def allowed_roots() -> list[Path]:
    raw = os.getenv("EKOBRAIN_ALLOWED_FILE_DIRS", "").strip()
    roots = [p.strip() for p in raw.split(",") if p.strip()] if raw else DEFAULT_ALLOWED_FILE_DIRS
    out: list[Path] = []
    for root in roots:
        try:
            rp = Path(root).expanduser().resolve()
            if rp.exists() and rp.is_dir():
                out.append(rp)
        except Exception:
            continue
    return out


def is_under_allowed_root(file_path: Path) -> bool:
    for root in allowed_roots():
        try:
            file_path.relative_to(root)
            return True
        except ValueError:
            continue
    return False


class MapPayload(BaseModel):
    payload: dict[str, Any]


class NotePayload(BaseModel):
    content: str = ""


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/maps/{map_id}")
def get_map(map_id: str, db: Session = Depends(get_db)):
    record = db.get(MapStore, map_id)
    if not record:
        starter = get_starter_map()
        db.add(MapStore(id=map_id, payload=json.dumps(starter)))
        db.commit()
        return {"map_id": map_id, "payload": starter, "fallback": False}

    loaded = json.loads(record.payload)
    sanitized, fallback = sanitize_map_payload(loaded)
    if fallback:
        record.payload = json.dumps(sanitized)
        db.commit()
    return {"map_id": map_id, "payload": sanitized, "fallback": fallback}


@app.put("/maps/{map_id}")
def put_map(map_id: str, body: MapPayload, db: Session = Depends(get_db)):
    sanitized, fallback = sanitize_map_payload(body.payload)
    record = db.get(MapStore, map_id)
    if not record:
        record = MapStore(id=map_id, payload=json.dumps(sanitized))
        db.add(record)
    else:
        record.payload = json.dumps(sanitized)
    db.commit()
    return {"map_id": map_id, "payload": sanitized, "fallback": fallback}


@app.get("/maps/{map_id}/notes/{node_id}")
def get_note(map_id: str, node_id: str, db: Session = Depends(get_db)):
    key = f"{map_id}:{node_id}"
    record = db.get(NoteStore, key)
    return {"map_id": map_id, "node_id": node_id, "content": record.content if record else ""}


@app.post("/maps/{map_id}/notes/{node_id}")
def post_note(map_id: str, node_id: str, body: NotePayload, db: Session = Depends(get_db)):
    key = f"{map_id}:{node_id}"
    record = db.get(NoteStore, key)
    if not record:
        record = NoteStore(key=key, map_id=map_id, node_id=node_id, content=body.content)
        db.add(record)
    else:
        record.content = body.content
    db.commit()
    return {"map_id": map_id, "node_id": node_id, "content": record.content}


@app.get('/files')
def get_file(path: str = Query(..., description='Absolute file path or file:// path'), download: bool = Query(True)):
    file_path = normalize_file_path(path)
    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail='File not found')

    if not is_under_allowed_root(file_path):
        raise HTTPException(status_code=403, detail='Access denied for requested file path')

    filename = file_path.name
    media_type = None
    # Let browser preview text/images when requested, otherwise force download
    content_disposition = 'attachment' if download else 'inline'

    return FileResponse(
        path=str(file_path),
        filename=filename,
        media_type=media_type,
        headers={'Content-Disposition': f'{content_disposition}; filename="{filename}"'},
    )


@app.post("/maps/{map_id}/ai/summarize-branch")
def summarize_branch(map_id: str, body: dict[str, Any], db: Session = Depends(get_db)):
    node_topic = str(body.get("topic") or "Selected branch")
    node_id = str(body.get("id") or "unknown")

    map_record = db.get(MapStore, map_id)
    node_count = 0
    if map_record:
        payload = json.loads(map_record.payload)

        def count_nodes(node: Any) -> int:
            if not isinstance(node, dict):
                return 0
            total = 1
            for child in node.get("children", []) or []:
                total += count_nodes(child)
            return total

        node_count = count_nodes(payload.get("root"))

    summary = f"Branch '{node_topic}' ({node_id}) captured in map '{map_id}'. Current map has ~{node_count} nodes."
    return {"summary": summary}
