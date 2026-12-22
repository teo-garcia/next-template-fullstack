import loglevel from 'loglevel'

import { cleanupMSWNode, setupMSWNode, stopMSWNode } from './node-setup'

vi.mock('./node', () => {
  const fail = () => {
    throw new Error('private-mock-marker')
  }
  return { server: { listen: fail, resetHandlers: fail, close: fail } }
})

it('reports only the failed mock operation and preserves fallback behavior', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  loglevel.getLogger('app').rebuild()
  expect(setupMSWNode()).toBeNull()
  cleanupMSWNode()
  stopMSWNode()
  expect(log.mock.calls).toEqual([
    ['msw_node_start_failed'],
    ['msw_node_cleanup_failed'],
    ['msw_node_stop_failed'],
  ])
  log.mockRestore()
})
