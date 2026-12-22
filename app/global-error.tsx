'use client'

import { useEffect } from 'react'

import {
  RouteState,
  RouteStateButton,
} from './components/route-state/route-state'
import { reportFailure } from './lib/report-failure'
import { siteMetadata } from './lib/seo'

export interface GlobalErrorProperties {
  error: Error & { digest?: string }
  reset: () => void
}

const GlobalErrorBoundary = (properties: GlobalErrorProperties) => {
  const { error, reset } = properties

  useEffect(() => {
    void reportFailure('app_render_failed')
  }, [error])

  return (
    <html lang='en'>
      <head>
        <title>{`${siteMetadata.shortName} | Application error`}</title>
      </head>
      <body>
        <RouteState
          actions={
            <RouteStateButton onClick={reset}>Try again</RouteStateButton>
          }
          description='The application shell failed to render. Retry after the root boundary resets.'
          details={error.digest ? `Digest: ${error.digest}` : undefined}
          title='Application error'
          variant='error'
        />
      </body>
    </html>
  )
}

export default GlobalErrorBoundary
