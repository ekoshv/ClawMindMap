import { useEffect, useMemo, useRef, useState } from 'react'
import { MindMapCanvas } from './components/MindMapCanvas'
import { apiGetMap, apiLoadNote, apiSaveMap, apiSaveNote, apiSummarizeBranch } from './lib/api'
import {
  addChild,
  addRelation,
  buildVisibleMap,
  defaultMeta,
  deleteNode,
  findPath,
  flattenNodes,
  flattenNodesWithDepth,
  getNodeById,
  getRelatedRelations,
  removeRelation,
  sanitizeMap,
  starterMap,
  updateNodeTopic,
  type MapSnapshot,
  type MindMapPayload,
  type TimelineEvent,
  type TimelineEventType,
} from './lib/map'
import { defaultNoteSections, parseNoteSections, serializeNoteSections, type NoteSections } from './lib/notes'
import './styles.css'

const MAX_HISTORY = 60
const MAX_SNAPSHOTS = 10
const NOTES_NODE_ID = 'notes-inbox'

function eventText(type: TimelineEventType, detail: string): string {
  return `${type.replace('.', ' · ')} — ${detail}`
}

function ensureNotesNode(map: MindMapPayload): MindMapPayload {
  const exists = flattenNodes(map.root).some((n) => n.id === NOTES_NODE_ID)
  if (exists) return map
  const next = JSON.parse(JSON.stringify(map)) as MindMapPayload
  next.root.children = next.root.children ?? []
  next.root.children.push({ id: NOTES_NODE_ID, topic: 'Notes', children: [{ id: 'notes-today', topic: 'Today' }] })
  return next
}

export default function App() {
  const [map, setMap] = useState<MindMapPayload>(starterMap())
  const [selectedId, setSelectedId] = useState('root')
  const [status, setStatus] = useState('Ready')
  const [focusMode, setFocusMode] = useState(false)
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set())
  const [noteSections, setNoteSections] = useState<NoteSections>(defaultNoteSections())
  const [noteDirty, setNoteDirty] = useState(false)
  const [autoSave, setAutoSave] = useState(true)
  const [lastSavedAt, setLastSavedAt] = useState<string>('')
  const [relationTargetId, setRelationTargetId] = useState('')
  const [relationType, setRelationType] = useState('')
  const [showRelationLinks, setShowRelationLinks] = useState(true)
  const [relationLinkIntensity, setRelationLinkIntensity] = useState<'light' | 'medium'>('light')
  const [hoveredRelationId, setHoveredRelationId] = useState<string | null>(null)
  const [showAllRelationChips, setShowAllRelationChips] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>('dark')
  const [fontScale, setFontScale] = useState<'normal' | 'large'>('normal')
  const [doubleRightClickSelect, setDoubleRightClickSelect] = useState(true)
  const [viewMode, setViewMode] = useState<'quick' | 'full'>('full')
  const [quickNoteInput, setQuickNoteInput] = useState('')
  const loadTokenRef = useRef(0)

  const allNodes = useMemo(() => flattenNodes(map.root), [map.root])
  const nodesWithDepth = useMemo(() => flattenNodesWithDepth(map.root), [map.root])
  const selectedNode = useMemo(() => allNodes.find((n) => n.id === selectedId) ?? map.root, [allNodes, map, selectedId])
  const visibleMap = useMemo(() => buildVisibleMap(map, selectedNode.id, focusMode, collapsedIds), [map, selectedNode.id, focusMode, collapsedIds])
  const breadcrumbs = useMemo(() => findPath(map.root, selectedNode.id).map((node) => node.topic), [map, selectedNode.id])

  const selectedRelations = useMemo(() => getRelatedRelations(map, selectedNode.id), [map, selectedNode.id])

  const outboundRelations = useMemo(() => selectedRelations.filter((r) => r.source === selectedNode.id), [selectedRelations, selectedNode.id])
  const inboundRelations = useMemo(() => selectedRelations.filter((r) => r.target === selectedNode.id), [selectedRelations, selectedNode.id])
  const highlightedRelationId = hoveredRelationId

  const timelineEvents = useMemo(() => map.meta?.history ?? [], [map.meta])
  const latestSnapshot = useMemo(() => {
    const snapshots = map.meta?.snapshots ?? []
    return snapshots[snapshots.length - 1]
  }, [map.meta])

  const recordHistory = (type: TimelineEventType, message: string, nodeId?: string) => {
    const event: TimelineEvent = {
      id: `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      at: new Date().toISOString(),
      type,
      message,
      ...(nodeId ? { nodeId } : {}),
    }
    setMap((prev) => ({
      ...prev,
      meta: {
        history: [...(prev.meta?.history ?? []), event].slice(-MAX_HISTORY),
        snapshots: prev.meta?.snapshots ?? [],
      },
    }))
  }

  useEffect(() => {
    void (async () => {
      try {
        const loaded = await apiGetMap()
        const clean = sanitizeMap(loaded.payload)
        const event: TimelineEvent = {
          id: `evt-${Date.now().toString(36)}-load`,
          at: new Date().toISOString(),
          type: 'map.load',
          message: eventText('map.load', 'Loaded map from backend'),
          nodeId: clean.map.root.id,
        }
        const ensured = ensureNotesNode(clean.map)
        setMap({
          ...ensured,
          meta: {
            history: [...(ensured.meta?.history ?? []), event].slice(-MAX_HISTORY),
            snapshots: ensured.meta?.snapshots ?? [],
          },
        })
        setSelectedId(clean.map.root.id)
        setStatus(clean.fallback || loaded.fallback ? 'Loaded with starter fallback' : 'Loaded map from backend')
      } catch {
        setMap(starterMap())
        setStatus('Using local starter map')
      }
    })()
  }, [])

  useEffect(() => {
    const token = ++loadTokenRef.current
    void (async () => {
      const value = await apiLoadNote(selectedNode.id).catch(() => '')
      if (token !== loadTokenRef.current) return
      setNoteSections(parseNoteSections(value))
      setNoteDirty(false)
      setStatus(`Selected: ${selectedNode.topic}`)
    })()
  }, [selectedNode.id, selectedNode.topic])

  useEffect(() => {
    const fallbackTarget = allNodes.find((n) => n.id !== selectedNode.id)?.id ?? ''
    setRelationTargetId((prev) => {
      if (prev && prev !== selectedNode.id && allNodes.some((n) => n.id === prev)) return prev
      return fallbackTarget
    })
  }, [allNodes, selectedNode.id])

  const serializedNote = useMemo(() => serializeNoteSections(noteSections), [noteSections])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth <= 900) {
      setViewMode('quick')
    }
  }, [])

  useEffect(() => {
    document.documentElement.style.setProperty('--app-font-size', fontScale === 'large' ? '17px' : '15px')
  }, [fontScale])

  useEffect(() => {
    if (!autoSave || !noteDirty) return
    const t = setTimeout(async () => {
      try {
        await apiSaveNote(selectedNode.id, serializedNote)
        setNoteDirty(false)
        setLastSavedAt(new Date().toLocaleTimeString())
        setStatus('Note auto-saved')
        recordHistory('note.save', eventText('note.save', `Auto-saved note for ${selectedNode.topic}`), selectedNode.id)
      } catch {
        setStatus('Note auto-save failed')
      }
    }, 900)
    return () => clearTimeout(t)
  }, [autoSave, noteDirty, serializedNote, selectedNode.id, selectedNode.topic])

  const getRelatedNodeIds = () => {
    const ids = selectedRelations.map((relation) => (relation.source === selectedNode.id ? relation.target : relation.source))
    return [...new Set(ids)]
  }

  const jumpRelated = (direction: 1 | -1) => {
    const relatedIds = getRelatedNodeIds()
    if (!relatedIds.length) {
      setStatus('No related nodes to jump')
      return
    }
    const index = relatedIds.indexOf(selectedNode.id)
    const base = index >= 0 ? index : -1
    const nextIndex = (base + direction + relatedIds.length) % relatedIds.length
    const nextId = relatedIds[nextIndex]
    const nextNode = getNodeById(map.root, nextId)
    if (!nextNode) return
    setSelectedId(nextNode.id)
    setStatus(`Jumped to related: ${nextNode.topic}`)
  }

  const onToggleBranch = () => {
    const hasChildren = (selectedNode.children?.length ?? 0) > 0
    if (!hasChildren) {
      setStatus('No child branch to collapse')
      return
    }
    setCollapsedIds((ids) => {
      const next = new Set(ids)
      if (next.has(selectedNode.id)) {
        next.delete(selectedNode.id)
        setStatus('Selected branch expanded')
      } else {
        next.add(selectedNode.id)
        setStatus('Selected branch collapsed')
      }
      return next
    })
  }

  const onAddChild = () => {
    setMap((m) => addChild(m, selectedNode.id || m.root.id))
    setCollapsedIds((set) => {
      const next = new Set(set)
      next.delete(selectedNode.id)
      return next
    })
    setStatus('Child node added')
    recordHistory('node.add', eventText('node.add', `Added child under ${selectedNode.topic}`), selectedNode.id)
  }

  const onDelete = () => {
    if (selectedNode.id === map.root.id) {
      setStatus('Root node cannot be deleted')
      return
    }
    const deletedTopic = selectedNode.topic
    const deletedId = selectedNode.id
    setMap((m) => deleteNode(m, selectedNode.id))
    setSelectedId(map.root.id)
    setStatus('Selected node deleted')
    recordHistory('node.delete', eventText('node.delete', `Deleted ${deletedTopic}`), deletedId)
  }

  const onAddRelation = () => {
    if (!relationTargetId || relationTargetId === selectedNode.id) {
      setStatus('Pick a different node for relation')
      return
    }
    const target = allNodes.find((n) => n.id === relationTargetId)
    setMap((m) => addRelation(m, selectedNode.id, relationTargetId, relationType))
    setStatus('Relation added')
    recordHistory('relation.add', eventText('relation.add', `${selectedNode.topic} ↔ ${target?.topic ?? relationTargetId}`), selectedNode.id)
  }

  const onRemoveRelation = (relationId: string) => {
    setMap((m) => removeRelation(m, relationId))
    setStatus('Relation removed')
    recordHistory('relation.remove', eventText('relation.remove', `Removed relation ${relationId}`), selectedNode.id)
  }

  const onSave = async () => {
    try {
      const saveEvent: TimelineEvent = {
        id: `evt-${Date.now().toString(36)}-save`,
        at: new Date().toISOString(),
        type: 'map.save',
        message: eventText('map.save', 'Map saved to backend'),
        nodeId: selectedNode.id,
      }
      const payloadWithEvent: MindMapPayload = {
        ...map,
        meta: {
          history: [...(map.meta?.history ?? []), saveEvent].slice(-MAX_HISTORY),
          snapshots: map.meta?.snapshots ?? [],
        },
      }
      await apiSaveMap(payloadWithEvent)
      setMap(payloadWithEvent)
      setStatus('Map saved')
    } catch {
      setStatus('Save failed')
    }
  }

  const onLoad = async () => {
    try {
      const loaded = await apiGetMap()
      const clean = sanitizeMap(loaded.payload)
      const event: TimelineEvent = {
        id: `evt-${Date.now().toString(36)}-manual-load`,
        at: new Date().toISOString(),
        type: 'map.load',
        message: eventText('map.load', 'Map loaded manually'),
        nodeId: clean.map.root.id,
      }
      const ensured = ensureNotesNode(clean.map)
      setMap({
        ...ensured,
        meta: {
          history: [...(ensured.meta?.history ?? []), event].slice(-MAX_HISTORY),
          snapshots: ensured.meta?.snapshots ?? [],
        },
      })
      setSelectedId(clean.map.root.id)
      setStatus(clean.fallback || loaded.fallback ? 'Loaded with starter fallback' : 'Map loaded')
    } catch {
      setStatus('Load failed')
    }
  }

  const onReset = () => {
    const confirmation = window.prompt('This is destructive. Type RESET to continue:')
    if (confirmation !== 'RESET') {
      setStatus('Reset cancelled')
      return
    }

    const preResetSnapshot: MapSnapshot = {
      id: `snap-${Date.now().toString(36)}-pre-reset`,
      at: new Date().toISOString(),
      label: `Auto backup before reset (${selectedNode.topic})`,
      root: JSON.parse(JSON.stringify(map.root)),
      relations: JSON.parse(JSON.stringify(map.relations ?? [])),
    }

    const next = starterMap()
    const event: TimelineEvent = {
      id: `evt-${Date.now().toString(36)}-reset`,
      at: new Date().toISOString(),
      type: 'map.reset',
      message: eventText('map.reset', 'Map reset to starter (with auto-backup)'),
      nodeId: 'root',
    }
    setMap({
      ...next,
      meta: {
        history: [...(map.meta?.history ?? []), event].slice(-MAX_HISTORY),
        snapshots: [...(map.meta?.snapshots ?? []), preResetSnapshot].slice(-MAX_SNAPSHOTS),
      },
    })
    setSelectedId('root')
    setCollapsedIds(new Set())
    setFocusMode(false)
    setRelationType('')
    setStatus('Starter map reset (backup created)')
  }

  const onSummarize = async () => {
    try {
      const summary = await apiSummarizeBranch(selectedNode)
      setStatus(`Summary: ${summary}`)
    } catch {
      setStatus('Summarize failed')
    }
  }

  const onSaveNote = async () => {
    try {
      await apiSaveNote(selectedNode.id, serializedNote)
      setNoteDirty(false)
      setLastSavedAt(new Date().toLocaleTimeString())
      setStatus('Note saved')
      recordHistory('note.save', eventText('note.save', `Saved note for ${selectedNode.topic}`), selectedNode.id)
    } catch {
      setStatus('Note save failed')
    }
  }

  const onFocusToggle = () => {
    setFocusMode((value) => !value)
    setStatus(!focusMode ? 'Focus mode enabled' : 'Focus mode disabled')
  }

  const onCreateSnapshot = () => {
    const snapshot: MapSnapshot = {
      id: `snap-${Date.now().toString(36)}`,
      at: new Date().toISOString(),
      label: `Restore point (${selectedNode.topic})`,
      root: JSON.parse(JSON.stringify(map.root)),
      relations: JSON.parse(JSON.stringify(map.relations ?? [])),
    }
    const event: TimelineEvent = {
      id: `evt-${Date.now().toString(36)}-snapshot`,
      at: new Date().toISOString(),
      type: 'snapshot.create',
      message: eventText('snapshot.create', snapshot.label),
      nodeId: selectedNode.id,
    }
    setMap((prev) => ({
      ...prev,
      meta: {
        history: [...(prev.meta?.history ?? []), event].slice(-MAX_HISTORY),
        snapshots: [...(prev.meta?.snapshots ?? []), snapshot].slice(-MAX_SNAPSHOTS),
      },
    }))
    setStatus('Restore point created')
  }

  const onRestoreLatestSnapshot = () => {
    const snapshot = latestSnapshot
    if (!snapshot) {
      setStatus('No snapshot available')
      return
    }
    const event: TimelineEvent = {
      id: `evt-${Date.now().toString(36)}-restore`,
      at: new Date().toISOString(),
      type: 'snapshot.restore',
      message: eventText('snapshot.restore', `Restored ${snapshot.label}`),
      nodeId: map.root.id,
    }

    setMap((prev) => ({
      ...prev,
      root: JSON.parse(JSON.stringify(snapshot.root)),
      relations: JSON.parse(JSON.stringify(snapshot.relations)),
      meta: {
        history: [...(prev.meta?.history ?? []), event].slice(-MAX_HISTORY),
        snapshots: prev.meta?.snapshots ?? [],
      },
    }))
    setSelectedId('root')
    setStatus('Latest restore point restored')
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const tag = target?.tagName.toLowerCase()
      if (tag === 'textarea' || tag === 'input' || tag === 'select' || event.metaKey || event.ctrlKey) return

      const key = event.key.toLowerCase()
      if (key === 'f') {
        event.preventDefault()
        onFocusToggle()
        return
      }
      if (key === 'r' || key === 'g') {
        event.preventDefault()
        setSelectedId(map.root.id)
        setStatus('Moved to root node')
        return
      }
      if (key === 'e') {
        event.preventDefault()
        onToggleBranch()
        return
      }
      if (key === 'c') {
        event.preventDefault()
        onAddChild()
        return
      }
      if (key === 'j' || key === ']') {
        event.preventDefault()
        jumpRelated(1)
        return
      }
      if (key === 'k' || key === '[') {
        event.preventDefault()
        jumpRelated(-1)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const updateSection = (key: keyof NoteSections, value: string) => {
    setNoteSections((prev) => ({ ...prev, [key]: value }))
    setNoteDirty(true)
  }

  const insertTemplate = (kind: 'todo' | 'meeting' | 'idea') => {
    const templates = {
      todo: '- [ ] Next step\n- [ ] Blocker\n- [ ] Owner',
      meeting: 'Meeting Notes\n- Context:\n- Decisions:\n- Actions:',
      idea: 'Idea\nProblem:\nProposed Solution:\nWhy now:',
    }
    updateSection('details', `${noteSections.details}${noteSections.details ? '\n\n' : ''}${templates[kind]}`)
    setStatus(`Inserted ${kind} template`)
  }

  const onNodeTopicChange = (nodeId: string, topic: string) => {
    setMap((prev) => updateNodeTopic(prev, nodeId, topic))
    if (selectedNode.id === nodeId) {
      setStatus(`Renamed node to: ${topic}`)
    }
  }

  type ReferenceItem = { label: string; raw: string; href: string; isFile: boolean }

  const referenceItems: ReferenceItem[] = noteSections.references
    .split('\n')
    .map((line) => line.replace(/^[-*]\s*/, '').trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|').map((p) => p.trim())
      const label = parts.length > 1 ? parts[0] : line
      const raw = parts.length > 1 ? parts.slice(1).join('|').trim() : line

      const isWeb = /^https?:\/\//i.test(raw)
      const isFile = /^file:\/\//i.test(raw) || /^[a-zA-Z]:[\\/]/.test(raw) || raw.startsWith('/') || raw.startsWith('~')
      const href = isWeb
        ? raw
        : isFile
          ? `/api/files?path=${encodeURIComponent(raw)}&download=true`
          : raw
      return { label, raw, href, isFile }
    })

  const onQuickCapture = async () => {
    const text = quickNoteInput.trim()
    if (!text) {
      setStatus('Quick note is empty')
      return
    }
    try {
      const current = await apiLoadNote(NOTES_NODE_ID).catch(() => '')
      const stamp = new Date().toLocaleString()
      const next = `${current?.trim() ? `${current.trim()}\n` : ''}- [${stamp}] ${text}\n`
      await apiSaveNote(NOTES_NODE_ID, next)
      setQuickNoteInput('')
      setSelectedId(NOTES_NODE_ID)
      setStatus('Quick note captured to Notes inbox')
      recordHistory('note.save', eventText('note.save', 'Quick note captured'), NOTES_NODE_ID)
    } catch {
      setStatus('Quick capture failed')
    }
  }

  const renderLinkItem = (relationId: string, nodeId: string, relationType?: string) => {
    const node = getNodeById(map.root, nodeId)
    if (!node) return null
    return (
      <li key={`${relationId}-${nodeId}`}>
        <button
          className={`linklike ${highlightedRelationId === relationId ? 'is-hovered' : ''}`}
          onMouseEnter={() => setHoveredRelationId(relationId)}
          onMouseLeave={() => setHoveredRelationId(null)}
          onFocus={() => setHoveredRelationId(relationId)}
          onBlur={() => setHoveredRelationId(null)}
          onClick={() => { setSelectedId(node.id); setStatus(`Jumped to related: ${node.topic}`) }}
        >
          {node.topic}
        </button>
        {relationType ? <span className="tag">{relationType}</span> : null}
        <button className="danger-text" data-testid={`remove-relation-${relationId}`} onClick={() => onRemoveRelation(relationId)}>remove</button>
      </li>
    )
  }

  return (
    <main>
      <header className="app-header">
        <h1 className="brand-title">
          <img src="/branding/ekobrain-logo.png" alt="EkoBrain logo" className="brand-logo" />
          <span>EkoBrain Collab</span>
        </h1>
        <p className="status-pill" data-testid="status">{status}</p>
      </header>

      {viewMode === 'quick' ? (
        <section className="quick-capture" data-testid="quick-capture">
          <h2>Quick Note Capture</h2>
          <p className="muted">Fast capture to <strong>EkoBrain / Notes</strong>. I’ll organize it later.</p>
          <textarea
            rows={8}
            placeholder="Type your idea quickly..."
            value={quickNoteInput}
            onChange={(e) => setQuickNoteInput(e.target.value)}
          />
          <div className="quick-actions">
            <button onClick={onQuickCapture}>Capture to Notes</button>
            <button onClick={() => { setViewMode('full'); setSelectedId(NOTES_NODE_ID) }}>Open Full EkoBrain</button>
          </div>
        </section>
      ) : (
      <>
      <div className="toolbar" aria-label="Main controls">
        <button onClick={onAddChild}>Add Child</button>
        <button onClick={onSave}>Save Map</button>
        <button onClick={onLoad}>Load Map</button>
        <button onClick={onSummarize}>Summarize Branch</button>
        <button data-testid="focus-toggle" onClick={onFocusToggle}>{focusMode ? 'Focus Mode: ON' : 'Focus Mode: OFF'}</button>
        <button onClick={() => setSelectedId(map.root.id)}>Go to Root</button>
        <button onClick={onToggleBranch}>Expand/Collapse Branch</button>
        <button data-testid="create-snapshot" onClick={onCreateSnapshot}>Create Restore Point</button>
        <button data-testid="restore-latest" onClick={onRestoreLatestSnapshot}>Restore Latest</button>
        <button onClick={() => setViewMode('quick')}>Quick Capture View</button>
        <button onClick={() => setShowSettings((v) => !v)}>{showSettings ? 'Close Settings' : 'Settings'}</button>
      </div>

      {showSettings ? (
        <div className="settings-panel" data-testid="settings-panel">
          <h3>Settings</h3>
          <div className="settings-grid">
            <label>
              Theme
              <select value={theme} onChange={(e) => setTheme(e.target.value === 'dark' ? 'dark' : 'light')}>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </label>
            <label>
              Font size
              <select value={fontScale} onChange={(e) => setFontScale(e.target.value === 'large' ? 'large' : 'normal')}>
                <option value="normal">Normal</option>
                <option value="large">Large</option>
              </select>
            </label>
          </div>

          <div className="related-panel" style={{ marginTop: '0.8rem' }}>
            <h3>Interaction Shortcuts</h3>
            <label>
              <input
                type="checkbox"
                checked={doubleRightClickSelect}
                onChange={(e) => setDoubleRightClickSelect(e.target.checked)}
              />
              Double right click on a node selects it
            </label>
            <p className="muted" style={{ marginTop: '0.35rem' }}>
              Keyboard: F focus, R/G root, E expand/collapse, K/J related jump, C add child
            </p>
          </div>

          <div className="danger-zone">
            <strong>Danger Zone</strong>
            <div className="danger-actions">
              <button onClick={onDelete}>Delete Selected</button>
              <button className="danger-btn" onClick={onReset}>Reset to Starter (Destructive)</button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="layout">
        <section>
          <div className="selection-bar">
            <label>
              Selected Node
              <select
                data-testid="selected-node"
                value={selectedNode.id}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {nodesWithDepth.map(({ node, depth }) => (
                  <option key={node.id} value={node.id}>
                    {`${'\u00A0\u00A0'.repeat(depth)}${depth > 0 ? '↳ ' : ''}${node.topic}`}
                  </option>
                ))}
              </select>
            </label>
            <div className="relation-badges" data-testid="relation-counts">
              <span className="badge">Direct relations: {selectedRelations.length}</span>
              <span className="badge">Total relations in map: {(map.relations ?? []).length}</span>
              <span className="badge">Timeline events: {timelineEvents.length}</span>
              <span className="badge">Snapshots: {map.meta?.snapshots?.length ?? 0}</span>
            </div>
            <p className="crumbs" data-testid="breadcrumbs">Path: {breadcrumbs.join(' / ')}</p>
            <p className="shortcuts" data-testid="shortcut-list">Shortcuts: <kbd>F</kbd> focus, <kbd>R/G</kbd> root, <kbd>E</kbd> expand/collapse, <kbd>K/J</kbd> (or <kbd>[</kbd>/<kbd>]</kbd>) prev/next related, <kbd>C</kbd> quick child</p>

            <div className="relation-visual-controls" data-testid="relation-visual-controls">
              <label>
                <input
                  data-testid="toggle-relation-links"
                  type="checkbox"
                  checked={showRelationLinks}
                  onChange={(e) => setShowRelationLinks(e.target.checked)}
                />
                Show Relation Links
              </label>
              <label>
                <input
                  data-testid="toggle-all-relations"
                  type="checkbox"
                  checked={showAllRelationChips}
                  onChange={(e) => setShowAllRelationChips(e.target.checked)}
                />
                Show all relations
              </label>
              <label>
                Link intensity
                <select
                  data-testid="relation-intensity"
                  value={relationLinkIntensity}
                  onChange={(e) => setRelationLinkIntensity(e.target.value === 'medium' ? 'medium' : 'light')}
                >
                  <option value="light">Light</option>
                  <option value="medium">Medium</option>
                </select>
              </label>
            </div>

            <div className="relation-editor" data-testid="relation-editor">
              <label>
                Link selected thought to
                <select data-testid="relation-target" value={relationTargetId} onChange={(e) => setRelationTargetId(e.target.value)}>
                  {nodesWithDepth
                    .filter(({ node }) => node.id !== selectedNode.id)
                    .map(({ node, depth }) => (
                      <option key={node.id} value={node.id}>
                        {`${'\u00A0\u00A0'.repeat(depth)}${depth > 0 ? '↳ ' : ''}${node.topic}`}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Relation type (optional)
                <input
                  data-testid="relation-type"
                  value={relationType}
                  onChange={(e) => setRelationType(e.target.value)}
                  placeholder="depends-on / blocks / supports"
                />
              </label>
              <button data-testid="add-relation" onClick={onAddRelation}>Add Relation</button>
            </div>
          </div>

          <MindMapCanvas
            map={visibleMap}
            selectedId={selectedNode.id}
            focusMode={focusMode}
            relations={map.relations ?? []}
            allNodes={allNodes}
            showRelationLinks={showRelationLinks}
            relationLinkIntensity={relationLinkIntensity}
            highlightedRelationId={highlightedRelationId}
            showAllRelationChips={showAllRelationChips}
            enableDoubleRightClickSelect={doubleRightClickSelect}
            onHoverRelation={setHoveredRelationId}
            onSelect={setSelectedId}
            onNodeTopicChange={onNodeTopicChange}
          />
        </section>

        <aside>
          <h2>Node Notes v2</h2>
          <p className="active-node">Active: <strong>{selectedNode.topic}</strong></p>

          <div className="related-panel" data-testid="backlinks-panel">
            <h3>Backlinks Explorer</h3>
            <div className="backlinks-grid">
              <div>
                <h4>Inbound ({inboundRelations.length})</h4>
                {inboundRelations.length === 0 ? <p className="muted">No inbound links.</p> : (
                  <ul data-testid="backlinks-inbound">
                    {inboundRelations.map((relation) => renderLinkItem(relation.id, relation.source, relation.type))}
                  </ul>
                )}
              </div>
              <div>
                <h4>Outbound ({outboundRelations.length})</h4>
                {outboundRelations.length === 0 ? <p className="muted">No outbound links.</p> : (
                  <ul data-testid="backlinks-outbound">
                    {outboundRelations.map((relation) => renderLinkItem(relation.id, relation.target, relation.type))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          <div className="related-panel" data-testid="timeline-panel">
            <h3>Timeline</h3>
            {timelineEvents.length === 0 ? <p className="muted">No timeline events yet.</p> : (
              <ul className="timeline-list">
                {[...timelineEvents].reverse().slice(0, 12).map((evt) => (
                  <li key={evt.id}>
                    <span className="timeline-time">{new Date(evt.at).toLocaleTimeString()}</span>
                    <span>{evt.message}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="muted" data-testid="snapshot-meta">
              Latest snapshot: {latestSnapshot ? `${latestSnapshot.label} @ ${new Date(latestSnapshot.at).toLocaleTimeString()}` : 'none'}
            </p>
          </div>

          <div className="note-tools">
            <label><input type="checkbox" checked={autoSave} onChange={(e) => setAutoSave(e.target.checked)} /> Auto-save</label>
            <button onClick={() => insertTemplate('todo')}>Todo Template</button>
            <button onClick={() => insertTemplate('meeting')}>Meeting Template</button>
            <button onClick={() => insertTemplate('idea')}>Idea Template</button>
          </div>

          <label>
            Summary
            <textarea
              data-testid="note-summary"
              rows={3}
              value={noteSections.summary}
              onChange={(e) => updateSection('summary', e.target.value)}
            />
          </label>

          <label>
            Tasks checklist
            <textarea
              data-testid="note-tasks"
              rows={4}
              value={noteSections.tasks}
              onChange={(e) => updateSection('tasks', e.target.value)}
            />
          </label>

          <label>
            References
            <textarea
              data-testid="note-references"
              rows={4}
              value={noteSections.references}
              onChange={(e) => updateSection('references', e.target.value)}
            />
          </label>
          <div className="references-preview" data-testid="references-preview">
            <strong>Open references</strong>
            {referenceItems.length === 0 ? (
              <p className="muted">No references yet.</p>
            ) : (
              <ul>
                {referenceItems.map((ref, idx) => (
                  <li key={`${ref.href}-${idx}`}>
                    <a href={ref.href} target={ref.isFile ? '_self' : '_blank'} rel="noreferrer">
                      {ref.label}
                    </a>
                    <span className="muted"> — {ref.isFile ? 'file download' : ref.raw}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <label>
            Details
            <textarea
              data-testid="note-input"
              rows={8}
              value={noteSections.details}
              onChange={(e) => updateSection('details', e.target.value)}
            />
          </label>

          <div className="note-meta">
            <span>{serializedNote.length} chars</span>
            <span>{noteDirty ? 'Unsaved changes' : 'Saved'}</span>
            <span>{lastSavedAt ? `Last saved: ${lastSavedAt}` : ''}</span>
          </div>
          <button onClick={onSaveNote}>Save Note</button>
        </aside>
      </div>
      </>
      )}
    </main>
  )
}
