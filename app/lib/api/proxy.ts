import { getApiBaseUrl } from '@/lib/env'

const TIMEOUT_MS = 10_000
const MAX_BODY_BYTES = 1024 * 1024
const REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/

// Never copied from the upstream response: hop-by-hop, plus headers that no
// longer describe the body after fetch() decoded it, plus cookies.
const DROPPED_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-encoding',
  'content-length',
  'set-cookie',
])

const errorResponse = (
  statusCode: number,
  error: string,
  message: string,
  requestId: string
) =>
  Response.json(
    { success: false, statusCode, message, error, meta: { requestId } },
    { status: statusCode, headers: { 'x-request-id': requestId } }
  )

/** Returns the safe path segments, or undefined if any could escape /api/v1. */
const safeSegments = (segments: string[]): string[] | undefined => {
  if (segments.length === 0) return undefined
  for (const segment of segments) {
    if (
      segment === '' ||
      segment === '.' ||
      segment === '..' ||
      /[/\\%]/.test(segment) ||
      [...segment].some(
        (char) => char.charCodeAt(0) < 0x20 || char.charCodeAt(0) === 0x7f
      )
    ) {
      return undefined
    }
  }
  return segments
}

export const forwardToBackend = async (
  request: Request,
  segments: string[]
): Promise<Response> => {
  const incomingId = request.headers.get('x-request-id') ?? ''
  const requestId = REQUEST_ID.test(incomingId)
    ? incomingId
    : crypto.randomUUID()

  let base: URL | undefined
  try {
    base = getApiBaseUrl()
  } catch {
    base = undefined
  }
  if (!base) {
    return errorResponse(
      503,
      'Service Unavailable',
      'API_BASE_URL is not configured',
      requestId
    )
  }

  const safe = safeSegments(segments)
  if (!safe) {
    return errorResponse(400, 'Bad Request', 'Invalid path', requestId)
  }

  const target = new URL(base)
  target.pathname = `${base.pathname.replace(/\/+$/, '')}/api/v1/${safe
    .map(encodeURIComponent)
    .join('/')}`
  target.search = new URL(request.url).search
  target.hash = ''
  if (target.origin !== base.origin) {
    return errorResponse(400, 'Bad Request', 'Invalid path', requestId)
  }

  const headers = new Headers({ 'x-request-id': requestId })
  for (const name of ['content-type', 'accept']) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  // Passed through as received: the proxy in front of this app appends the real
  // client address. x-real-ip is not used because a client can send it.
  const forwardedFor = request.headers.get('x-forwarded-for')
  if (forwardedFor) headers.set('x-forwarded-for', forwardedFor)

  let body: ArrayBuffer | undefined
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const tooLarge = () =>
      errorResponse(
        413,
        'Payload Too Large',
        'Request body too large',
        requestId
      )
    if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) {
      return tooLarge()
    }
    body = await request.arrayBuffer()
    if (body.byteLength > MAX_BODY_BYTES) return tooLarge()
  }

  let upstream: Response
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      return errorResponse(
        504,
        'Gateway Timeout',
        'Backend timed out',
        requestId
      )
    }
    return errorResponse(502, 'Bad Gateway', 'Backend unreachable', requestId)
  }

  if (upstream.status >= 300 && upstream.status < 400) {
    return errorResponse(
      502,
      'Bad Gateway',
      'Backend returned a redirect',
      requestId
    )
  }

  const responseHeaders = new Headers()
  upstream.headers.forEach((value, name) => {
    if (!DROPPED_RESPONSE_HEADERS.has(name.toLowerCase())) {
      responseHeaders.set(name, value)
    }
  })
  if (!responseHeaders.has('x-request-id')) {
    responseHeaders.set('x-request-id', requestId)
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  })
}
