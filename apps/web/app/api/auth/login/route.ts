import { NextRequest, NextResponse } from 'next/server';

const FASTAPI_URL = process.env.FASTAPI_INTERNAL_URL ?? 'http://backend:8000';

export async function POST(req: NextRequest) {
  const body = await req.json();

  const upstream = await fetch(`${FASTAPI_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await upstream.json();

  if (!upstream.ok) {
    return NextResponse.json(data, { status: upstream.status });
  }

  // Usa X-Forwarded-Proto (injetado pelo nginx) para detectar HTTPS real.
  // NODE_ENV é sempre 'production' com next start, logo não serve como indicador.
  const isSecure = req.headers.get('x-forwarded-proto') === 'https';

  const response = NextResponse.json({ ok: true, expires_in: data.expires_in });

  // JWT em httpOnly cookie — inacessível a JS (mitiga XSS)
  response.cookies.set('cervixai_token', data.access_token, {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'lax',
    maxAge: data.expires_in,
    path: '/',
  });

  // Flag não-httpOnly para que o client saiba que está autenticado
  // (não expõe o token — é apenas um booleano)
  response.cookies.set('cervixai_authenticated', '1', {
    httpOnly: false,
    secure: isSecure,
    sameSite: 'lax',
    maxAge: data.expires_in,
    path: '/',
  });

  return response;
}
