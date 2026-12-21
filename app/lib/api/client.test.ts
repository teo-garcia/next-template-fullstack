import { ApiError, createTask, listTasks } from './client'

const task = {
  id: 1,
  title: 'a',
  description: null,
  status: 'PENDING',
  priority: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}
const meta = { requestId: 'r1', version: '1', duration: 1 }

const originalFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = originalFetch
})

const stubFetch = (
  handler: (request: Request) => Response | Promise<Response>
) => {
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) =>
    Promise.resolve(
      handler(new Request(new URL(String(input), 'http://web.test'), init))
    )) as typeof fetch
}

test('listTasks unwraps the envelope and sends query params', async () => {
  let search = ''
  stubFetch((request) => {
    search = new URL(request.url).search
    return Response.json({
      success: true,
      data: { data: [task], meta: { total: 1, page: 2, pageSize: 5 } },
      meta,
    })
  })

  const result = await listTasks({ page: 2, pageSize: 5 })

  expect(result.data).toHaveLength(1)
  expect(result.meta.total).toBe(1)
  expect(search).toBe('?page=2&pageSize=5')
})

test('createTask posts JSON and returns the task', async () => {
  let received: unknown
  stubFetch(async (request) => {
    received = await request.json()
    return Response.json({ success: true, data: task, meta }, { status: 201 })
  })

  expect((await createTask({ title: 'a' })).id).toBe(1)
  expect(received).toEqual({ title: 'a' })
})

test('422 envelopes become ApiError with field errors and request id', async () => {
  stubFetch(() =>
    Response.json(
      {
        success: false,
        statusCode: 422,
        message: 'Validation failed',
        error: 'Unprocessable Entity',
        errors: { title: ['must not be empty', 'is too short'] },
        meta: { requestId: 'req-9' },
      },
      { status: 422 }
    )
  )

  const error = await createTask({ title: '' }).catch((e: unknown) => e)

  expect(error).toBeInstanceOf(ApiError)
  expect(error).toMatchObject({
    status: 422,
    message: 'Validation failed',
    requestId: 'req-9',
    errors: { title: ['must not be empty', 'is too short'] },
  })
})

test('malformed field errors become an empty object', async () => {
  for (const errors of [
    [{ field: 'title', message: 'x' }],
    { title: 'must not be empty' },
    { title: [1] },
    'nope',
    null,
  ]) {
    stubFetch(() =>
      Response.json(
        { success: false, statusCode: 422, message: 'Invalid', errors },
        { status: 422 }
      )
    )
    await expect(createTask({ title: '' })).rejects.toMatchObject({
      status: 422,
      errors: {},
    })
  }
})

test('non-JSON failures and network errors still throw ApiError', async () => {
  stubFetch(() => new Response('boom', { status: 502 }))
  await expect(listTasks()).rejects.toMatchObject({ status: 502 })

  globalThis.fetch = (() => Promise.reject(new TypeError('x'))) as typeof fetch
  await expect(listTasks()).rejects.toMatchObject({ status: 0 })
})
