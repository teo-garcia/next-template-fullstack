export type ManifestRoute = { page: string; regex: string }
export type CompiledRoute = { page: string; regex: RegExp }

export function compileRoutes(routes: ManifestRoute[]): CompiledRoute[] {
  return routes
    .filter(({ page }) => !page.startsWith('/_'))
    .map(({ page, regex }) => ({ page, regex: new RegExp(regex) }))
}

export function requestPath(target: string): string {
  try {
    const path =
      target.replace(/^https?:\/\/[^/ ?#]+/i, '').split(/[?#]/, 1)[0] || '/'
    return decodeURIComponent(path)
  } catch {
    return ''
  }
}

export function routePattern(
  pathname: string,
  routes: CompiledRoute[],
  status = 200,
  publicAsset: () => boolean = () => false
): string {
  if (pathname.startsWith('/_next/static/')) {
    if (status === 404) return 'unmatched'
    if (status >= 300 && status < 400 && status !== 304) return 'redirect'
    return '/_next/static/*'
  }
  if (status !== 404 && pathname === '/_next/image') return '/_next/image'
  const match = routes.find((route) => route.regex.test(pathname))
  if (match) {
    return match.page
      .replace(/\[\[\.\.\.(\w+)\]\]/g, ':$1*')
      .replace(/\[\.\.\.(\w+)\]/g, ':$1*')
      .replace(/\[(\w+)\]/g, ':$1')
  }
  if (status !== 404 && publicAsset()) return '/public/*'
  if (status >= 300 && status < 400) return 'redirect'
  return 'unmatched'
}

export function requestId(value: string | undefined): string {
  return value && /^[A-Za-z0-9._-]{1,128}$/.test(value)
    ? value
    : crypto.randomUUID()
}
