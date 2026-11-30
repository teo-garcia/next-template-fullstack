import { readFileSync, statSync } from 'node:fs'
import { type IncomingMessage, Server, type ServerResponse } from 'node:http'
import { join, resolve, sep } from 'node:path'

import { getRouteRegex } from 'next/dist/shared/lib/router/utils/route-regex'

import { metrics } from '../app/lib/telemetry/metrics'
import {
  type CompiledRoute,
  compileRoutes,
  type ManifestRoute,
  requestId,
  requestPath,
  routePattern,
} from '../app/lib/telemetry/routes'
import nextConfig from '../next.config'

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
let cachedRoutes: CompiledRoute[] | undefined

export function getRoutes(distDir: string): CompiledRoute[] {
  if (cachedRoutes) return cachedRoutes
  try {
    const manifest = JSON.parse(
      readFileSync(join(distDir, 'routes-manifest.json'), 'utf8')
    ) as {
      staticRoutes: ManifestRoute[]
      dynamicRoutes: ManifestRoute[]
    }
    if (manifest.staticRoutes && manifest.dynamicRoutes) {
      cachedRoutes = compileRoutes([
        ...manifest.staticRoutes,
        ...manifest.dynamicRoutes,
      ])
    } else {
      const types = readFileSync(join(distDir, 'types/routes.d.ts'), 'utf8')
      const pages = [
        ...types.matchAll(
          /^type (?:AppRoutes|AppRouteHandlerRoutes|PageRoutes) = (.+)$/gm
        ),
      ].flatMap((match) =>
        [...match[1].matchAll(/"([^"]+)"/g)].map((route) => route[1])
      )
      if (pages.length === 0) return []
      cachedRoutes = pages
        .filter((page) => !page.startsWith('/_'))
        .map((page) => ({ page, regex: getRouteRegex(page).re }))
    }
    return cachedRoutes
  } catch {
    return []
  }
}

export function isPublicAsset(pathname: string): boolean {
  try {
    const root = resolve(process.cwd(), 'public')
    const file = resolve(root, `.${pathname}`)
    return (
      file.startsWith(root + sep) &&
      (statSync(file, { throwIfNoEntry: false })?.isFile() ?? false)
    )
  } catch {
    return false
  }
}

export function installTelemetry() {
  const distDir = join(
    /*turbopackIgnore: true*/ process.cwd(),
    nextConfig.distDir ?? '.next',
    ...(process.env.NODE_ENV === 'development' ? ['dev'] : [])
  )
  const originalEmit = Server.prototype.emit
  Server.prototype.emit = function (
    this: Server,
    event: string | symbol,
    ...args: unknown[]
  ): boolean {
    if (event === 'request') {
      try {
        const req = args[0] as IncomingMessage
        const res = args[1] as ServerResponse
        const header = req.headers['x-request-id']
        const id = requestId(typeof header === 'string' ? header : undefined)
        res.setHeader('x-request-id', id)
        const start = process.hrtime.bigint()
        let done = false
        const complete = (aborted: boolean) => {
          if (done) return
          done = true
          try {
            const pathname = requestPath(req.url ?? '')
            const statusCode = aborted ? 499 : res.statusCode
            const route = routePattern(
              pathname,
              getRoutes(distDir),
              statusCode,
              () => isPublicAsset(pathname)
            )
            const method = methods.has(req.method ?? '') ? req.method! : 'OTHER'
            const status = String(statusCode)
            const duration = Number(process.hrtime.bigint() - start) / 1e9
            if (!/^\/api\/metrics\/?$/.test(pathname)) {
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
                  status: statusCode,
                  duration_ms: duration * 1000,
                  request_id: id,
                })
              )
            }
          } catch (error) {
            console.error('Request telemetry failed', error)
          }
        }
        res.once('finish', () => complete(false))
        res.once('close', () => {
          if (!res.writableFinished) complete(true)
        })
      } catch (error) {
        console.error('Request telemetry setup failed', error)
      }
    }
    return Reflect.apply(originalEmit, this, [event, ...args])
  } as typeof Server.prototype.emit
}
