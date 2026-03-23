export type MindNode = { id: string; topic: string; children?: MindNode[] }
export type MindRelation = { id: string; source: string; target: string; type?: string }
export type TimelineEventType =
  | 'node.add'
  | 'node.delete'
  | 'relation.add'
  | 'relation.remove'
  | 'note.save'
  | 'map.save'
  | 'map.load'
  | 'map.reset'
  | 'snapshot.create'
  | 'snapshot.restore'

export type TimelineEvent = {
  id: string
  type: TimelineEventType
  at: string
  message: string
  nodeId?: string
}

export type MapSnapshot = {
  id: string
  at: string
  label: string
  root: MindNode
  relations: MindRelation[]
}

export type MapMeta = {
  history: TimelineEvent[]
  snapshots: MapSnapshot[]
}

export type MindMapPayload = { id: string; topic: string; root: MindNode; relations?: MindRelation[]; meta?: MapMeta }
export type MindElixirData = { nodeData: MindNode }

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value))

export const defaultMeta = (): MapMeta => ({ history: [], snapshots: [] })

export const starterMap = (): MindMapPayload => ({
  id: 'root',
  topic: 'EkoBrain',
  relations: [],
  meta: defaultMeta(),
  root: {
    id: 'root',
    topic: 'EkoBrain',
    children: [
      {
        id: 'vision',
        topic: 'Vision',
        children: [
          { id: 'vision-goals', topic: 'Goals' },
          { id: 'vision-metrics', topic: 'Success Metrics' },
        ],
      },
      {
        id: 'product',
        topic: 'Product',
        children: [
          { id: 'product-roadmap', topic: 'Roadmap' },
          { id: 'product-feedback', topic: 'User Feedback' },
        ],
      },
      {
        id: 'team',
        topic: 'Team',
        children: [
          { id: 'team-roles', topic: 'Roles' },
          { id: 'team-risks', topic: 'Risks' },
        ],
      },
      {
        id: 'operations',
        topic: 'Operations',
        children: [
          { id: 'ops-automation', topic: 'Automation' },
          { id: 'ops-budget', topic: 'Budget' },
        ],
      },
      {
        id: 'notes-inbox',
        topic: 'Notes',
        children: [
          { id: 'notes-today', topic: 'Today' },
        ],
      },
    ],
  },
})

function sanitizeNode(node: unknown): MindNode | null {
  if (!node || typeof node !== 'object') return null
  const n = node as Record<string, unknown>
  if (typeof n.id !== 'string' || !n.id.trim()) return null
  if (typeof n.topic !== 'string' || !n.topic.trim()) return null
  const clean: MindNode = { id: n.id.trim(), topic: n.topic.trim() }
  if (Array.isArray(n.children)) {
    const children = n.children.map(sanitizeNode).filter(Boolean) as MindNode[]
    if (children.length) clean.children = children
  }
  return clean
}

function sanitizeRelations(input: unknown, validIds: Set<string>): MindRelation[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const clean: MindRelation[] = []

  for (const item of input) {
    if (!item || typeof item !== 'object') continue
    const relation = item as Record<string, unknown>
    const source = typeof relation.source === 'string' ? relation.source.trim() : ''
    const target = typeof relation.target === 'string' ? relation.target.trim() : ''
    if (!source || !target || source === target) continue
    if (!validIds.has(source) || !validIds.has(target)) continue

    const a = [source, target].sort().join('|')
    const type = typeof relation.type === 'string' ? relation.type.trim() : ''
    const uniqKey = `${a}|${type}`
    if (seen.has(uniqKey)) continue
    seen.add(uniqKey)

    clean.push({
      id: typeof relation.id === 'string' && relation.id.trim() ? relation.id.trim() : `rel-${source}-${target}-${clean.length}`,
      source,
      target,
      ...(type ? { type } : {}),
    })
  }

  return clean
}

function sanitizeHistory(input: unknown, validIds: Set<string>): TimelineEvent[] {
  if (!Array.isArray(input)) return []
  return input
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null
      const raw = item as Record<string, unknown>
      const at = typeof raw.at === 'string' ? raw.at : ''
      const type = typeof raw.type === 'string' ? raw.type : ''
      const message = typeof raw.message === 'string' ? raw.message : ''
      if (!at || !type || !message) return null
      const nodeId = typeof raw.nodeId === 'string' && validIds.has(raw.nodeId) ? raw.nodeId : undefined
      return {
        id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `evt-${idx}-${at}`,
        at,
        type: type as TimelineEventType,
        message,
        ...(nodeId ? { nodeId } : {}),
      }
    })
    .filter(Boolean)
    .slice(-60) as TimelineEvent[]
}

function sanitizeSnapshots(input: unknown, validIds: Set<string>): MapSnapshot[] {
  if (!Array.isArray(input)) return []
  return input
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null
      const raw = item as Record<string, unknown>
      const root = sanitizeNode(raw.root)
      if (!root) return null
      const relations = sanitizeRelations(raw.relations, validIds)
      return {
        id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `snap-${idx}`,
        at: typeof raw.at === 'string' ? raw.at : new Date().toISOString(),
        label: typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim() : 'Restore point',
        root,
        relations,
      }
    })
    .filter(Boolean)
    .slice(-10) as MapSnapshot[]
}

export function sanitizeMap(input: unknown): { map: MindMapPayload; fallback: boolean } {
  if (!input || typeof input !== 'object') return { map: starterMap(), fallback: true }
  const raw = input as Record<string, unknown>

  const rootFromApp = sanitizeNode(raw.root)
  const rootFromElixir = sanitizeNode(raw.nodeData)
  const root = rootFromApp ?? rootFromElixir

  if (!root) return { map: starterMap(), fallback: true }

  const ids = new Set(flattenNodes(root).map((n) => n.id))
  const relations = sanitizeRelations(raw.relations, ids)

  const rawMeta = raw.meta && typeof raw.meta === 'object' ? (raw.meta as Record<string, unknown>) : undefined
  const history = sanitizeHistory(rawMeta?.history, ids)
  const snapshots = sanitizeSnapshots(rawMeta?.snapshots, ids)

  return {
    map: {
      id: typeof raw.id === 'string' ? raw.id : root.id,
      topic: typeof raw.topic === 'string' ? raw.topic : root.topic,
      root,
      relations,
      meta: {
        history,
        snapshots,
      },
    },
    fallback: false,
  }
}

export function toMindElixirData(map: MindMapPayload): MindElixirData {
  return { nodeData: clone(map.root) }
}

export function flattenNodes(node: MindNode): MindNode[] {
  return [node, ...((node.children ?? []).flatMap(flattenNodes))]
}

export function flattenNodesWithDepth(node: MindNode, depth = 0): Array<{ node: MindNode; depth: number }> {
  return [
    { node, depth },
    ...((node.children ?? []).flatMap((child) => flattenNodesWithDepth(child, depth + 1))),
  ]
}

export function findPath(root: MindNode, targetId: string): MindNode[] {
  const walk = (node: MindNode, acc: MindNode[]): MindNode[] | null => {
    const next = [...acc, node]
    if (node.id === targetId) return next
    for (const child of node.children ?? []) {
      const found = walk(child, next)
      if (found) return found
    }
    return null
  }
  return walk(root, []) ?? [root]
}

export function getNodeById(root: MindNode, nodeId: string): MindNode | undefined {
  return flattenNodes(root).find((n) => n.id === nodeId)
}

export function updateNodeTopic(map: MindMapPayload, nodeId: string, topic: string): MindMapPayload {
  const cleanTopic = topic.trim()
  if (!nodeId || !cleanTopic) return map
  const next = clone(map)

  const walk = (node: MindNode): boolean => {
    if (node.id === nodeId) {
      node.topic = cleanTopic
      return true
    }
    return (node.children ?? []).some(walk)
  }

  if (!walk(next.root)) return map
  if (next.id === nodeId) next.topic = cleanTopic
  return next
}

export function getRelatedRelations(map: MindMapPayload, nodeId: string): MindRelation[] {
  return (map.relations ?? []).filter((r) => r.source === nodeId || r.target === nodeId)
}

export function getRelatedNodeIds(map: MindMapPayload, nodeId: string): string[] {
  return getRelatedRelations(map, nodeId).map((r) => (r.source === nodeId ? r.target : r.source))
}

function pruneBySet(node: MindNode, include: Set<string>): MindNode | null {
  const children = (node.children ?? [])
    .map((child) => pruneBySet(child, include))
    .filter(Boolean) as MindNode[]

  if (!include.has(node.id) && children.length === 0) return null

  return {
    id: node.id,
    topic: node.topic,
    ...(children.length ? { children } : {}),
  }
}

export function buildVisibleMap(
  map: MindMapPayload,
  selectedId: string,
  focusMode: boolean,
  collapsedIds: Set<string>,
): MindMapPayload {
  const selectedPath = findPath(map.root, selectedId)
  const selected = selectedPath[selectedPath.length - 1] ?? map.root
  const parent = selectedPath.length > 1 ? selectedPath[selectedPath.length - 2] : null

  let workingRoot: MindNode
  if (!focusMode) {
    workingRoot = clone(map.root)
  } else {
    const include = new Set<string>(selectedPath.map((node) => node.id))
    include.add(map.root.id)
    include.add(selected.id)

    for (const child of selected.children ?? []) include.add(child.id)

    for (const relatedId of getRelatedNodeIds(map, selected.id)) include.add(relatedId)

    if (parent) {
      include.add(parent.id)
      for (const sibling of parent.children ?? []) include.add(sibling.id)
    } else {
      for (const child of map.root.children ?? []) include.add(child.id)
    }

    workingRoot = pruneBySet(map.root, include) ?? clone(map.root)
  }

  const applyCollapsed = (node: MindNode): MindNode => {
    if (!node.children?.length) return node
    if (collapsedIds.has(node.id) && node.id !== selected.id) {
      return { id: node.id, topic: node.topic }
    }
    return {
      id: node.id,
      topic: node.topic,
      children: node.children.map(applyCollapsed),
    }
  }

  return {
    ...map,
    relations: [...(map.relations ?? [])],
    root: applyCollapsed(workingRoot),
  }
}

export function addChild(map: MindMapPayload, selectedId: string, topic = 'New Node'): MindMapPayload {
  const next = clone(map)
  const targetId = selectedId || next.root.id
  const stamp = Date.now().toString(36)
  const newNode: MindNode = { id: `${targetId}-${stamp}`, topic }

  const visit = (node: MindNode): boolean => {
    if (node.id === targetId) {
      node.children = node.children ?? []
      node.children.push(newNode)
      return true
    }
    return (node.children ?? []).some(visit)
  }

  if (!visit(next.root)) {
    next.root.children = next.root.children ?? []
    next.root.children.push(newNode)
  }
  return next
}

export function deleteNode(map: MindMapPayload, selectedId: string): MindMapPayload {
  if (!selectedId || selectedId === map.root.id) return map
  const next = clone(map)
  const removeIn = (parent: MindNode): boolean => {
    if (!parent.children?.length) return false
    const index = parent.children.findIndex((c) => c.id === selectedId)
    if (index >= 0) {
      parent.children.splice(index, 1)
      return true
    }
    return parent.children.some(removeIn)
  }
  removeIn(next.root)
  next.relations = (next.relations ?? []).filter((r) => r.source !== selectedId && r.target !== selectedId)
  return next
}

export function addRelation(map: MindMapPayload, source: string, target: string, type?: string): MindMapPayload {
  if (!source || !target || source === target) return map
  const next = clone(map)
  next.relations = next.relations ?? []

  const normalizedType = type?.trim() || ''
  const exists = next.relations.some((r) => {
    const samePair = (r.source === source && r.target === target) || (r.source === target && r.target === source)
    return samePair && (r.type ?? '') === normalizedType
  })
  if (exists) return map

  next.relations.push({
    id: `rel-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    source,
    target,
    ...(normalizedType ? { type: normalizedType } : {}),
  })
  return next
}

export function removeRelation(map: MindMapPayload, relationId: string): MindMapPayload {
  const next = clone(map)
  next.relations = (next.relations ?? []).filter((r) => r.id !== relationId)
  return next
}
