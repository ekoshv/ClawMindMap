from __future__ import annotations

from copy import deepcopy
from typing import Any

from .starter_map import get_starter_map


def _clean_node(node: Any) -> dict | None:
    if not isinstance(node, dict):
        return None
    node_id = node.get("id")
    topic = node.get("topic")
    if not isinstance(node_id, str) or not node_id.strip():
        return None
    if not isinstance(topic, str) or not topic.strip():
        return None

    cleaned = {"id": node_id.strip(), "topic": topic.strip()}
    children_raw = node.get("children")
    if isinstance(children_raw, list):
        children = []
        seen: set[str] = set()
        for child in children_raw:
            child_clean = _clean_node(child)
            if child_clean and child_clean["id"] not in seen:
                seen.add(child_clean["id"])
                children.append(child_clean)
        if children:
            cleaned["children"] = children
    return cleaned


def _collect_node_ids(node: Any) -> set[str]:
    if not isinstance(node, dict):
        return set()
    node_id = node.get("id")
    if not isinstance(node_id, str) or not node_id.strip():
        return set()
    ids = {node_id.strip()}
    children = node.get("children")
    if isinstance(children, list):
        for child in children:
            ids.update(_collect_node_ids(child))
    return ids


def _clean_relations(relations: Any, valid_ids: set[str]) -> list[dict]:
    if not isinstance(relations, list):
        return []

    cleaned: list[dict] = []
    seen: set[str] = set()

    for rel in relations:
        if not isinstance(rel, dict):
            continue

        source = rel.get("source")
        target = rel.get("target")
        if not isinstance(source, str) or not source.strip():
            continue
        if not isinstance(target, str) or not target.strip():
            continue

        source = source.strip()
        target = target.strip()

        if source == target:
            continue
        if source not in valid_ids or target not in valid_ids:
            continue

        rel_type = rel.get("type")
        rel_type_clean = rel_type.strip() if isinstance(rel_type, str) and rel_type.strip() else None

        pair_key = "|".join(sorted([source, target]))
        dedupe_key = f"{pair_key}|{rel_type_clean or ''}"
        if dedupe_key in seen:
            continue
        seen.add(dedupe_key)

        rel_id = rel.get("id")
        item = {
            "id": rel_id.strip() if isinstance(rel_id, str) and rel_id.strip() else f"rel-{source}-{target}-{len(cleaned)}",
            "source": source,
            "target": target,
        }
        if rel_type_clean:
            item["type"] = rel_type_clean
        cleaned.append(item)

    return cleaned


def _clean_history(history: Any, valid_ids: set[str]) -> list[dict]:
    if not isinstance(history, list):
        return []

    cleaned: list[dict] = []
    for idx, item in enumerate(history[-100:]):
        if not isinstance(item, dict):
            continue
        ev_type = item.get("type")
        at = item.get("at")
        message = item.get("message")
        if not isinstance(ev_type, str) or not ev_type.strip():
            continue
        if not isinstance(at, str) or not at.strip():
            continue
        if not isinstance(message, str) or not message.strip():
            continue
        node_id = item.get("nodeId")
        event = {
            "id": item.get("id").strip() if isinstance(item.get("id"), str) and item.get("id").strip() else f"evt-{idx}-{at}",
            "type": ev_type.strip(),
            "at": at.strip(),
            "message": message.strip(),
        }
        if isinstance(node_id, str) and node_id.strip() in valid_ids:
            event["nodeId"] = node_id.strip()
        cleaned.append(event)
    return cleaned[-60:]


def _clean_snapshots(snapshots: Any, valid_ids: set[str]) -> list[dict]:
    if not isinstance(snapshots, list):
        return []

    cleaned: list[dict] = []
    for idx, item in enumerate(snapshots[-20:]):
        if not isinstance(item, dict):
            continue
        root = _clean_node(item.get("root"))
        if root is None:
            continue
        relations = _clean_relations(item.get("relations"), valid_ids)
        cleaned.append(
            {
                "id": item.get("id").strip() if isinstance(item.get("id"), str) and item.get("id").strip() else f"snap-{idx}",
                "at": item.get("at").strip() if isinstance(item.get("at"), str) and item.get("at").strip() else "",
                "label": item.get("label").strip() if isinstance(item.get("label"), str) and item.get("label").strip() else "Restore point",
                "root": root,
                "relations": relations,
            }
        )
    return cleaned[-10:]


def sanitize_map_payload(payload: Any) -> tuple[dict, bool]:
    starter = get_starter_map()
    if not isinstance(payload, dict):
        return starter, True

    root = _clean_node(payload.get("root"))
    if root is None:
        return starter, True

    valid_ids = _collect_node_ids(root)
    relations = _clean_relations(payload.get("relations"), valid_ids)

    meta = payload.get("meta") if isinstance(payload.get("meta"), dict) else {}
    history = _clean_history(meta.get("history"), valid_ids)
    snapshots = _clean_snapshots(meta.get("snapshots"), valid_ids)

    cleaned = {
        "id": str(payload.get("id") or root["id"]),
        "topic": str(payload.get("topic") or root["topic"]),
        "root": root,
        "relations": relations,
        "meta": {"history": history, "snapshots": snapshots},
    }
    return deepcopy(cleaned), False
