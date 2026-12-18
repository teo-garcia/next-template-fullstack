export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export type Task = {
  id: string | number
  title: string
  description: string | null
  // Known values are listed for autocomplete; backends may add more.
  status: TaskStatus | (string & {})
  priority: number | string
  createdAt: string
  updatedAt: string
}

export type TaskList = {
  data: Task[]
  meta: { total: number; page: number; pageSize: number }
}

export type CreateTaskInput = {
  title: string
  description?: string | null
  status?: TaskStatus
  priority?: number
}

export type ListTasksParams = {
  page?: number
  pageSize?: number
  status?: TaskStatus
}

export type ApiFieldError = { field?: string; message: string }
