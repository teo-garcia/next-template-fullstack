import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { createTask, listTasks } from '@/lib/api/client'
import type { CreateTaskInput, ListTasksParams } from '@/lib/api/types'

export const tasksKey = ['tasks'] as const

export const useTasks = (params: ListTasksParams = {}) => {
  return useQuery({
    queryFn: ({ signal }) => listTasks(params, signal),
    queryKey: [...tasksKey, params],
  })
}

export const useCreateTask = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateTaskInput) => createTask(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tasksKey }),
  })
}
