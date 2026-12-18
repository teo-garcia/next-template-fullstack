import type {
  ApiFieldError,
  CreateTaskInput,
  ListTasksParams,
  Task,
  TaskList,
} from './types'

export class ApiError extends Error {
  readonly status: number
  readonly errors: ApiFieldError[]
  readonly requestId: string | undefined

  constructor(init: {
    status: number
    message: string
    errors?: ApiFieldError[]
    requestId?: string
  }) {
    super(init.message)
    this.name = 'ApiError'
    this.status = init.status
    this.errors = init.errors ?? []
    this.requestId = init.requestId
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const toFieldError = (item: unknown): ApiFieldError | undefined => {
  if (typeof item === 'string') return { message: item }
  if (!isRecord(item)) return undefined
  const field = item.field ?? item.property ?? item.path
  const message = item.message ?? item.error
  const text = Array.isArray(message) ? message.join(', ') : message
  if (typeof text !== 'string') return undefined
  return typeof field === 'string'
    ? { field, message: text }
    : { message: text }
}

const parseFieldErrors = (errors: unknown): ApiFieldError[] => {
  if (Array.isArray(errors)) {
    return errors.map(toFieldError).filter((e) => e !== undefined)
  }
  if (isRecord(errors)) {
    // { field: "message" | ["message"] }
    return Object.entries(errors).map(([field, message]) => ({
      field,
      message: Array.isArray(message) ? message.join(', ') : String(message),
    }))
  }
  return []
}

const toApiError = async (response: Response): Promise<ApiError> => {
  let body: unknown
  try {
    body = await response.json()
  } catch {
    body = undefined
  }

  const requestId =
    (isRecord(body) &&
    isRecord(body.meta) &&
    typeof body.meta.requestId === 'string'
      ? body.meta.requestId
      : undefined) ??
    response.headers.get('x-request-id') ??
    undefined

  const message =
    isRecord(body) && typeof body.message === 'string'
      ? body.message
      : isRecord(body) && Array.isArray(body.message)
        ? body.message.join(', ')
        : `Request failed with status ${response.status}`

  return new ApiError({
    status: response.status,
    message,
    errors: isRecord(body) ? parseFieldErrors(body.errors) : [],
    requestId,
  })
}

type RequestOptions = {
  method?: string
  body?: unknown
  query?: Record<string, string | number | undefined>
  signal?: AbortSignal
}

/** Calls same-origin /api/v1/*, unwraps the success envelope, throws ApiError otherwise. */
export const apiRequest = async <T>(
  path: string,
  { method = 'GET', body, query, signal }: RequestOptions = {}
): Promise<T> => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) search.set(key, String(value))
  }
  const qs = search.size > 0 ? `?${search}` : ''

  let response: Response
  try {
    response = await fetch(`/api/v1${path}${qs}`, {
      method,
      headers: {
        accept: 'application/json',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError')
      throw error
    throw new ApiError({ status: 0, message: 'Network request failed' })
  }

  if (!response.ok) throw await toApiError(response)

  if (response.status === 204) return undefined as T

  let body_: unknown
  try {
    body_ = await response.json()
  } catch {
    throw new ApiError({
      status: response.status,
      message: 'Backend returned an invalid response',
    })
  }
  if (!isRecord(body_) || body_.success !== true || !('data' in body_)) {
    throw new ApiError({
      status: response.status,
      message: 'Backend returned an unexpected response shape',
    })
  }
  return body_.data as T
}

export const listTasks = (params: ListTasksParams = {}, signal?: AbortSignal) =>
  apiRequest<TaskList>('/tasks', { query: { ...params }, signal })

export const createTask = (input: CreateTaskInput) =>
  apiRequest<Task>('/tasks', { method: 'POST', body: input })
