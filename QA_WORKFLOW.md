# QA_WORKFLOW

## 1) Install dependencies
```bash
cd /home/ekoshv/.openclaw/workspace/projects/ekobrain-collab
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
cd frontend && npm install && cd ..
```

## 2) Run automated tests
```bash
source .venv/bin/activate
PYTHONPATH=backend pytest -q backend/tests
cd frontend && npm test && npm run test:e2e
```

## 3) Manual smoke run
Terminal A:
```bash
source .venv/bin/activate
uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

Terminal B:
```bash
cd frontend
npm run dev -- --host 127.0.0.1 --port 5173
```

Then open browser on shown Vite URL and verify:
- Starter graph renders immediately
- Add child updates status to `Child node added`
- Save map updates status to `Map saved`
- Load map restores persisted map
- Reset starter restores default map
- Summarize branch shows summary text
- Notes save/load works for current node

## 4) Capture visual artifacts
Example:
```bash
cd frontend
npx playwright screenshot --device="Desktop Chrome" http://127.0.0.1:5173 ../artifacts/qa/starter-map.png
```
