import { isProduction } from '../env'
import { logFailure } from '../logger'
import { server } from './node'

export const setupMSWNode = () => {
  if (isProduction) {
    return null
  }

  try {
    server.listen({ onUnhandledRequest: 'bypass' })
    return server
  } catch {
    logFailure('msw_node_start_failed')
    return null
  }
}

export const cleanupMSWNode = () => {
  try {
    server.resetHandlers()
  } catch {
    logFailure('msw_node_cleanup_failed')
  }
}

export const stopMSWNode = () => {
  try {
    server.close()
  } catch {
    logFailure('msw_node_stop_failed')
  }
}
