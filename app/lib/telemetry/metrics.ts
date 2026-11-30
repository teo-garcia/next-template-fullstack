import {
  collectDefaultMetrics,
  Counter,
  Histogram,
  Registry,
} from 'prom-client'

function createMetrics() {
  const registry = new Registry()
  collectDefaultMetrics({ register: registry })
  const labels = ['method', 'route', 'status'] as const
  return {
    registry,
    requests: new Counter({
      name: 'http_requests_total',
      help: 'Total HTTP requests',
      labelNames: labels,
      registers: [registry],
    }),
    duration: new Histogram({
      name: 'http_request_duration_seconds',
      help: 'HTTP request duration in seconds',
      labelNames: labels,
      registers: [registry],
    }),
  }
}

const globalMetrics = globalThis as typeof globalThis & {
  telemetryMetrics?: ReturnType<typeof createMetrics>
}
export const metrics = (globalMetrics.telemetryMetrics ??= createMetrics())
