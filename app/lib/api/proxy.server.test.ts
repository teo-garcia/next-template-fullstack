import { forwardToBackend } from './proxy'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const req = (path: string, init?: RequestInit) =>
  new Request(`http://web.test/api/v1/${path}`, init)

test('503 envelope when API_BASE_URL is missing', async () => {
  vi.stubEnv('API_BASE_URL', '')
  const res = await forwardToBackend(req('tasks'), ['tasks'])
  expect(res.status).toBe(503)
  expect(await res.json()).toMatchObject({
    success: false,
    statusCode: 503,
    meta: { requestId: expect.any(String) },
  })
})

test('rejects traversal segments', async () => {
  vi.stubEnv('API_BASE_URL', 'http://backend.test')
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  for (const bad of [['..', 'x'], ['a', '%2e'], ['a/b'], ['a\\b'], ['']]) {
    expect((await forwardToBackend(req('x'), bad)).status).toBe(400)
  }
  expect(fetchMock).not.toHaveBeenCalled()
})

test('forwards method, query, body and allowed headers only', async () => {
  vi.stubEnv('API_BASE_URL', 'http://backend.test:3001/')
  const fetchMock = vi.fn(async () =>
    Response.json({ success: true }, { headers: { 'set-cookie': 'a=b' } })
  )
  vi.stubGlobal('fetch', fetchMock)

  const res = await forwardToBackend(
    req('tasks?page=2', {
      method: 'POST',
      body: '{"title":"a"}',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        cookie: 'session=secret',
        authorization: 'Bearer x',
        'x-request-id': 'abc-1',
        'x-forwarded-for': '1.1.1.1',
        'x-real-ip': '2.2.2.2',
      },
    }),
    ['tasks']
  )

  const [url, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit]
  expect(url.href).toBe('http://backend.test:3001/api/v1/tasks?page=2')
  expect(init.method).toBe('POST')
  const sent = init.headers as Headers
  expect(sent.get('cookie')).toBeNull()
  expect(sent.get('authorization')).toBeNull()
  expect(sent.get('x-request-id')).toBe('abc-1')
  expect(sent.get('x-forwarded-for')).toBe('1.1.1.1')
  expect(res.headers.get('set-cookie')).toBeNull()
  expect(res.headers.get('x-request-id')).toBe('abc-1')
})

test('maps backend failures to 502 and timeouts to 504', async () => {
  vi.stubEnv('API_BASE_URL', 'http://backend.test')
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('refused')))
  expect((await forwardToBackend(req('tasks'), ['tasks'])).status).toBe(502)

  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new DOMException('t', 'TimeoutError'))
  )
  expect((await forwardToBackend(req('tasks'), ['tasks'])).status).toBe(504)
})
