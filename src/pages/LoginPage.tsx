import { useEffect, useState } from 'react';
import { authClient } from '../auth';
import { api } from '../api';
import { CasaLogo } from '../components/CasaLogo';

export function LoginPage() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(true);

  useEffect(() => {
    void api
      .publicConfig()
      .then((value) => setGoogleEnabled(value.googleSignIn))
      .catch(() => undefined);
  }, []);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const result =
        mode === 'signup'
          ? await authClient.signUp.email({
              email,
              password,
              name: name.trim() || email.split('@')[0] || 'Casa'
            })
          : await authClient.signIn.email({ email, password });
      if (result.error) throw new Error(result.error.message ?? 'Sign-in failed.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setError('');
    if (!googleEnabled) {
      setError('Google sign-in is not available yet.');
      return;
    }
    await authClient.signIn.social({ provider: 'google', callbackURL: window.location.href });
  };

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="casa-wordmark">
        <h1 id="casa-wordmark" className="brand-heading">
          <CasaLogo />
        </h1>
        <div className="auth-actions">
          <button className="google-button pressable" type="button" onClick={() => void google()}>
            <span className="google-mark" aria-hidden="true">
              G
            </span>
            Continue with Google
          </button>
          <div className="or-rule">
            <span>or</span>
          </div>
          {mode === 'signup' ? (
            <label>
              <span className="sr-only">Name</span>
              <input
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
              />
            </label>
          ) : null}
          <label>
            <span className="sr-only">Email</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
            />
          </label>
          <label>
            <span className="sr-only">Password</span>
            <input
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              minLength={10}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
            />
          </label>
          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
          <button
            className="primary-button pressable full"
            type="button"
            disabled={busy || !email || !password}
            onClick={() => void submit()}
          >
            {busy ? 'Working…' : mode === 'signup' ? 'Create account' : 'Sign in'}
          </button>
          <button
            className="text-button pressable"
            type="button"
            onClick={() => {
              setMode(mode === 'signup' ? 'signin' : 'signup');
              setError('');
            }}
          >
            {mode === 'signup' ? 'Already have an account?' : 'New to Casa?'}
          </button>
        </div>
      </section>
    </main>
  );
}
