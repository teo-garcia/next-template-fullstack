import type { Failure } from './logger'

// Defer the logger until a boundary renders or instrumentation fails to start.
export async function reportFailure(category: Failure) {
  try {
    const { logFailure } = await import('./logger')
    logFailure(category)
  } catch {
    // The error UI must still work if its logging chunk is unavailable.
  }
}
