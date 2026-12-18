import { forwardToBackend } from '@/lib/api/proxy'

// Runtime proxy to API_BASE_URL (see app/lib/api/proxy.ts). Not a next.config
// rewrite: rewrites are resolved at build time, this reads the env at runtime.
export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ path: string[] }> }

const handler = async (request: Request, { params }: Context) =>
  forwardToBackend(request, (await params).path)

export const GET = handler
export const POST = handler
export const PUT = handler
export const PATCH = handler
export const DELETE = handler
