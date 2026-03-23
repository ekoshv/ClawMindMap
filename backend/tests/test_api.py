from __future__ import annotations

import os
import uuid
from pathlib import Path

from fastapi.testclient import TestClient

DB_FILE = Path('/tmp') / f"ekobrain-test-{uuid.uuid4().hex}.db"
os.environ["EKOBRAIN_DB"] = str(DB_FILE)

from app.main import app  # noqa: E402

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_map_lifecycle_and_fallback():
    res1 = client.get("/maps/demo")
    assert res1.status_code == 200
    assert res1.json()["payload"]["root"]["topic"] == "EkoBrain"

    bad = {"payload": {"root": {"id": "", "topic": ""}}}
    res2 = client.put("/maps/demo", json=bad)
    assert res2.status_code == 200
    assert res2.json()["fallback"] is True


def test_map_relations_and_legacy_compatibility():
    legacy = {
        "payload": {
            "id": "root",
            "topic": "EkoBrain",
            "root": {
                "id": "root",
                "topic": "EkoBrain",
                "children": [{"id": "vision", "topic": "Vision"}, {"id": "product", "topic": "Product"}],
            },
        }
    }
    save_legacy = client.put("/maps/demo-rel", json=legacy)
    assert save_legacy.status_code == 200
    assert save_legacy.json()["payload"]["relations"] == []
    assert save_legacy.json()["payload"]["meta"] == {"history": [], "snapshots": []}

    with_relations = {
        "payload": {
            "id": "root",
            "topic": "EkoBrain",
            "root": {
                "id": "root",
                "topic": "EkoBrain",
                "children": [{"id": "vision", "topic": "Vision"}, {"id": "product", "topic": "Product"}],
            },
            "relations": [
                {"source": "vision", "target": "product", "type": "supports"},
                {"source": "vision", "target": "ghost", "type": "invalid"},
            ],
        }
    }
    save_rel = client.put("/maps/demo-rel", json=with_relations)
    assert save_rel.status_code == 200
    assert len(save_rel.json()["payload"]["relations"]) == 1
    assert save_rel.json()["payload"]["relations"][0]["source"] == "vision"

    fetched = client.get("/maps/demo-rel")
    assert fetched.status_code == 200
    assert fetched.json()["payload"]["relations"][0]["target"] == "product"


def test_notes_and_summary():
    save_note = client.post("/maps/demo/notes/root", json={"content": "important"})
    assert save_note.status_code == 200
    get_note = client.get("/maps/demo/notes/root")
    assert get_note.json()["content"] == "important"

    summary = client.post("/maps/demo/ai/summarize-branch", json={"id": "root", "topic": "EkoBrain"})
    assert summary.status_code == 200
    assert "EkoBrain" in summary.json()["summary"]
