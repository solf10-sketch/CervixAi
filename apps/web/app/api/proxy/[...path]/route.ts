/**
 * Thin BFF proxy: all API calls from the web dashboard flow here.
 * Reads the httpOnly cervixai_token cookie server-side and injects
 * the Authorization: Bearer header before forwarding to FastAPI.
 *
 * Client-side JS never touches the token — eliminating token theft via XSS.
 */
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const FASTAPI_URL = process.env.FASTAPI_INTERNAL_URL ?? 'http://backend:8000';

async function handler(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const cookieStore = await cookies();
  const token = cookieStore.get('cervixai_token')?.value;

  const targetUrl = `${FASTAPI_URL}/api/${path.join('/')}${req.nextUrl.search}`;

  const headers: Record<string, string> = {};

  // Forward Content-Type (preserva boundary em multipart/form-data)
  const ct = req.headers.get('content-type');
  if (ct) headers['Content-Type'] = ct;

  if (token) headers['Authorization'] = `Bearer ${token}`;

  const hasBody = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  const bodyBuffer = hasBody ? Buffer.from(await req.arrayBuffer()) : undefined;

  const upstream = await fetch(targetUrl, {
    method: req.method,
    headers,
    body: bodyBuffer,
  });

  const responseBody = await upstream.arrayBuffer();
  const responseContentType =
    upstream.headers.get('content-type') ?? 'application/octet-stream';

  return new NextResponse(responseBody, {
    status: upstream.status,
    headers: { 'Content-Type': responseContentType },
  });
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
