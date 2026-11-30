import { GET } from '@/api/metrics/route'

import { requestId, routePattern } from './routes'

vi.mock('@/lib/telemetry/metrics', () => ({ metrics: {} }))

describe('server telemetry', () => {
  it('labels dynamic paths with their route pattern', () => {
    expect(
      routePattern('/tasks/123', [
        { page: '/tasks/[id]', regex: '^/tasks/([^/]+?)(?:/)?$' },
      ])
    ).toBe('/tasks/:id')
    expect(routePattern('/unknown', [])).toBe('unmatched')
  })

  it('labels served assets with bounded patterns and missing assets as unmatched', () => {
    expect(routePattern('/_next/static/chunks/example.js', [], 200)).toBe(
      '/_next/static/*'
    )
    expect(routePattern('/_next/static/chunks/missing.js', [], 404)).toBe(
      'unmatched'
    )
    expect(routePattern('/mockServiceWorker.js', [], 200, true)).toBe(
      '/public/*'
    )
    expect(routePattern('/missing.js', [], 404, true)).toBe('unmatched')
  })

  it('disables the metrics endpoint', async () => {
    vi.stubGlobal('process', { env: { METRICS_ENABLED: 'false' } })
    expect((await GET()).status).toBe(404)
    vi.unstubAllGlobals()
  })

  it('echoes valid request ids and generates ids for invalid values', () => {
    expect(requestId('probe-1')).toBe('probe-1')
    expect(requestId('invalid id')).toMatch(/^[0-9a-f-]{36}$/)
    expect(requestId(undefined)).toMatch(/^[0-9a-f-]{36}$/)
  })
})
