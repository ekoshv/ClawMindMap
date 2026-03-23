import '@testing-library/jest-dom/vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../frontend/src/App'

vi.mock('mind-elixir', () => {
  return {
    default: class FakeMindElixir {
      static SIDE = 0
      bus = { addListener: vi.fn() }
      constructor(_: unknown) {}
      init(_: unknown) {}
      refresh(_: unknown) {}
      toCenter() {}
      scaleFit() {}
      selectNode(_: unknown) {}
    },
  }
})

const payload = {
  id: 'root',
  topic: 'EkoBrain',
  relations: [],
  root: {
    id: 'root',
    topic: 'EkoBrain',
    children: [
      { id: 'vision', topic: 'Vision', children: [{ id: 'v1', topic: 'Goals' }] },
      { id: 'product', topic: 'Product', children: [{ id: 'p1', topic: 'Roadmap' }] },
      { id: 'team', topic: 'Team', children: [{ id: 't1', topic: 'Roles' }] },
      { id: 'operations', topic: 'Operations', children: [{ id: 'o1', topic: 'Automation' }] },
    ],
  },
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.includes('/ai/summarize-branch')) {
      return new Response(JSON.stringify({ summary: 'branch summary ok' }), { status: 200 })
    }
    if (url.includes('/notes/')) {
      if (init?.method === 'POST') return new Response('{}', { status: 200 })
      return new Response(JSON.stringify({ content: '' }), { status: 200 })
    }
    if (init?.method === 'PUT') return new Response('{}', { status: 200 })
    return new Response(JSON.stringify({ payload, fallback: false }), { status: 200 })
  }))
})

describe('e2e smoke', () => {
  it('shows starter graph and phase3 flow (timeline + backlink jump)', async () => {
    render(<App />)

    await waitFor(() => expect(screen.getByText('EkoBrain Collab')).toBeInTheDocument())
    expect(screen.getByTestId('mindmap-canvas')).toBeInTheDocument()
    expect(screen.getByTestId('breadcrumbs')).toHaveTextContent('Path: EkoBrain')

    await userEvent.click(screen.getByTestId('focus-toggle'))
    expect(screen.getByTestId('status')).toHaveTextContent('Focus mode enabled')

    const targetSelect = screen.getByTestId('relation-target')
    await userEvent.selectOptions(targetSelect, 'vision')
    await userEvent.type(screen.getByTestId('relation-type'), 'supports')
    await userEvent.click(screen.getByTestId('add-relation'))

    expect(screen.getByTestId('status')).toHaveTextContent('Relation added')
    expect(screen.getByTestId('relation-counts')).toHaveTextContent('Related thoughts: 1')

    const backlinksPanel = screen.getByTestId('backlinks-panel')
    await userEvent.click(within(backlinksPanel).getByRole('button', { name: 'Vision' }))
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('Selected: Vision'))

    expect(screen.getByTestId('note-summary')).toBeInTheDocument()
    expect(screen.getByTestId('note-tasks')).toBeInTheDocument()
    expect(screen.getByTestId('note-references')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Save Map' }))
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('Map saved'))
    expect(screen.getByTestId('timeline-panel')).toHaveTextContent('map · save')
  })
})
