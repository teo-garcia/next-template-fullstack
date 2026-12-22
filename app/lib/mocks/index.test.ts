import { expect, test, vi } from 'vitest'

const { startWorker } = vi.hoisted(() => ({
  startWorker: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('./browser', () => ({
  worker: { start: startWorker },
}))

import { setupMSWBrowser } from './index'

test('setupMSWBrowser reports a safe failure and retries once for concurrent callers', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  startWorker.mockRejectedValueOnce(new Error('private-worker-marker'))
  await setupMSWBrowser()
  expect(error).toHaveBeenCalledOnce()
  expect(String(error.mock.calls[0])).not.toContain('private-worker-marker')
  expect(error).toHaveBeenCalledWith('msw_browser_start_failed')
  error.mockRestore()
  startWorker.mockClear()

  await Promise.all([setupMSWBrowser(), setupMSWBrowser()])

  expect(startWorker).toHaveBeenCalledOnce()
  expect(startWorker).toHaveBeenCalledWith({
    onUnhandledRequest: 'bypass',
    serviceWorker: {
      url: '/mockServiceWorker.js',
    },
  })
})
