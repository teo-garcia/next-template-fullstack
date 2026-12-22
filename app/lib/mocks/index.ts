import { reportFailure } from '../report-failure'

let workerStartPromise: Promise<void> | undefined

const startMSWBrowser = async () => {
  const { worker } = await import('./browser')
  await worker.start({
    onUnhandledRequest: 'bypass',
    serviceWorker: {
      url: '/mockServiceWorker.js',
    },
  })
}

export const setupMSWBrowser = () => {
  if (process.env.NODE_ENV === 'production') {
    return Promise.resolve()
  }

  workerStartPromise ??= startMSWBrowser().catch(() => {
    workerStartPromise = undefined
    return reportFailure('msw_browser_start_failed')
  })

  return workerStartPromise
}
