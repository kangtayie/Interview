import { NextResponse } from 'next/server';
import { supabaseConfig, supabaseForRequest } from '@/server/supabase';
import type { MeResponse } from '@/types';

/** GET /api/me : 로그인 기능을 쓸 수 있는지와 로그인한 사용자 (#39) */
export async function GET(request: Request) {
  const headers = { 'Cache-Control': 'private, no-store' };
  const config = supabaseConfig();
  if (!config) return NextResponse.json({ enabled: false, user: null } satisfies MeResponse, { headers });

  const { supabase, applyTo } = supabaseForRequest(request, config);
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const name = typeof meta.full_name === 'string' ? meta.full_name : typeof meta.name === 'string' ? meta.name : null;
  const body: MeResponse = {
    enabled: true,
    user: user ? { id: user.id, email: user.email ?? null, name } : null,
  };
  return applyTo(NextResponse.json(body, { headers }));
}
