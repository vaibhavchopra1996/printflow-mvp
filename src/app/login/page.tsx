'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Lock,
  Mail,
  Phone,
  User,
} from 'lucide-react';
import { logoUrl, pressName } from '@/config/branding';
import { createClient } from '@/lib/supabase/client';

function sanitizeRedirectTarget(raw: string | null): string {
  if (
    !raw ||
    !raw.startsWith('/') ||
    raw.startsWith('//') ||
    raw === '/login' ||
    raw.startsWith('/login?') ||
    raw.startsWith('/login/')
  ) {
    return '/orders';
  }
  return raw;
}

function getRedirectStatusText(targetPath: string): string {
  if (targetPath.startsWith('/admin')) {
    return 'Redirecting to Admin...';
  }
  if (targetPath.startsWith('/orders')) {
    return 'Redirecting to Dashboard...';
  }
  return 'Redirecting...';
}

function LoginFormContent() {
  const searchParams = useSearchParams();
  const hasSubmittedRef = useRef(false);

  const redirectTo = useMemo(
    () =>
      sanitizeRedirectTarget(
        searchParams.get('redirect') ?? searchParams.get('next')
      ),
    [searchParams]
  );

  const initialError = searchParams.get('error');

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (active && user && !hasSubmittedRef.current) {
        window.location.replace(redirectTo);
      }
    });
    return () => {
      active = false;
    };
  }, [redirectTo]);

  useEffect(() => {
    if (!isRedirecting) return;

    const redirectTimer = setTimeout(() => {
      window.location.assign(redirectTo);
    }, 450);

    const fallbackTimer = setTimeout(() => {
      setIsRedirecting(false);
      setLoading(false);
    }, 4000);

    return () => {
      clearTimeout(redirectTimer);
      clearTimeout(fallbackTimer);
    };
  }, [isRedirecting, redirectTo]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    hasSubmittedRef.current = true;
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const supabase = createClient();

      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          throw error;
        }

        setIsRedirecting(true);
      } else {
        const trimmedName = fullName.trim();
        const trimmedPhone = phone.trim();

        if (!trimmedName) {
          throw new Error('Full name is required to create an account.');
        }

        const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          redirectTo
        )}`;

        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: callbackUrl,
            data: {
              full_name: trimmedName,
              phone: trimmedPhone,
            },
          },
        });

        if (error) {
          throw error;
        }

        if (data.session) {
          setIsRedirecting(true);
        } else {
          setSuccessMsg(
            'Account created! Check your inbox to confirm your email address before signing in.'
          );
          setPassword('');
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Authentication failed.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-md flex-col justify-center px-4 py-12 sm:px-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={pressName}
              className="h-10 w-10 rounded-xl object-contain"
            />
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Layers className="h-5 w-5" />
            </span>
          )}
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              {mode === 'signin'
                ? `Sign in to ${pressName}`
                : `Create ${pressName} Account`}
            </h1>
            <p className="text-xs text-slate-500">
              Redirecting to <span className="font-mono font-semibold text-slate-700">{redirectTo}</span>
            </p>
          </div>
        </div>

        {/* Mode Tabs */}
        {redirectTo.startsWith('/checkout') && (
          <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-xs font-medium text-blue-900">
            Sign in to save your 18% GST invoice, track order proofs, and keep your cart items safe.
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              mode === 'signin'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              mode === 'signup'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'signup' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Mehta"
                    className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
              Email Address *
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
              Password *
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={
                  mode === 'signin' ? 'current-password' : 'new-password'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-10 text-sm focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || isRedirecting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
          >
            {isRedirecting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{getRedirectStatusText(redirectTo)}</span>
              </>
            ) : loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>
                  {mode === 'signin'
                    ? 'Signing you in...'
                    : 'Creating account...'}
                </span>
              </>
            ) : (
              <>
                <span>
                  {mode === 'signin' ? 'Sign In & Continue' : 'Create Account'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
          <Link href="/" className="font-semibold text-slate-600 hover:text-blue-600">
            &larr; {redirectTo.startsWith('/checkout') ? 'Continue Browsing (Cart Saved)' : 'Back to Catalog'}
          </Link>
          <Link
            href="/checkout"
            className="font-semibold text-blue-600 hover:underline"
          >
            Proceed to Checkout
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-16">
          <div className="h-80 animate-pulse rounded-3xl bg-slate-200" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
