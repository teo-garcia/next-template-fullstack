import { metrics } from '@/lib/telemetry/metrics'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET() {
  if (process.env.METRICS_ENABLED === 'false')
    return new Response(null, { status: 404 })
  return new Response(await metrics.registry.metrics(), {
    headers: { 'Content-Type': metrics.registry.contentType },
  })
}
