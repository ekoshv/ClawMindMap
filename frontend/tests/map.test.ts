import { describe, expect, it } from 'vitest'
import { addChild, addRelation, buildVisibleMap, deleteNode, removeRelation, sanitizeMap, starterMap } from '../src/lib/map'

describe('map helpers', () => {
  it('falls back to starter map for malformed payload', () => {
    const result = sanitizeMap({ root: { id: '', topic: '' } })
    expect(result.fallback).toBe(true)
    expect(result.map.root.topic).toBe('EkoBrain')
  })

  it('adds and deletes child from selected node', () => {
    const map = starterMap()
    const added = addChild(map, 'vision', 'Test Child')
    const vision = added.root.children?.find((c) => c.id === 'vision')
    expect(vision?.children?.some((c) => c.topic === 'Test Child')).toBe(true)

    const childId = vision?.children?.find((c) => c.topic === 'Test Child')?.id || ''
    const removed = deleteNode(added, childId)
    const visionAfter = removed.root.children?.find((c) => c.id === 'vision')
    expect(visionAfter?.children?.some((c) => c.id === childId)).toBe(false)
  })

  it('builds a focus map around the selected branch without blanking root', () => {
    const map = starterMap()
    const visible = buildVisibleMap(map, 'vision-goals', true, new Set())

    expect(visible.root.id).toBe('root')
    const vision = visible.root.children?.find((c) => c.id === 'vision')
    expect(vision?.children?.some((c) => c.id === 'vision-goals')).toBe(true)
  })

  it('collapses selected branch in visible map mode', () => {
    const map = starterMap()
    const collapsed = buildVisibleMap(map, 'root', false, new Set(['vision']))
    const vision = collapsed.root.children?.find((c) => c.id === 'vision')
    expect(vision?.children).toBeUndefined()
  })

  it('adds and removes relations and sanitizes legacy payloads without relations', () => {
    const legacyPayload = { id: 'root', topic: 'EkoBrain', root: starterMap().root }
    const clean = sanitizeMap(legacyPayload)
    expect(clean.fallback).toBe(false)
    expect(clean.map.relations).toEqual([])
    expect(clean.map.meta?.history).toEqual([])
    expect(clean.map.meta?.snapshots).toEqual([])

    const withRel = addRelation(clean.map, 'vision', 'product', 'supports')
    expect(withRel.relations?.length).toBe(1)

    const relId = withRel.relations?.[0]?.id || ''
    const removed = removeRelation(withRel, relId)
    expect(removed.relations?.length).toBe(0)
  })
})
