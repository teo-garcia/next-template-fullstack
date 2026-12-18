import { renderHook, waitFor } from '@/lib/test/render'

import { useCreateTask, useTasks } from './use-tasks'

const originalFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = originalFetch
})

const envelope = (data: unknown, status = 200) =>
  Response.json({ success: true, data, meta: { requestId: 'r' } }, { status })

test('useTasks lists tasks', async () => {
  globalThis.fetch = (() =>
    Promise.resolve(
      envelope({ data: [], meta: { total: 0, page: 1, pageSize: 10 } })
    )) as typeof fetch

  const { result } = renderHook(() => useTasks())

  await waitFor(() => expect(result.current.isSuccess).toBe(true))
  expect(result.current.data?.meta.total).toBe(0)
})

test('useCreateTask surfaces ApiError on validation failure', async () => {
  globalThis.fetch = (() =>
    Promise.resolve(
      Response.json(
        {
          success: false,
          statusCode: 400,
          message: 'Validation failed',
          error: 'Bad Request',
          meta: { requestId: 'r' },
        },
        { status: 400 }
      )
    )) as typeof fetch

  const { result } = renderHook(() => useCreateTask())
  result.current.mutate({ title: '' })

  await waitFor(() => expect(result.current.isError).toBe(true))
  expect(result.current.error).toMatchObject({ status: 400 })
})
