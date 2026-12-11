import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

function sanitizeRedirectPath(candidate: string | null): string {
  if (!candidate || !candidate.startsWith('/') || candidate.startsWith('//')) {
    return '/orders';
  }
  return candidate;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = sanitizeRedirectPath(
    searchParams.get('next') ?? searchParams.get('redirect')
  );

  if (code) {
    const supabase = createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }

    return NextResponse.redirect(
      `${origin}/login?redirect=${encodeURIComponent(next)}&error=${encodeURIComponent(
        error.message
      )}`
    );
  }

  return NextResponse.redirect(
    `${origin}/login?redirect=${encodeURIComponent(next)}&error=${encodeURIComponent(
      'Missing authentication code.'
    )}`
  );
}
