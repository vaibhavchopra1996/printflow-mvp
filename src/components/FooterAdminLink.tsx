'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

const ADMIN_EMAIL = 'vkcvkc8@gmail.com';

export default function FooterAdminLink() {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let mounted = true;

    async function checkAdmin() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!mounted) return;
      if (!user) {
        setIsAdmin(false);
        return;
      }

      if (user.email?.toLowerCase() === ADMIN_EMAIL) {
        setIsAdmin(true);
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

      if (!mounted) return;
      setIsAdmin(profile?.role === 'admin');
    }

    checkAdmin();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      checkAdmin();
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (!isAdmin) {
    return null;
  }

  return (
    <Link href="/admin" className="hover:text-slate-900">
      Print Queue Admin
    </Link>
  );
}
