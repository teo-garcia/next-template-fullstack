export type ManifestRoute = { page: string; regex: string }

export function routePattern(
  pathname: string,
  routes: ManifestRoute[],
  status = 200,
  publicAsset = false
): string {
  if (pathname.startsWith('/_next/static/')) {
    return status === 404 ? 'unmatched' : '/_next/static/*'
  }
  if (status !== 404 && pathname === '/_next/image') return '/_next/image'
  const match = routes.find((route) => new RegExp(route.regex).test(pathname))
  if (!match) return status !== 404 && publicAsset ? '/public/*' : 'unmatched'
  return match.page
    .replace(/\[\[\.\.\.(\w+)\]\]/g, ':$1*')
    .replace(/\[\.\.\.(\w+)\]/g, ':$1*')
    .replace(/\[(\w+)\]/g, ':$1')
}

export function requestId(value: string | undefined): string {
  return value && /^[A-Za-z0-9._-]{1,128}$/.test(value)
    ? value
    : crypto.randomUUID()
}
