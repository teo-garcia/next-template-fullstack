import loglevel from 'loglevel'

const logger = loglevel.getLogger('app')
logger.setLevel('info', false)

export type Failure =
  | 'otel_setup_failed'
  | 'request_telemetry_setup_failed'
  | 'request_telemetry_failed'
  | 'route_render_failed'
  | 'app_render_failed'
  | 'msw_browser_start_failed'
  | 'msw_node_start_failed'
  | 'msw_node_cleanup_failed'
  | 'msw_node_stop_failed'

export function logFailure(msg: Failure, id?: string) {
  try {
    logger.error(
      process.env.NODE_ENV === 'production'
        ? JSON.stringify({
            timestamp: new Date().toISOString(),
            level: 'error',
            msg,
            request_id: id,
          })
        : id
          ? `${msg} id=${id}`
          : msg
    )
  } catch {
    // A broken logger must never interrupt recovery.
  }
}

export function logRequest({
  method,
  route,
  status,
  durationMs,
  id,
}: {
  method: string
  route: string
  status: number
  durationMs: number
  id: string
}) {
  const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info'
  logger[level](
    process.env.NODE_ENV === 'production'
      ? JSON.stringify({
          timestamp: new Date().toISOString(),
          level,
          msg: 'request',
          method,
          route,
          status,
          duration_ms: durationMs,
          request_id: id,
        })
      : `${level} request ${method} ${route} ${status} ${durationMs}ms id=${id}`
  )
}
