import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../src/App'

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
  relations: [
    { id: 'r1', source: 'vision', target: 'product', type: 'supports' },
    { id: 'r2', source: 'team', target: 'vision', type: 'depends-on' },
  ],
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
    if (url.includes('/notes/')) {
      if (init?.method === 'POST') return new Response('{}', { status: 200 })
      return new Response(JSON.stringify({ content: '' }), { status: 200 })
    }
    if (url.includes('/ai/summarize-branch')) return new Response(JSON.stringify({ summary: 'ok' }), { status: 200 })
    if (init?.method === 'PUT') return new Response('{}', { status: 200 })
    return new Response(JSON.stringify({ payload, fallback: false }), { status: 200 })
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('phase4 relation links overlay', () => {
  it('supports show/hide toggle and intensity preset', async () => {
    render(<App />)
    await waitFor(() => expect(screen.getByText('EkoBrain Collab')).toBeInTheDocument())

    const overlay = screen.getByTestId('relation-overlay')
    expect(overlay).toBeInTheDocument()
    expect(overlay).toHaveClass('is-light')

    await userEvent.selectOptions(screen.getByTestId('relation-intensity'), 'medium')
    expect(screen.getByTestId('relation-overlay')).toHaveClass('is-medium')

    await userEvent.click(screen.getByTestId('toggle-relation-links'))
    expect(screen.queryByTestId('relation-overlay')).not.toBeInTheDocument()

    await userEvent.click(screen.getByTestId('toggle-relation-links'))
    expect(screen.getByTestId('relation-overlay')).toBeInTheDocument()
  })

  it('highlights relation context from backlinks hover', async () => {
    render(<App />)
    await waitFor(() => expect(screen.getByText('EkoBrain Collab')).toBeInTheDocument())

    await userEvent.selectOptions(screen.getByTestId('selected-node'), 'vision')

    const inbound = screen.getByTestId('backlinks-inbound')
    const teamLink = within(inbound).getByRole('button', { name: 'Team' })
    await userEvent.hover(teamLink)

    expect(teamLink).toHaveClass('is-hovered')

    await userEvent.unhover(teamLink)
    expect(teamLink).not.toHaveClass('is-hovered')
  })
})
