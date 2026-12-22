import { register } from './instrumentation'

const { installTelemetry } = vi.hoisted(() => ({
  installTelemetry: vi.fn(() => {
    throw new Error('private-setup-marker')
  }),
}))

vi.mock('./lib/server-telemetry', () => ({ installTelemetry }))
vi.mock('@opentelemetry/sdk-node', () => {
  throw new Error('private-otel-marker')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

it('keeps the Node guard and reports setup failures without leaking errors', async () => {
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('OTEL_ENABLED', 'true')
  vi.stubEnv('NEXT_RUNTIME', 'edge')
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  await register()
  expect(log).not.toHaveBeenCalled()
  expect(installTelemetry).not.toHaveBeenCalled()

  vi.stubEnv('NEXT_RUNTIME', 'nodejs')
  await register()
  expect(installTelemetry).toHaveBeenCalledOnce()
  expect(log.mock.calls.map(([line]) => JSON.parse(line).msg)).toEqual([
    'otel_setup_failed',
    'request_telemetry_setup_failed',
  ])
  expect(String(log.mock.calls)).not.toContain('private-')
})
