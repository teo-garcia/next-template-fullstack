export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  if (process.env.OTEL_ENABLED === 'true') {
    const { NodeSDK } = await import('@opentelemetry/sdk-node')
    const { OTLPTraceExporter } =
      await import('@opentelemetry/exporter-trace-otlp-http')
    const { HttpInstrumentation } =
      await import('@opentelemetry/instrumentation-http')
    process.env.OTEL_SERVICE_NAME ||= 'next-template-fullstack'
    const sdk = new NodeSDK({
      traceExporter: new OTLPTraceExporter(),
      instrumentations: [new HttpInstrumentation()],
    })
    sdk.start()
  }
  const { installTelemetry } = await import('./lib/server-telemetry')
  installTelemetry()
}
