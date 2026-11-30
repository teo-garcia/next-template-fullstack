import { readFileSync } from 'node:fs'
import { type IncomingMessage, Server, type ServerResponse } from 'node:http'
import { join } from 'node:path'

import { metrics } from '../app/lib/telemetry/metrics'
import {
  type ManifestRoute,
  requestId,
  routePattern,
} from '../app/lib/telemetry/routes'

const methods = new Set([
  'GET',
  'HEAD',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'OPTIONS',
  'CONNECT',
  'TRACE',
])

function getRoutes(): ManifestRoute[] {
  try {
    const manifest = JSON.parse(
      readFileSync(join(process.cwd(), '.next/routes-manifest.json'), 'utf8')
    ) as {
      staticRoutes: ManifestRoute[]
      dynamicRoutes: ManifestRoute[]
    }
    return [...manifest.staticRoutes, ...manifest.dynamicRoutes]
  } catch {
    return []
  }
}

export function installTelemetry() {
  const originalEmit = Server.prototype.emit
  Server.prototype.emit = function (
    this: Server,
    event: string | symbol,
    ...args: unknown[]
  ): boolean {
    if (event === 'request') {
      const req = args[0] as IncomingMessage
      const res = args[1] as ServerResponse
      const header = req.headers['x-request-id']
      const id = requestId(typeof header === 'string' ? header : undefined)
      res.setHeader('x-request-id', id)
      const start = process.hrtime.bigint()
      res.once('finish', () => {
        const pathname = (req.url ?? '').split('?')[0]
        const route = routePattern(pathname, getRoutes())
        const method = methods.has(req.method ?? '') ? req.method! : 'OTHER'
        const status = String(res.statusCode)
        const duration = Number(process.hrtime.bigint() - start) / 1e9
        if (route !== '/api/metrics') {
          const labels = { method, route, status }
          metrics.requests.inc(labels)
          metrics.duration.observe(labels, duration)
        }
        if (process.env.NODE_ENV === 'production') {
          console.log(
            JSON.stringify({
              timestamp: new Date().toISOString(),
              level: 'info',
              msg: 'request',
              method,
              route,
              status: res.statusCode,
              duration_ms: duration * 1000,
              request_id: id,
            })
          )
        }
      })
    }
    return Reflect.apply(originalEmit, this, [event, ...args])
  } as typeof Server.prototype.emit
}
