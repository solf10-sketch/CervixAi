import { NextResponse } from 'next/server';

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete('cervixai_token');
  response.cookies.delete('cervixai_authenticated');
  return response;
}
