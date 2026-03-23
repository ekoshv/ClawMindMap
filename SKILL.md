---
name: clawmindmap-collab
description: Collaborate with a human inside the ClawMindMap app by capturing ideas, organizing nodes, linking relationships, and maintaining actionable project state. Use when a user asks to brainstorm, structure thoughts, add/update mindmap nodes, capture quick notes, maintain todos, summarize branches, review blockers, or coordinate execution in the shared graph between OpenClaw users and OpenClaw agents.
---

Use ClawMindMap as a shared working memory between human and agent.

## Core workflow

1. Open the app and identify active context
- Read currently selected node and its note sections.
- Check related tags/links, timeline, and blockers before making changes.

2. Capture first, organize second
- If user shares raw ideas, put them quickly into `EkoBrain -> Notes` (or current inbox node).
- Convert raw notes into structured nodes only after capture is safe.

3. Keep graph + notes synchronized
- When creating or renaming nodes, update associated notes.
- Add relation links for non-tree dependencies.
- Keep backlinks meaningful; remove stale/duplicate links.

4. Maintain execution clarity
- Track `Now / Next / Later` and blockers in dedicated nodes.
- Keep tasks actionable (single clear next step per task node).
- Add references as clickable links and file references where relevant.

5. Collaborate transparently
- Summarize what changed after each significant edit batch.
- Prefer small, reversible updates.
- Use restore points before destructive actions.

## Collaboration conventions

- Use user-facing names/topics (avoid exposing internal ids in normal text).
- Keep relation labels short and semantic (e.g., `depends-on`, `supports`, `conflicts-with`).
- Keep note sections concise:
  - Summary
  - Tasks checklist
  - References
  - Details

## Safety and trust

- Treat reset/delete operations as destructive; confirm intent when uncertain.
- Preserve user-authored content; do not overwrite large note bodies silently.
- Prefer additive edits with clear changelog-style summaries.

## Practical prompts this skill should support

- "Capture this idea quickly and organize later"
- "Turn this branch into tasks"
- "Find missing links/dependencies"
- "Summarize blockers and next actions"
- "Prepare a clean handoff for tomorrow"

## Minimal done criteria for an edit cycle

- Relevant node(s) updated
- Notes synchronized
- Relations/backlinks consistent
- Next actions visible
- Short summary returned to human
