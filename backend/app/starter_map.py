from __future__ import annotations

from copy import deepcopy

STARTER_MAP = {
    "id": "root",
    "topic": "EkoBrain",
    "relations": [],
    "meta": {"history": [], "snapshots": []},
    "root": {
        "id": "root",
        "topic": "EkoBrain",
        "children": [
            {
                "id": "vision",
                "topic": "Vision",
                "children": [
                    {"id": "vision-goals", "topic": "Goals"},
                    {"id": "vision-metrics", "topic": "Success Metrics"},
                ],
            },
            {
                "id": "product",
                "topic": "Product",
                "children": [
                    {"id": "product-roadmap", "topic": "Roadmap"},
                    {"id": "product-feedback", "topic": "User Feedback"},
                ],
            },
            {
                "id": "team",
                "topic": "Team",
                "children": [
                    {"id": "team-roles", "topic": "Roles"},
                    {"id": "team-risks", "topic": "Risks"},
                ],
            },
            {
                "id": "operations",
                "topic": "Operations",
                "children": [
                    {"id": "ops-automation", "topic": "Automation"},
                    {"id": "ops-budget", "topic": "Budget"},
                ],
            },
        ],
    },
}


def get_starter_map() -> dict:
    return deepcopy(STARTER_MAP)
