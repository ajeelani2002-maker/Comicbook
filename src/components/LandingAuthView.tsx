import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, ArrowRight, ShieldCheck } from 'lucide-react';
import { loginAccount, registerAccount, ApiError } from '../lib/api';
import type { AuthSession, VaultStats } from '../types';

interface LandingAuthViewProps {
  onAuthenticated: (session: AuthSession, stats: VaultStats) => void;
}

export function LandingAuthView({ onAuthenticated }: LandingAuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);

  const scrollToAuth = (targetMode: 'login' | 'register') => {
    setMode(targetMode);
    setErrorMsg(null);
    const el = document.getElementById('auth-panel');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedUser = username.trim();
    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(trimmedUser)) {
      setErrorMsg('Username must be 3–32 characters (letters, numbers, _, -, or .).');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result =
        mode === 'register'
          ? await registerAccount(trimmedUser, password)
          : await loginAccount(trimmedUser, password);
      onAuthenticated({ token: result.token, user: result.user }, result.stats);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Unable to reach the vault server. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#141413]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-black/8 bg-[#FAF9F6]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0"
          >
            KomaVault
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#575651]">
            <a
              href="#how-it-works"
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#privacy"
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Owner Privacy
            </a>
            <a
              href="#reader"
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Comic Reader
            </a>
            <button
              type="button"
              onClick={() => scrollToAuth('login')}
              className="hover:text-[#141413] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => scrollToAuth('register')}
              className="rounded-lg bg-[#D92D20] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#B92217] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D92D20] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="mx-auto max-w-7xl px-6 pt-12 pb-10 lg:pt-16 lg:pb-14">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-between lg:col-span-6 py-2">
              <div className="space-y-6">
                <p className="text-sm font-medium text-[#D92D20]">
                  Private Comic Book Archive
                </p>
                <h1 className="font-display text-4xl font-bold tracking-tight text-[#141413] sm:text-5xl lg:text-[3.5rem] lg:leading-[1.05] text-balance max-w-xl">
                  Your comics stay yours. Every page, every device.
                </h1>
                <p className="max-w-lg text-base leading-relaxed text-[#575651]">
                  Create a private vault with just a username and password. Upload full chapters, organize your series, and read from any device knowing nobody else can ever view your pages.
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => scrollToAuth('register')}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#141413] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2B2B28] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141413] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Start Your Vault</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToAuth('login')}
                    className="inline-flex items-center rounded-lg border border-black/12 bg-white px-5 py-3 text-sm font-semibold text-[#141413] transition-colors hover:bg-[#F2F0EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141413] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Sign In on This Device
                  </button>
                </div>
              </div>

              <div className="mt-10 border-t border-black/8 pt-5 text-xs text-[#71716A] flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>Username & Password Auth</span>
                <span aria-hidden="true">·</span>
                <span>Strict Owner-Only Isolation</span>
                <span aria-hidden="true">·</span>
                <span>PNG, JPG, WebP & GIF</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[320px] overflow-hidden rounded-2xl border border-black/8 bg-[#F2F0EB]">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/hero_comic_studio_1797073157364.jpg"
                    alt="Comic artist drafting desk with inked pages and archival portfolio box"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="h-full w-full object-cover lg:h-full"
                  />
                ) : (
                  <div className="flex h-full min-h-[320px] items-center justify-center p-10 text-center text-[#575651]">
                    <p className="font-serif text-lg">Archival Comic Drafting Desk</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Feature Strip below the Hero Split */}
          <div
            id="how-it-works"
            className="mt-12 grid grid-cols-1 gap-6 border-y border-black/8 py-7 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div>
              <p className="font-display text-lg font-semibold text-[#141413]">
                01. Username & Password
              </p>
              <p className="mt-1 text-sm text-[#575651]">
                No email inbox required. Pick a username and password to open your personal archive.
              </p>
            </div>
            <div>
              <p className="font-display text-lg font-semibold text-[#141413]">
                02. Cross-Device Sign-In
              </p>
              <p className="mt-1 text-sm text-[#575651]">
                Sign into your account from your laptop, tablet, or phone and resume on the exact page.
              </p>
            </div>
            <div>
              <p className="font-display text-lg font-semibold text-[#141413]">
                03. Owner-Only Guard
              </p>
              <p className="mt-1 text-sm text-[#575651]">
                Every comic page verifies your session token and ownership on the server before delivery.
              </p>
            </div>
            <div>
              <p className="font-display text-lg font-semibold text-[#141413]">
                04. Scroll & Flip Modes
              </p>
              <p className="mt-1 text-sm text-[#575651]">
                Read chapters in continuous vertical webtoon scroll or classic single-page keyboard flip.
              </p>
            </div>
          </div>
        </section>

        {/* Auth Panel + Editorial Sample Showcase */}
        <section id="auth-panel" className="mx-auto max-w-7xl px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            {/* Auth Card */}
            <div className="lg:col-span-5 rounded-2xl border border-black/10 bg-white p-7 sm:p-8">
              <div className="flex items-center justify-between gap-4 border-b border-black/8 pb-5">
                <div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-[#141413]">
                    {mode === 'register' ? 'Create your vault' : 'Sign in to vault'}
                  </h2>
                  <p className="mt-1 text-sm text-[#575651]">
                    {mode === 'register'
                      ? 'Choose a unique username and password.'
                      : 'Access your private comic chapters on this device.'}
                  </p>
                </div>
              </div>

              {/* Segmented Control */}
              <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-[#F2F0EB] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg(null);
                  }}
                  className={`rounded-md py-2 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white text-[#141413] shadow-xs'
                      : 'text-[#575651] hover:text-[#141413]'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                  }}
                  className={`rounded-md py-2 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-[#141413] shadow-xs'
                      : 'text-[#575651] hover:text-[#141413]'
                  }`}
                >
                  Sign In
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="auth-username"
                    className="block text-sm font-medium text-[#141413]"
                  >
                    Username
                  </label>
                  <input
                    id="auth-username"
                    type="text"
                    autoComplete="username"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. akira_ink"
                    className="mt-1.5 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#8E8D85] focus:border-[#D92D20] focus:bg-white focus:outline-none"
                  />
                  <p className="mt-1 text-xs text-[#71716A]">
                    3–32 characters: letters, numbers, underscores, hyphens, or dots.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-[#141413]"
                  >
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2.5 pr-10 text-sm text-[#141413] placeholder:text-[#8E8D85] focus:border-[#D92D20] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-[#71716A] hover:text-[#141413] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="auth-confirm"
                      className="block text-sm font-medium text-[#141413]"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="auth-confirm"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="mt-1.5 w-full rounded-lg border border-black/15 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#8E8D85] focus:border-[#D92D20] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="rounded-lg border border-[#D92D20]/30 bg-[#D92D20]/8 px-3.5 py-2.5 text-sm font-medium text-[#B42318]"
                  >
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#D92D20] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#B92217] disabled:opacity-60 cursor-pointer"
                >
                  <Lock className="h-4 w-4" />
                  <span>
                    {submitting
                      ? mode === 'register'
                        ? 'Creating Private Vault...'
                        : 'Signing In...'
                      : mode === 'register'
                      ? 'Create Account & Enter Vault'
                      : 'Sign In to My Comics'}
                  </span>
                </button>
              </form>
            </div>

            {/* Right Editorial Privacy & Cover Preview */}
            <div className="lg:col-span-7 space-y-8">
              <div id="privacy" className="space-y-3">
                <p className="text-sm font-medium text-[#D92D20]">
                  Strict Owner-Only Architecture
                </p>
                <h3 className="font-display text-2xl font-bold tracking-tight text-[#141413] sm:text-3xl">
                  Nobody else can browse or read your uploads.
                </h3>
                <p className="max-w-2xl text-base leading-relaxed text-[#575651]">
                  There are no public feeds, shared links, or cross-account indexes. Your password is salted and hashed on the server, and every single page image endpoint checks your active session token and verifies ownership before sending a single byte.
                </p>
              </div>

              <div id="reader" className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <article className="group space-y-3">
                  <div className="aspect-[3/4] overflow-hidden rounded-xl border border-black/10 bg-[#F2F0EB]">
                    <img
                      src="/src/assets/images/sample_cover_noir_1797073157361.jpg"
                      alt="Sample graphic novel cover showing a rooftop courier with a red umbrella"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div>
                    <p className="text-xs text-[#71716A]">
                      Example Vault Entry · 24 pages · Private
                    </p>
                    <h4 className="mt-0.5 font-display text-lg font-semibold text-[#141413]">
                      Rain Over Sector Four
                    </h4>
                  </div>
                </article>

                <article className="group space-y-3">
                  <div className="aspect-[3/4] overflow-hidden rounded-xl border border-black/10 bg-[#F2F0EB]">
                    <img
                      src="/src/assets/images/sample_cover_observatory_1797073157807.jpg"
                      alt="Sample indie comic cover showing an illuminated glass conservatory at twilight"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div>
                    <p className="text-xs text-[#71716A]">
                      Example Vault Entry · 18 pages · Private
                    </p>
                    <h4 className="mt-0.5 font-display text-lg font-semibold text-[#141413]">
                      The Glass Conservatory
                    </h4>
                  </div>
                </article>
              </div>

              <div className="flex items-start gap-3 border-t border-black/8 pt-5 text-sm text-[#575651]">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#D92D20]" />
                <p>
                  Works seamlessly across browsers and devices: sign in with your username and password on any screen to access your full private library and saved reading positions.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-black/8 bg-[#FAF9F6]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-6 py-8 sm:flex-row sm:items-center text-xs text-[#71716A]">
          <span className="font-display text-sm font-semibold text-[#141413]">KomaVault</span>
          <span>Private Username & Password Comic Archive · Owner-Only Access</span>
        </div>
      </footer>
    </div>
  );
}
