export type ManifestRoute = { page: string; regex: string }

export function routePattern(
  pathname: string,
  routes: ManifestRoute[]
): string {
  const match = routes.find((route) => new RegExp(route.regex).test(pathname))
  if (!match) return 'unmatched'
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
