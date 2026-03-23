import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import MindElixir from 'mind-elixir'
import { getNodeById, toMindElixirData, type MindMapPayload, type MindNode, type MindRelation } from '../lib/map'

type Props = {
  map: MindMapPayload
  selectedId: string
  focusMode: boolean
  relations: MindRelation[]
  allNodes: MindNode[]
  showRelationLinks: boolean
  relationLinkIntensity: 'light' | 'medium'
  highlightedRelationId: string | null
  showAllRelationChips?: boolean
  enableDoubleRightClickSelect?: boolean
  onSelect: (nodeId: string) => void
  onHoverRelation: (relationId: string | null) => void
  onNodeTopicChange?: (nodeId: string, topic: string) => void
}

type RelationSegment = {
  relationId: string
  direction: 'inbound' | 'outbound'
  selected: boolean
  d: string
}

const NODE_SELECTOR = '[data-nodeid], [data-node-id], [nodeid], [data-id], .me-node'
const NODE_GLOW_CLASS = 'selected-node-glow'

function nodeCenter(rect: DOMRect, containerRect: DOMRect) {
  return {
    x: rect.left - containerRect.left + rect.width / 2,
    y: rect.top - containerRect.top + rect.height / 2,
  }
}

function buildCurvePath(start: { x: number; y: number }, end: { x: number; y: number }) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const distance = Math.hypot(dx, dy)
  const curve = Math.min(120, Math.max(24, distance * 0.25))
  const c1x = start.x + curve
  const c2x = end.x - curve
  return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${c1x.toFixed(1)} ${start.y.toFixed(1)} ${c2x.toFixed(1)} ${end.y.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`
}

export function MindMapCanvas({
  map,
  selectedId,
  focusMode,
  relations,
  allNodes,
  showRelationLinks,
  relationLinkIntensity,
  highlightedRelationId,
  showAllRelationChips = false,
  enableDoubleRightClickSelect = true,
  onSelect,
  onHoverRelation,
  onNodeTopicChange,
}: Props) {
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const instanceRef = useRef<any>(null)
  const rafRef = useRef<number | null>(null)
  const rightClickRef = useRef<{ id: string; ts: number } | null>(null)
  const [overlaySize, setOverlaySize] = useState({ width: 0, height: 0 })
  const [segments, setSegments] = useState<RelationSegment[]>([])

  const relationTags = useMemo(() => {
    const base = showAllRelationChips ? relations : relations.filter((r) => r.source === selectedId || r.target === selectedId)
    return base
      .map((relation) => {
        const otherId = relation.source === selectedId ? relation.target : relation.source
        const fallbackId = relation.source
        const targetIdForLabel = showAllRelationChips ? fallbackId : otherId
        const other = allNodes.find((n) => n.id === targetIdForLabel) ?? getNodeById(map.root, targetIdForLabel)
        return { relation, other, source: getNodeById(map.root, relation.source), target: getNodeById(map.root, relation.target) }
      })
      .filter((r) => !!r.other)
  }, [relations, selectedId, allNodes, map.root, showAllRelationChips])

  const computeSegments = useCallback(() => {
    if (!wrapperRef.current || !containerRef.current || !showRelationLinks) {
      setSegments([])
      return
    }

    const wrapperRect = wrapperRef.current.getBoundingClientRect()
    if (!wrapperRect.width || !wrapperRect.height) {
      setSegments([])
      return
    }

    setOverlaySize({ width: wrapperRect.width, height: wrapperRect.height })

    const elements = Array.from(containerRef.current.querySelectorAll(NODE_SELECTOR)) as HTMLElement[]
    const nodeCenterMap = new Map<string, { x: number; y: number }>()

    for (const element of elements) {
      const rawId =
        element.getAttribute('data-nodeid') ||
        element.getAttribute('data-node-id') ||
        element.getAttribute('nodeid') ||
        element.getAttribute('data-id') ||
        ''

      if (!rawId) continue
      const rect = element.getBoundingClientRect()
      if (!rect.width && !rect.height) continue
      const center = nodeCenter(rect, wrapperRect)
      nodeCenterMap.set(rawId, center)
      // mind-elixir v5 commonly prefixes ids with "me" in DOM attributes.
      if (rawId.startsWith('me')) {
        nodeCenterMap.set(rawId.slice(2), center)
      }
    }

    const visibleNodeIds = new Set(flattenVisibleIds(map.root))
    const nextSegments: RelationSegment[] = []

    for (const relation of relations) {
      if (!visibleNodeIds.has(relation.source) || !visibleNodeIds.has(relation.target)) continue
      const source = nodeCenterMap.get(relation.source)
      const target = nodeCenterMap.get(relation.target)
      if (!source || !target) continue

      nextSegments.push({
        relationId: relation.id,
        direction: relation.target === selectedId ? 'inbound' : 'outbound',
        selected: relation.id === highlightedRelationId,
        d: buildCurvePath(source, target),
      })
    }

    setSegments(nextSegments)
  }, [map.root, relations, selectedId, showRelationLinks, highlightedRelationId])

  const scheduleCompute = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(() => {
      computeSegments()
      rafRef.current = null
    })
  }, [computeSegments])

  useEffect(() => {
    if (!containerRef.current) return

    const payload = toMindElixirData(map)

    if (!instanceRef.current) {
      const instance = new (MindElixir as any)({
        el: containerRef.current,
        direction: (MindElixir as any).SIDE,
        draggable: true,
        contextMenu: false,
        toolBar: true,
        nodeMenu: true,
        keypress: true,
      })
      instance.init(payload)
      if (instance.bus?.addListener) {
        instance.bus.addListener('selectNode', (node: any) => {
          if (node?.id) onSelect(node.id)
        })
        instance.bus.addListener('operation', (op: any) => {
          if (!onNodeTopicChange) return
          if (op?.name !== 'finishEdit') return
          const id = op?.obj?.id
          const topic = op?.obj?.topic
          if (typeof id === 'string' && typeof topic === 'string' && topic.trim()) {
            onNodeTopicChange(id, topic)
          }
        })
      }
      instance.toCenter?.()
      instance.scaleFit?.()
      instanceRef.current = instance
    } else {
      instanceRef.current.refresh?.(payload)
      if (focusMode) {
        try {
          const target = instanceRef.current.getNodeById?.(selectedId)
          if (target && instanceRef.current.selectNode) instanceRef.current.selectNode(target)
        } catch {
          // Keep map usable even if focus helpers differ across mind-elixir builds.
        }
        instanceRef.current.toCenter?.()
      }
    }

    scheduleCompute()
  }, [map, selectedId, focusMode, onSelect, onNodeTopicChange, scheduleCompute])

  useEffect(() => {
    scheduleCompute()
  }, [scheduleCompute, showRelationLinks, selectedId, relationLinkIntensity, highlightedRelationId])

  const applySelectedNodeGlow = useCallback(() => {
    const container = containerRef.current
    if (!container) return

    container.querySelectorAll(`.${NODE_GLOW_CLASS}`).forEach((el) => el.classList.remove(NODE_GLOW_CLASS))

    const candidates = [
      `[data-nodeid="${selectedId}"]`,
      `[data-nodeid="me${selectedId}"]`,
      `[data-node-id="${selectedId}"]`,
      `[data-node-id="me${selectedId}"]`,
      `[nodeid="${selectedId}"]`,
      `[nodeid="me${selectedId}"]`,
      `[data-id="${selectedId}"]`,
      `[data-id="me${selectedId}"]`,
    ]

    for (const sel of candidates) {
      const el = container.querySelector(sel)
      if (el) {
        el.classList.add(NODE_GLOW_CLASS)
        break
      }
    }
  }, [selectedId])

  useEffect(() => {
    applySelectedNodeGlow()
  }, [applySelectedNodeGlow, map])

  useEffect(() => {
    if (!wrapperRef.current || !containerRef.current) return

    const resizeObserver = new ResizeObserver(() => {
      scheduleCompute()
      applySelectedNodeGlow()
    })
    resizeObserver.observe(wrapperRef.current)
    resizeObserver.observe(containerRef.current)

    const mutationObserver = new MutationObserver((records) => {
      // Ignore self-inflicted glow class churn, react to real map movement/layout changes.
      const meaningful = records.some((record) => {
        if (record.type === 'childList') return true
        if (record.type === 'attributes') {
          const target = record.target as HTMLElement
          if (target.classList?.contains(NODE_GLOW_CLASS) && record.attributeName === 'class') return false
          return record.attributeName === 'style' || record.attributeName === 'transform' || record.attributeName === 'class'
        }
        return false
      })
      if (!meaningful) return
      scheduleCompute()
      applySelectedNodeGlow()
    })
    mutationObserver.observe(containerRef.current, { subtree: true, childList: true, attributes: true })

    const onResize = () => {
      scheduleCompute()
      applySelectedNodeGlow()
    }
    const onWheel = () => scheduleCompute()
    const onPointerMove = (ev: PointerEvent) => {
      if (ev.buttons) scheduleCompute()
    }
    const onContextMenu = (ev: MouseEvent) => {
      if (!enableDoubleRightClickSelect) return
      const target = ev.target as HTMLElement | null
      if (!target) return
      const nodeEl = target.closest('[data-nodeid], [data-node-id], [nodeid], [data-id]') as HTMLElement | null
      if (!nodeEl) return

      const rawId =
        nodeEl.getAttribute('data-nodeid') ||
        nodeEl.getAttribute('data-node-id') ||
        nodeEl.getAttribute('nodeid') ||
        nodeEl.getAttribute('data-id') ||
        ''
      if (!rawId) return
      const id = rawId.startsWith('me') ? rawId.slice(2) : rawId

      const now = Date.now()
      const prev = rightClickRef.current
      rightClickRef.current = { id, ts: now }
      if (prev && prev.id === id && now - prev.ts <= 500) {
        ev.preventDefault()
        onSelect(id)
      }
    }

    window.addEventListener('resize', onResize)
    containerRef.current.addEventListener('wheel', onWheel, { passive: true })
    containerRef.current.addEventListener('pointermove', onPointerMove, { passive: true })
    containerRef.current.addEventListener('contextmenu', onContextMenu)

    return () => {
      resizeObserver.disconnect()
      mutationObserver.disconnect()
      window.removeEventListener('resize', onResize)
      containerRef.current?.removeEventListener('wheel', onWheel)
      containerRef.current?.removeEventListener('pointermove', onPointerMove)
      containerRef.current?.removeEventListener('contextmenu', onContextMenu)
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [scheduleCompute, applySelectedNodeGlow, enableDoubleRightClickSelect, onSelect])

  const intensityClass = relationLinkIntensity === 'medium' ? 'is-medium' : 'is-light'

  return (
    <>
      <div className="mindmap-stage" ref={wrapperRef}>
        <div data-testid="mindmap-canvas" ref={containerRef} className="mindmap-canvas" />
        {showRelationLinks ? (
          <svg
            data-testid="relation-overlay"
            className={`relation-overlay ${intensityClass}`}
            width={overlaySize.width}
            height={overlaySize.height}
            viewBox={`0 0 ${Math.max(1, overlaySize.width)} ${Math.max(1, overlaySize.height)}`}
            aria-hidden="true"
          >
            {segments.map((segment) => (
              <path
                key={segment.relationId}
                data-relation-id={segment.relationId}
                data-direction={segment.direction}
                className={`relation-link ${segment.direction} ${segment.selected ? 'is-active' : ''}`}
                d={segment.d}
                onMouseEnter={() => onHoverRelation(segment.relationId)}
                onMouseLeave={() => onHoverRelation(null)}
              />
            ))}
          </svg>
        ) : null}
      </div>

      <div className="relation-tags" data-testid="relation-tags">
        {relationTags.length === 0
          ? <span className="muted">No direct relations for selected node.</span>
          : relationTags.map(({ relation, other, source, target }) => (
            <button
              key={relation.id}
              className="tag relation-tag"
              data-testid={`relation-tag-${relation.id}`}
              onMouseEnter={() => onHoverRelation(relation.id)}
              onMouseLeave={() => onHoverRelation(null)}
              onFocus={() => onHoverRelation(relation.id)}
              onBlur={() => onHoverRelation(null)}
              onClick={() => other?.id && onSelect(other.id)}
            >
              {showAllRelationChips ? `${source?.topic ?? relation.source} ↔ ${target?.topic ?? relation.target}` : `↔ ${other?.topic}`}
              {relation.type ? ` (${relation.type})` : ''}
            </button>
          ))}
      </div>
    </>
  )
}

function flattenVisibleIds(node: MindNode): string[] {
  return [node.id, ...((node.children ?? []).flatMap(flattenVisibleIds))]
}
