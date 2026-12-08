import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { usePageTitle } from '@/lib/usePageTitle';

export default function SignUp() {
  usePageTitle('Create Account');
  const { user, signUp, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Redirect if already logged in
  useEffect(() => {
    if (user) {
      navigate('/account', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      await signUp(name, email, password);
      navigate('/account');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-site py-10 md:py-16">
      <div className="mx-auto grid max-w-5xl items-stretch border border-bone/15 bg-[var(--storefront-panel)] md:grid-cols-2">
        <div className="mx-auto w-full max-w-lg self-center px-5 py-8 sm:px-10 md:py-10 lg:px-14">
          <header className="mb-8">
            <h1 className="storefront-title text-4xl sm:text-5xl">Create Account</h1>
            <p className="mt-3 text-sm leading-relaxed text-bone/75">Create an account to view your orders and manage your details.</p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-4" aria-busy={busy}>
            <div>
              <label htmlFor="signup-full-name" className="mb-1.5 block text-sm font-medium text-bone">
                Full Name
              </label>
              <input
                id="signup-full-name"
                autoComplete="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
                required
                className="field"
              />
            </div>

            <div>
              <label htmlFor="signup-email-address" className="mb-1.5 block text-sm font-medium text-bone">
                Email Address
              </label>
              <input
                id="signup-email-address"
                autoComplete="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="field"
              />
            </div>

            <div>
              <label htmlFor="signup-password" className="mb-1.5 block text-sm font-medium text-bone">
                Password
              </label>
              <input
                id="signup-password"
                autoComplete="new-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                minLength={6}
                required
                className="field"
              />
            </div>

            {error && (
              <div className="border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-800" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="btn-primary w-full"
            >
              {busy ? 'Creating Account…' : 'Create Account'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <span aria-hidden="true" className="flex-1 border-t border-bone/15" />
            <span className="text-sm text-bone/65">
              or register with
            </span>
            <span aria-hidden="true" className="flex-1 border-t border-bone/15" />
          </div>

          <button
            type="button"
            onClick={async () => {
              setError(null);
              try {
                await signInWithGoogle();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Google sign-up failed.');
              }
            }}
            className="btn-outline w-full"
          >
            <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            Google Account
          </button>

          <p className="mt-6 text-center text-sm text-bone/75">
            Already have an account?{' '}
            <Link to="/signin" className="font-semibold text-[#ab291c] underline underline-offset-4">
              Sign in
            </Link>
          </p>
        </div>
        <div className="relative hidden min-h-[32rem] overflow-hidden bg-[#d2c5b6] md:block">
          <img
            src="/assets/models/IMG_2763.webp"
            srcSet="/assets/models/IMG_2763-640.webp 640w, /assets/models/IMG_2763.webp 1024w"
            sizes="(min-width: 1100px) 512px, 50vw"
            alt="Model wearing Levush’s burgundy Light of the World tee"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-[center_35%]"
          />
        </div>
      </div>
    </div>
  );
}
