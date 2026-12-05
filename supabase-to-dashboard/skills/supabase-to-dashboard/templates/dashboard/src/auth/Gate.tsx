// Sign-in gate. Shows the dashboard only to signed-in users on the admin list.
// The list lives in the database (dash_private.admins); the browser only asks dash_is_admin().
import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { checkAdmin } from '../lib/data';
import { clearDataCache } from '../lib/useData';
import { configProblem, isDemo, supabase } from '../lib/supabase';
import { SignIn } from './SignIn';

type Status =
  | { kind: 'loading' }
  | { kind: 'signed-out' }
  | { kind: 'not-admin'; email: string | null }
  | { kind: 'error'; message: string }
  | { kind: 'admin'; email: string | null };

export interface GateInfo {
  email: string | null;
  signOut: (() => void) | null;
}

export function Gate({ children }: { children: (info: GateInfo) => ReactNode }) {
  const problem = configProblem();
  const [status, setStatus] = useState<Status>(isDemo ? { kind: 'admin', email: null } : { kind: 'loading' });

  useEffect(() => {
    if (isDemo || problem) return;
    const sb = supabase();
    let live = true;

    async function decide(session: Session | null) {
      if (!session) {
        if (live) setStatus({ kind: 'signed-out' });
        return;
      }
      const email = session.user.email ?? null;
      try {
        const ok = await checkAdmin();
        if (live) setStatus(ok ? { kind: 'admin', email } : { kind: 'not-admin', email });
      } catch (e) {
        if (live) setStatus({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
      }
    }

    sb.auth.getSession().then(({ data }) => decide(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        clearDataCache();
        // Run outside the auth callback, as Supabase recommends.
        setTimeout(() => decide(session), 0);
      }
    });
    return () => {
      live = false;
      sub.subscription.unsubscribe();
    };
  }, [problem]);

  const signOut = isDemo ? null : () => void supabase().auth.signOut();

  if (problem) {
    return (
      <Centered title="Setup needed">
        <div className="notice crit">{problem}</div>
      </Centered>
    );
  }

  switch (status.kind) {
    case 'loading':
      return <Centered title="Loading…" />;
    case 'signed-out':
      return <SignIn />;
    case 'error':
      return (
        <Centered title="Could not check your access">
          <div className="notice crit">{status.message}</div>
          <button className="btn" onClick={() => location.reload()}>Try again</button>
          <button className="link-btn" onClick={signOut ?? undefined}>Sign out</button>
        </Centered>
      );
    case 'not-admin':
      return (
        <Centered title="No access">
          <p>
            {status.email ? <strong>{status.email}</strong> : 'This account'} is signed in but is not on the admin list,
            or its email is not confirmed yet.
          </p>
          <p>Ask the owner to add you. The steps are in the dashboard’s README.</p>
          <button className="btn" onClick={signOut ?? undefined}>Sign out</button>
        </Centered>
      );
    case 'admin':
      return <>{children({ email: status.email, signOut })}</>;
  }
}

function Centered({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="auth-wrap">
      <div className="card auth-card" role="status">
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  );
}
