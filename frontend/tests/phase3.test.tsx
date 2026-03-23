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

describe('phase3 timeline/backlinks/shortcuts', () => {
  it('shows inbound and outbound backlinks and supports click jump', async () => {
    render(<App />)
    await waitFor(() => expect(screen.getByText('EkoBrain Collab')).toBeInTheDocument())

    await userEvent.selectOptions(screen.getByTestId('selected-node'), 'vision')

    const inbound = screen.getByTestId('backlinks-inbound')
    const outbound = screen.getByTestId('backlinks-outbound')
    expect(inbound).toHaveTextContent('Team')
    expect(outbound).toHaveTextContent('Product')

    await userEvent.click(within(inbound).getByRole('button', { name: 'Team' }))
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('Selected: Team'))
  })

  it('records timeline events and can create/restore latest snapshot', async () => {
    render(<App />)
    await waitFor(() => expect(screen.getByText('EkoBrain Collab')).toBeInTheDocument())

    await userEvent.click(screen.getByTestId('create-snapshot'))
    expect(screen.getByTestId('status')).toHaveTextContent('Restore point created')

    await userEvent.click(screen.getByRole('button', { name: 'Add Child' }))
    expect(screen.getByTestId('status')).toHaveTextContent('Child node added')

    await userEvent.click(screen.getByTestId('restore-latest'))
    expect(screen.getByTestId('status')).toHaveTextContent('Latest restore point restored')

    expect(screen.getByTestId('timeline-panel')).toHaveTextContent('snapshot · create')
    expect(screen.getByTestId('timeline-panel')).toHaveTextContent('snapshot · restore')
  })

  it('supports keyboard-first shortcuts for child create and related jump', async () => {
    render(<App />)
    await waitFor(() => expect(screen.getByText('EkoBrain Collab')).toBeInTheDocument())

    await userEvent.keyboard('c')
    expect(screen.getByTestId('status')).toHaveTextContent('Child node added')

    await userEvent.selectOptions(screen.getByTestId('selected-node'), 'vision')
    await userEvent.click(screen.getByText('EkoBrain Collab'))
    await userEvent.keyboard('j')
    await waitFor(() => expect((screen.getByTestId('selected-node') as HTMLSelectElement).value).not.toBe('vision'))

    await userEvent.keyboard('f')
    expect(screen.getByTestId('status')).toHaveTextContent('Focus mode enabled')
  })
})
