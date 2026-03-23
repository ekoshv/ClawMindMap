# ClawMindMap Quickstart (Step-by-Step)

This guide is for normal users who just want the app running quickly.

---

## 0) Prerequisites

Install these first:

- **Node.js 20+**
- **Python 3.12 or 3.13** (recommended for backend deps)
- **Git**

Check versions:

```bash
node -v
npm -v
python3.12 --version
```

---

## 1) Clone repo

```bash
git clone <YOUR_REPO_URL> ClawMindMap
cd ClawMindMap
```

---

## 1.5) Fast path with Docker (recommended)

If you have Docker, this is the easiest way:

```bash
docker compose up -d --build
```

Open:
- `http://127.0.0.1:8090`

Health:
- `http://127.0.0.1:8090/api/health`

Stop:

```bash
docker compose down
```

---

## 2) Backend setup

From repo root:

```bash
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
```

Run backend:

```bash
uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

You should see backend live at:
- `http://127.0.0.1:8000/health`

---

## 3) Frontend setup (new terminal)

Open a second terminal in repo root:

```bash
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5290 --strictPort
```

Open app:
- `http://127.0.0.1:5290`

---

## 4) Verify app works

- Graph loads
- You can select/add nodes
- Notes panel works
- Save/Load works

---

## 5) Run tests (optional but recommended)

From repo root:

### Frontend tests
```bash
cd frontend
npm test -- --run
```

### Backend tests
```bash
cd ..
source .venv/bin/activate
PYTHONPATH=backend pytest -q backend/tests
```

---

## 6) Common issues

### Issue: backend install fails with Python 3.14
Use Python 3.12 or 3.13 instead.

### Issue: frontend opens on different port
If 5290 is busy, stop old process and rerun with `--strictPort`, or open the shown Vite URL.

### Issue: save/load fails
Check backend is running and reachable:

```bash
curl http://127.0.0.1:8000/health
```

---

## 7) Public access (optional)

If using ngrok:

```bash
ngrok http 5290
```

Then open generated public URL.

---

## 8) Stop app

- In frontend terminal: `Ctrl+C`
- In backend terminal: `Ctrl+C`

---

If you want one-command startup scripts for your platform, add them under `scripts/` and link from this file.
