import type { MindMapPayload } from './map'

const MAP_ID = 'default'

export async function apiGetMap(): Promise<{ payload: MindMapPayload; fallback: boolean }> {
  const res = await fetch(`/api/maps/${MAP_ID}`)
  if (!res.ok) throw new Error('Failed to load map')
  return res.json()
}

export async function apiSaveMap(payload: MindMapPayload): Promise<void> {
  const res = await fetch(`/api/maps/${MAP_ID}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ payload }),
  })
  if (!res.ok) throw new Error('Failed to save map')
}

export async function apiLoadNote(nodeId: string): Promise<string> {
  const res = await fetch(`/api/maps/${MAP_ID}/notes/${encodeURIComponent(nodeId)}`)
  if (!res.ok) throw new Error('Failed to load note')
  const data = await res.json()
  return data.content ?? ''
}

export async function apiSaveNote(nodeId: string, content: string): Promise<void> {
  const res = await fetch(`/api/maps/${MAP_ID}/notes/${encodeURIComponent(nodeId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  })
  if (!res.ok) throw new Error('Failed to save note')
}

export async function apiSummarizeBranch(node: { id: string; topic: string }): Promise<string> {
  const res = await fetch(`/api/maps/${MAP_ID}/ai/summarize-branch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(node),
  })
  if (!res.ok) throw new Error('Failed to summarize branch')
  const data = await res.json()
  return data.summary ?? ''
}
