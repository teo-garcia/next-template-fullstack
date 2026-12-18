type NodeEnvironment = 'development' | 'production' | 'test'

const nodeEnv = (() => {
  const value = process.env.NODE_ENV

  if (value === 'development' || value === 'production' || value === 'test') {
    return value
  }

  return 'development'
})()

export const env = {
  appEnv: nodeEnv,
  isDevelopment: nodeEnv === 'development',
  isProduction: nodeEnv === 'production',
  isServer: typeof window === 'undefined',
  nodeEnv: nodeEnv satisfies NodeEnvironment,
  publicUrl: process.env.NEXT_PUBLIC_URL ?? 'http://localhost:3000',
  isDev: nodeEnv === 'development',
  isProd: nodeEnv === 'production',
} as const

export const isDevelopment = env.isDevelopment
export const isProduction = env.isProduction

/**
 * Server-only. Base URL of the backend that /api/v1/* is forwarded to.
 * Read lazily so it is resolved at runtime, not baked into the build.
 * Returns undefined when unset; throws on a value that is not an http(s) URL.
 */
export const getApiBaseUrl = (
  value: string | undefined = process.env.API_BASE_URL
): URL | undefined => {
  const raw = value?.trim()
  if (!raw) return undefined

  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error('API_BASE_URL must be an absolute http(s) URL')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('API_BASE_URL must be an absolute http(s) URL')
  }
  return url
}
