import { render, waitFor } from '@/lib/test/render'

import ErrorPage from './error'

test('a failed diagnostic leaves the route retry action usable', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {
    throw new Error('private-output-marker')
  })
  const reset = vi.fn()
  const { getByRole } = render(
    <ErrorPage error={new Error('private-render-marker')} reset={reset} />
  )
  await waitFor(() => expect(log).toHaveBeenCalledWith('route_render_failed'))
  expect(log).toHaveBeenCalledOnce()
  log.mockRestore()
  getByRole('button', { name: 'Try again' }).click()
  expect(reset).toHaveBeenCalledOnce()
})
