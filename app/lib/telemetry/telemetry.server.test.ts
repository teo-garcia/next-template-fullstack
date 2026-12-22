import { EventEmitter } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { Server } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import loglevel from 'loglevel'

import { GET } from '@/api/metrics/route'

import {
  getRoutes,
  installTelemetry,
  isPublicAsset,
} from '../../../lib/server-telemetry'
import { metrics } from './metrics'
import { compileRoutes, requestId, requestPath, routePattern } from './routes'

const originalEmit = Server.prototype.emit

function captureLog(level: 'info' | 'warn' | 'error') {
  const output = vi.spyOn(console, level).mockImplementation(() => {})
  // loglevel binds its output methods when configured.
  loglevel.getLogger('app').rebuild()
  return output
}

afterEach(() => {
  Server.prototype.emit = originalEmit
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  loglevel.getLogger('app').rebuild()
})

describe('server telemetry', () => {
  it('logs one local completion without query strings or unknown paths', () => {
    vi.spyOn(process, 'cwd').mockReturnValue('/nonexistent-telemetry-manifest')
    vi.stubEnv('NODE_ENV', 'development')
    const log = captureLog('warn')
    installTelemetry()
    const server = new Server()
    const res = Object.assign(new EventEmitter(), {
      setHeader: vi.fn(),
      statusCode: 404,
      writableFinished: true,
    })
    server.emit(
      'request',
      {
        url: '/private-marker?q=private-marker',
        method: 'GET',
        headers: { 'x-request-id': 'probe-1' },
      } as never,
      res as never
    )
    res.emit('finish')
    res.emit('close')
    server.emit(
      'request',
      { url: '/_next/static/missing.js', method: 'GET', headers: {} } as never,
      res as never
    )
    res.emit('finish')
    expect(log).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(
        /^warn request GET unmatched 404 [0-9.]+ms id=probe-1$/
      )
    )
  })

  it.each([undefined, 'unsafe id'])(
    'shares a replacement ID with the proxy for %s',
    (incoming) => {
      vi.spyOn(process, 'cwd').mockReturnValue(
        '/nonexistent-telemetry-manifest'
      )
      vi.stubEnv('NODE_ENV', 'production')
      const log = captureLog('warn')
      installTelemetry()
      const server = new Server()
      const headers = { 'x-request-id': incoming }
      const response = Object.assign(new EventEmitter(), {
        setHeader: vi.fn(),
        statusCode: 422,
        writableFinished: true,
      })
      let forwarded: string | undefined
      server.once('request', (req) => {
        forwarded = req.headers['x-request-id'] as string
      })
      server.emit(
        'request',
        {
          url: '/api/v1/tasks?marker=private-value',
          method: 'POST',
          headers,
        } as never,
        response as never
      )
      response.emit('finish')
      expect(forwarded).toMatch(/^[a-f0-9-]{36}$/)
      expect(response.setHeader).toHaveBeenCalledWith('x-request-id', forwarded)
      expect(log).toHaveBeenCalledTimes(1)
      expect(JSON.parse(log.mock.calls[0][0])).toMatchObject({
        level: 'warn',
        request_id: forwarded,
        status: 422,
      })
      expect(log.mock.calls[0][0]).not.toContain('private-value')
    }
  )

  it('isolates failed logging for both a 500 and its fallback', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.spyOn(process, 'cwd').mockReturnValue('/nonexistent-telemetry-manifest')
    const error = captureLog('error').mockImplementation(() => {
      throw new Error('private-log-marker')
    })
    installTelemetry()
    const server = new Server()
    const response = Object.assign(new EventEmitter(), {
      setHeader: vi.fn(),
      statusCode: 500,
      writableFinished: true,
    })
    server.emit(
      'request',
      {
        url: '/?token=private-query-marker',
        method: 'GET',
        headers: {},
      } as never,
      response as never
    )
    expect(() => response.emit('finish')).not.toThrow()
    response.emit('close')
    expect(error).toHaveBeenCalledTimes(2)
    expect(JSON.parse(error.mock.calls[0][0])).toMatchObject({
      level: 'error',
      msg: 'request',
      status: 500,
    })
    expect(JSON.parse(error.mock.calls[1][0])).toMatchObject({
      msg: 'request_telemetry_failed',
      request_id: JSON.parse(error.mock.calls[0][0]).request_id,
    })
    expect(JSON.stringify(error.mock.calls)).not.toContain('private-')
  })

  it('retains the validated ID when request setup fails', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const error = captureLog('error')
    installTelemetry()
    const server = new Server()
    const handler = vi.fn()
    server.once('request', handler)
    const setHeader = vi.fn(() => {
      throw new Error('private-header-marker')
    })
    const headers = { 'x-request-id': 'private invalid id' }
    server.emit('request', { headers } as never, { setHeader } as never)
    expect(handler).toHaveBeenCalledOnce()
    expect(headers['x-request-id']).toMatch(/^[a-f0-9-]{36}$/)
    expect(setHeader).toHaveBeenCalledWith(
      'x-request-id',
      headers['x-request-id']
    )
    expect(error).toHaveBeenCalledOnce()
    expect(JSON.parse(error.mock.calls[0][0])).toEqual({
      timestamp: expect.any(String),
      level: 'error',
      msg: 'request_telemetry_setup_failed',
      request_id: headers['x-request-id'],
    })
  })

  it('labels dynamic paths and normalizes request targets', () => {
    const routes = compileRoutes([
      { page: '/tasks/[id]', regex: '^/tasks/([^/]+?)(?:/)?$' },
      { page: '/api/health', regex: '^/api/health(?:/)?$' },
      { page: '/_not-found', regex: '^/_not-found$' },
    ])
    const publicAsset = vi.fn(() => false)
    expect(routePattern('/tasks/123', routes, 200, publicAsset)).toBe(
      '/tasks/:id'
    )
    expect(publicAsset).not.toHaveBeenCalled()
    expect(
      routePattern(requestPath('http://example.test/api/%68ealth?q=1'), routes)
    ).toBe('/api/health')
    expect(requestPath('/bad%zz')).toBe('')
    expect(routePattern('/_not-found', routes, 404)).toBe('unmatched')
    expect(routePattern('/unknown/', routes, 308)).toBe('redirect')
    expect(routePattern('/unknown', routes, 404)).toBe('unmatched')
  })

  it('labels assets and does not treat missing assets as served', () => {
    expect(routePattern('/_next/static/chunks/example.js', [], 200)).toBe(
      '/_next/static/*'
    )
    expect(routePattern('/_next/static/chunks/missing.js', [], 404)).toBe(
      'unmatched'
    )
    expect(routePattern('/_next/static/missing/', [], 308)).toBe('redirect')
    expect(routePattern('/mockServiceWorker.js', [], 200, () => true)).toBe(
      '/public/*'
    )
    expect(routePattern('/missing.js', [], 404, () => true)).toBe('unmatched')
    expect(isPublicAsset('/../package.json')).toBe(false)
    expect(isPublicAsset('/mockServiceWorker.js')).toBe(true)
  })

  it('handles a missing manifest', () => {
    expect(getRoutes('/nonexistent-telemetry-manifest')).toEqual([])
  })

  it('enables and disables the metrics endpoint', async () => {
    vi.stubEnv('METRICS_ENABLED', 'false')
    expect((await GET()).status).toBe(404)
    vi.stubEnv('METRICS_ENABLED', 'true')
    const response = await GET()
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain(
      'text/plain; version=0.0.4'
    )
    expect(await response.text()).toContain('http_requests_total')
  })

  it('echoes valid request ids and generates ids for invalid values', () => {
    expect(requestId('probe-1')).toBe('probe-1')
    expect(requestId('invalid id')).toMatch(/^[0-9a-f-]{36}$/)
    expect(requestId(undefined)).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('records a finished request once, emits structured logs, and excludes scrapes', () => {
    vi.stubEnv('NODE_ENV', 'production')
    // Give installTelemetry its own build output so the test does not depend
    // on a local .next directory left behind by an earlier build.
    const root = mkdtempSync(join(tmpdir(), 'telemetry-'))
    onTestFinished(() => rmSync(root, { recursive: true, force: true }))
    mkdirSync(join(root, '.next'))
    writeFileSync(
      join(root, '.next', 'routes-manifest.json'),
      JSON.stringify({
        staticRoutes: [{ page: '/api/health', regex: '^/api/health(?:/)?$' }],
        dynamicRoutes: [],
      })
    )
    vi.spyOn(process, 'cwd').mockReturnValue(root)
    const counter = vi.spyOn(metrics.requests, 'inc')
    const histogram = vi.spyOn(metrics.duration, 'observe')
    const log = captureLog('info')
    installTelemetry()
    const server = new Server()
    const response = Object.assign(new EventEmitter(), {
      setHeader: vi.fn(),
      statusCode: 200,
      writableFinished: true,
    })
    server.emit(
      'request',
      {
        url: '/api/health',
        method: 'GET',
        headers: { 'x-request-id': 'probe-1' },
      } as never,
      response as never
    )
    response.emit('finish')
    response.emit('close')
    expect(response.setHeader).toHaveBeenCalledWith('x-request-id', 'probe-1')
    expect(counter).toHaveBeenCalledTimes(1)
    expect(histogram).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledOnce()
    expect(JSON.parse(String(log.mock.calls[0][0]))).toEqual({
      level: 'info',
      msg: 'request',
      method: 'GET',
      route: '/api/health',
      status: 200,
      request_id: 'probe-1',
      duration_ms: expect.any(Number),
      timestamp: expect.any(String),
    })
    const scrape = Object.assign(new EventEmitter(), {
      setHeader: vi.fn(),
      statusCode: 200,
      writableFinished: true,
    })
    server.emit(
      'request',
      { url: '/api/metrics/?x=1', method: 'GET', headers: {} } as never,
      scrape as never
    )
    scrape.emit('finish')
    expect(counter).toHaveBeenCalledTimes(1)
    expect(histogram).toHaveBeenCalledTimes(1)
  })

  it('records an aborted response once and isolates telemetry errors', () => {
    const counter = vi.spyOn(metrics.requests, 'inc')
    vi.stubEnv('NODE_ENV', 'production')
    const warn = captureLog('warn')
    const error = captureLog('error')
    const info = captureLog('info')
    installTelemetry()
    const server = new Server()
    const response = Object.assign(new EventEmitter(), {
      setHeader: vi.fn(),
      statusCode: 200,
      writableFinished: false,
    })
    server.emit(
      'request',
      { url: '/lost', method: 'GET', headers: {} } as never,
      response as never
    )
    response.emit('close')
    response.emit('finish')
    expect(counter).toHaveBeenCalledTimes(1)
    expect(counter).toHaveBeenCalledWith(
      expect.objectContaining({ status: '499' })
    )
    expect(warn).toHaveBeenCalledOnce()
    expect(JSON.parse(warn.mock.calls[0][0])).toMatchObject({
      level: 'warn',
      msg: 'request',
      status: 499,
    })
    counter.mockImplementation(() => {
      throw new Error('private-metric-marker')
    })
    const failed = Object.assign(new EventEmitter(), {
      setHeader: vi.fn(),
      statusCode: 200,
      writableFinished: true,
    })
    server.emit(
      'request',
      { url: '/lost', method: 'GET', headers: {} } as never,
      failed as never
    )
    expect(() => failed.emit('finish')).not.toThrow()
    const responseId = failed.setHeader.mock.calls[0][1]
    expect(responseId).toMatch(/^[a-f0-9-]{36}$/)
    expect(info).toHaveBeenCalledOnce()
    expect(JSON.parse(info.mock.calls[0][0])).toMatchObject({
      msg: 'request',
      status: 200,
      request_id: responseId,
    })
    expect(error).toHaveBeenCalledOnce()
    expect(String(error.mock.calls[0])).not.toContain('private-metric-marker')
    expect(JSON.parse(error.mock.calls[0][0])).toEqual({
      timestamp: expect.any(String),
      level: 'error',
      msg: 'request_telemetry_failed',
      request_id: responseId,
    })
  })
})
