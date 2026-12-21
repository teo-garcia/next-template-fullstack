import type { paths } from './schema'

// Every API type is read from the generated schema by path, never by schema
// name (names differ per backend). Regenerate with `pnpm api:types`.
type Json<T extends { content: { 'application/json': unknown } }> =
  T['content']['application/json']

type TasksPath = paths['/api/v1/tasks']
type TaskPath = paths['/api/v1/tasks/{id}']

export type TaskList = Json<TasksPath['get']['responses'][200]>['data']

export type Task = Json<TaskPath['get']['responses'][200]>['data']

export type TaskStatus = Task['status']

export type CreateTaskInput = Json<TasksPath['post']['requestBody']>

export type ListTasksParams = NonNullable<
  TasksPath['get']['parameters']['query']
>

/** A 422 carries `{ "<field>": ["message", ...] }`. */
export type FieldErrors = Record<string, string[]>
