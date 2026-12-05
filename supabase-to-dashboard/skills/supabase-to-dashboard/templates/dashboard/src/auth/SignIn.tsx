import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { dashboard } from '../config/dashboard';
import { Icon } from '../ui/Icon';

type Mode = 'password' | 'link';

export function SignIn() {
  const [mode, setMode] = useState<Mode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const sb = supabase();
      if (mode === 'password') {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        const { error } = await sb.auth.signInWithOtp({
          email: email.trim(),
          options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname },
        });
        if (error) throw error;
        setSent(true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(/invalid login credentials/i.test(msg) ? 'Wrong email or password.' : msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <form className="card auth-card" onSubmit={submit} noValidate>
        <div className="brand" style={{ padding: 0 }}>
          <span className="brand-mark" aria-hidden="true"><Icon name="chart" size={16} /></span>
          <span className="brand-name">{dashboard.name}</span>
        </div>
        <h1>Sign in</h1>
        <p>Admins only. Use the account you use for this app.</p>

        {sent ? (
          <div className="notice good" role="status">
            If that email has an account, a sign-in link is on its way. Open it in this browser.
          </div>
        ) : (
          <>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {mode === 'password' && (
              <div className="field">
                <label htmlFor="password">Password</label>
                <input id="password" className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
            )}
            {error && <div className="notice crit" role="alert">{error}</div>}
            <button className="btn btn-primary" type="submit" disabled={busy || !email.trim() || (mode === 'password' && !password)}>
              {busy ? 'Please wait…' : mode === 'password' ? 'Sign in' : 'Email me a sign-in link'}
            </button>
          </>
        )}

        <button type="button" className="link-btn" onClick={() => { setMode(mode === 'password' ? 'link' : 'password'); setSent(false); setError(null); }}>
          {mode === 'password' ? 'Use an email link instead' : 'Use a password instead'}
        </button>
      </form>
    </div>
  );
}
