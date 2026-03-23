# EkoBrain Collab (mind-elixir-core based)

Minimal stable rebuild using the SSShooter `mind-elixir` core package (repo: `mind-elixir-core`).

## Collaboration Purpose
ClawMindMap is designed as a **shared thinking space** between an OpenClaw user and OpenClaw agents.
- The user captures ideas, notes, references, and decisions.
- Agents help organize, link, summarize, and execute from that graph context.
- The graph becomes a live collaboration surface for planning, building, and tracking work together.

## Stack
- Frontend: React + Vite + TypeScript + `mind-elixir`
- Backend: FastAPI + SQLite
- Tests: Vitest (unit + smoke), Pytest (API)

## Phase 1 Features (TheBrain-style)
- Starter graph visible at first load (`EkoBrain` + 4 branches and children)
- **Focus Mode ON/OFF**
  - Centers selected node in focus mode
  - Keeps graph visible (no blank canvas)
  - Emphasizes selected node context (parent/children and local branch)
- **Relationship navigation quick actions**
  - Go to Root
  - Expand/Collapse selected branch
  - Breadcrumb path for selected node
  - Keyboard shortcuts: `F` focus, `R` root, `E` expand/collapse
- **Notes panel v2**
  - Structured sections: Summary, Tasks checklist, References, Details
  - Uses same persisted note content format (serialized markdown sections)
  - Reliable node-note activation on selection with stale-load protection
  - Auto-save + manual save + templates retained
- **UX polish**
  - 3/5 graph + 2/5 notes split preserved
  - Cleaner status pill and active node context
  - Less noisy status updates and clearer active context
- Existing save/load/summarize and note save flows remain intact

## Phase 2 Features (cross-link relationships)
- **True non-tree relationships**
  - Map payload now includes `relations: [{id, source, target, type?}]`
  - Add relation between selected node and any other node from UI
  - Remove relation directly from related-thought list
- **Relationship badges + related-thought jump**
  - Selected-node badges show related count and total link count
  - Related-thought section lists linked nodes and optional relation type
  - One-click jump to any related thought
- **Relation rendering layer (Mind Elixir-compatible)**
  - Relation tags displayed under graph for selected node (`↔ related`) 
  - Chips are clickable jump shortcuts and include relation type when provided
  - Works without blank-map regressions even in focus mode
- **Backend compatibility and safety**
  - Sanitizer validates relation endpoints against existing node ids
  - Invalid/self relations are dropped
  - Legacy saved maps (without `relations`) auto-load with `relations: []`

## Phase 3 Features (history, backlinks, keyboard-first)
- **Timeline / history panel**
  - Tracks meaningful operations: node add/delete, relation add/remove, note save, map save/load/reset, snapshot create/restore.
  - Events are timestamped and shown in a recent timeline panel.
- **Restore points / snapshots**
  - `Create Restore Point` captures current `root + relations`.
  - `Restore Latest` restores the latest snapshot and logs timeline event.
- **Backlinks explorer**
  - Selected node now shows clear inbound and outbound relation lists.
  - Each entry supports click-to-jump navigation to the linked node.
- **Keyboard-first navigation (conflict-safe defaults)**
  - `F`: toggle focus mode
  - `R` / `G`: go root
  - `E`: expand/collapse selected branch
  - `K` / `J` (also `[` / `]`): jump prev/next related node
  - `C`: quick create child node
- **Persistence compatibility**
  - Payload extended with `meta: { history: TimelineEvent[], snapshots: Snapshot[] }`.
  - Legacy payloads without `meta` still load and are normalized to empty arrays.

## Phase 4 Features (TheBrain-style visual relation links)
- **Relation links overlay on map canvas**
  - Cross-relations are rendered as subtle SVG curves over the graph canvas.
  - Inbound vs outbound links use distinct low-opacity colors.
  - Highlight state strengthens opacity/weight for selected/hovered relation context.
- **Interaction-safe rendering**
  - Overlay lines are lightweight and non-blocking (`pointer-events: none`).
  - Position recompute is synced on map refresh, selection changes, resize, and DOM mutations.
- **UX controls**
  - `Show Relation Links` toggle to show/hide the overlay.
  - `Link intensity` preset (`Light`, `Medium`) to tune visibility.

## Run
### Docker (recommended)
```bash
docker compose up -d --build
```

App: `http://127.0.0.1:8090`
API health: `http://127.0.0.1:8090/api/health`

Stop:
```bash
docker compose down
```

### Local Dev (without Docker)
#### Backend
```bash
cd backend
python3.12 -m venv ../.venv
source ../.venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

#### Frontend
```bash
cd frontend
npm install
npm run dev
```
App: `http://127.0.0.1:5173` (or next available Vite port)

## Tests
### Backend
```bash
source .venv/bin/activate
PYTHONPATH=backend pytest -q backend/tests
```

### Frontend unit
```bash
cd frontend
npm test
```

### Frontend smoke e2e
```bash
cd frontend
npm run test:e2e
```

### Workspace e2e smoke
```bash
cd e2e
npm install
npm test
```

## API Endpoints
- `GET /health`
- `GET /maps/{id}`
- `PUT /maps/{id}`
- `GET /maps/{id}/notes/{node_id}`
- `POST /maps/{id}/notes/{node_id}`
- `POST /maps/{id}/ai/summarize-branch`

## Screenshots (from final running app state)

### Graph Overview
![Graph Overview](./docs/screenshots/overview-graph.png)

### Reset/Starter State
![Reset Starter View](./docs/screenshots/reset-starter-view.png)

### Visual Relation Links
![Relation Links](./docs/screenshots/relation-links.png)

### Backlinks Explorer
![Backlinks Panel](./docs/screenshots/backlinks-panel.png)

## QA Artifacts
- Existing: `artifacts/qa/*`
- Phase 1: `artifacts/qa/phase1/`
- Phase 2: `artifacts/qa/phase2/`
- Phase 4 links: `artifacts/qa/phase4-links/`
  - `links-hidden.png`
  - `links-visible.png`
  - `links-selected-highlight.png`

## Quick Start

For simple step-by-step setup, see **[QUICKSTART.md](./QUICKSTART.md)**.
