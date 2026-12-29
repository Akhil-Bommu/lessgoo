import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Car,
  CheckCircle2,
  KeyRound,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { apiFetch, ApiError, setStoredToken } from './api';
import LocationPicker from './LocationPicker';
import { PWAInstallButton } from './PWAInstallButton';
import type { Gender, LocationItem, User } from './types';
import { Badge, Button, Card, Chip, Input, useToast } from './ui';

// Test entries only: the +alias addresses all deliver to one team inbox.
const SAMPLE_STUDENTS: { name: string; roll: string; email: string; collegeId: string; college: string; gender: Gender }[] = [
  { name: 'Sneha Iyer', roll: '23IT118', email: 'bhavithasridevarakonda+sneha@gmail.com', collegeId: 'col-ace', college: 'ACE Engineering College', gender: 'FEMALE' },
  { name: 'Meera Patel', roll: '23CS210', email: 'bhavithasridevarakonda+meera@gmail.com', collegeId: 'col-ace', college: 'ACE Engineering College', gender: 'FEMALE' },
  { name: 'Ishita Banerjee', roll: '23AI104', email: 'bhavithasridevarakonda+ishita@gmail.com', collegeId: 'col-ace', college: 'ACE Engineering College', gender: 'FEMALE' },
  { name: 'Raghavender Rao', roll: '23CB102', email: 'bhavithasridevarakonda+raghav@gmail.com', collegeId: 'col-cbit', college: 'CBIT', gender: 'MALE' },
  { name: 'Abhinav Reddy', roll: '23VN101', email: 'bhavithasridevarakonda+abhinav@gmail.com', collegeId: 'col-vnrvjiet', college: 'VNRVJIET', gender: 'MALE' },
];


type FlowStep = 'splash' | 'pitch1' | 'pitch2' | 'auth';
type AuthMode = 'login' | 'signup' | 'otp' | 'forgot' | 'reset' | 'pending';

const DEMO_ACCOUNTS = [
  { label: 'Ananya (ACE · Host · F)', email: 'ananya@college.edu.in', pass: 'lessgoo123', color: '#FFC83D' },
  { label: 'Priya (ACE · Joined · F)', email: 'priya@college.edu.in', pass: 'lessgoo123', color: '#FF4D7D' },
  { label: 'Rohan (ACE · Male)', email: 'rohan@college.edu.in', pass: 'lessgoo123', color: '#C9E265' },
  { label: 'Kabir (ACE · Pending · M)', email: 'kabir@college.edu.in', pass: 'lessgoo123', color: '#ECE7FF' },
  { label: 'Vikram (CBIT · Other college)', email: 'vikram@college.edu.in', pass: 'lessgoo123', color: '#FFF2C6' },
];

export default function OnboardingFlow({
  startAtAuth = false,
  skipSplash = false,
  onAuthenticated,
}: {
  startAtAuth?: boolean;
  skipSplash?: boolean;
  onAuthenticated: (user: User) => void;
}) {
  const { showToast } = useToast();
  const [step, setStep] = useState<FlowStep>(startAtAuth ? 'auth' : skipSplash ? 'pitch1' : 'splash');
  const [fareValue, setFareValue] = useState(1200);

  // Auth states
  const [mode, setMode] = useState<AuthMode>('login');
  const [loading, setLoading] = useState(false);
  const [shake, setShake] = useState(0);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [otpTick, setOtpTick] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<Gender>('MALE');
  const [colleges, setColleges] = useState<LocationItem[]>([]);
  const [collegeId, setCollegeId] = useState('col-ace');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [idFileName, setIdFileName] = useState('');
  const [idPreview, setIdPreview] = useState('');

  useEffect(() => {
    apiFetch<{ results: LocationItem[] }>('/colleges', { auth: false })
      .then((res) => {
        setColleges(res.results);
        if (res.results.length > 0 && !res.results.some((c) => c.id === collegeId)) {
          setCollegeId(res.results[0].id);
        }
      })
      .catch(() => {
        // ignore
      });
  }, []);

  // Auto-advance splash screen
  useEffect(() => {
    if (step !== 'splash') return;
    const t = setTimeout(() => setStep('pitch1'), 1750);
    return () => clearTimeout(t);
  }, [step]);

  // Rolling ₹1200 -> ₹300 example animation on Pitch 1
  useEffect(() => {
    if (step !== 'pitch1') return;
    setFareValue(1200);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setFareValue(300);
      return;
    }
    const start = performance.now();
    const duration = 900;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setFareValue(Math.round(1200 - 900 * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    const delay = setTimeout(() => {
      raf = requestAnimationFrame(tick);
    }, 300);
    return () => {
      clearTimeout(delay);
      cancelAnimationFrame(raf);
    };
  }, [step]);

  const finishOnboarding = () => {
    try {
      localStorage.setItem('lessgoo_seen_intro', '1');
    } catch {
      // ignore
    }
    setStep('auth');
  };

  const quickLogin = async (demoEmail: string, demoPass: string) => {
    setLoading(true);
    setErrors({});
    try {
      const res = await apiFetch<{ user: User; token: string }>('/auth/login', {
        method: 'POST',
        auth: false,
        body: { email: demoEmail, password: demoPass },
      });
      setStoredToken(res.token);
      finishOnboarding();
      onAuthenticated(res.user);
      showToast(`Welcome back, ${res.user.fullName}!`, 'success');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Login failed.';
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setLoading(true);
    try {
      const res = await apiFetch<{ user: User; token: string }>('/auth/login', {
        method: 'POST',
        auth: false,
        body: { email, password },
      });
      setStoredToken(res.token);
      finishOnboarding();
      onAuthenticated(res.user);
    } catch (err) {
      setShake((s) => s + 1);
      if (err instanceof ApiError) {
        if (err.code === 'pending_admin') {
          setMode('pending');
        }
        setErrors({ form: err.message });
        showToast(err.message, 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; devOtpHint?: string }>('/auth/signup', {
        method: 'POST',
        auth: false,
        body: { fullName, rollNumber, email, phone, gender, collegeId, password },
      });
      setDevOtp(res.devOtpHint || null);
      setOtpCode('');
      setMode('otp');
      showToast(res.message, 'success');
    } catch (err) {
      setShake((s) => s + 1);
      if (err instanceof ApiError) {
        const mapped: Record<string, string> = { form: err.message };
        for (const [k, v] of Object.entries(err.fields)) mapped[k] = v[0];
        setErrors(mapped);
        showToast(err.message, 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setLoading(true);
    try {
      const res = await apiFetch<{ status: string; user?: User; token?: string; message?: string }>(
        '/auth/verify-otp',
        { method: 'POST', auth: false, body: { email, code: otpCode } }
      );
      setOtpTick(true);
      setTimeout(() => {
        setOtpTick(false);
        if (res.status === 'VERIFIED' && res.user && res.token) {
          setStoredToken(res.token);
          finishOnboarding();
          onAuthenticated(res.user);
          showToast('Account verified! Welcome to lessgoo.', 'success');
        } else {
          setMode('pending');
          showToast(res.message || 'Upload your college ID for approval.', 'info');
        }
      }, 650);
    } catch (err) {
      setShake((s) => s + 1);
      if (err instanceof ApiError) {
        setErrors({ otp: err.message });
        showToast(err.message, 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async (purpose: 'SIGNUP' | 'RESET') => {
    try {
      const res = await apiFetch<{ message: string; devOtpHint?: string }>('/auth/resend-otp', {
        method: 'POST',
        auth: false,
        body: { email, purpose },
      });
      if (res.devOtpHint) setDevOtp(res.devOtpHint);
      showToast(res.message, 'success');
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; devOtpHint?: string }>('/auth/forgot-password', {
        method: 'POST',
        auth: false,
        body: { email },
      });
      setDevOtp(res.devOtpHint || null);
      setMode('reset');
      showToast(res.message, 'info');
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        auth: false,
        body: { email, code: otpCode, newPassword },
      });
      setDevOtp(null);
      setMode('login');
      showToast(res.message, 'success');
    } catch (err) {
      setShake((s) => s + 1);
      if (err instanceof ApiError) {
        setErrors({ otp: err.message });
        showToast(err.message, 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleIdFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIdFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setIdPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleUploadId = async () => {
    if (!idPreview) {
      showToast('Pick an ID photo first.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/auth/upload-id', {
        method: 'POST',
        auth: false,
        body: { email, imageDataUrl: idPreview, fileName: idFileName },
      });
      showToast(res.message, 'success');
      setIdPreview('');
      setIdFileName('');
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // ---- SPLASH ----
  if (step === 'splash') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFC83D] px-6 text-center">
        <div className="animate-bounce-logo rounded-[28px] border-[3px] border-[#111111] bg-white px-8 py-5 neo-shadow-lg">
          <div className="font-display text-5xl font-extrabold tracking-tight text-[#111111] sm:text-6xl">
            lessgoo
          </div>
          <p className="mt-1 text-xs font-bold uppercase tracking-widest text-[#4A4842]">
            Verified College Ride Split
          </p>
        </div>
        <div className="relative mt-10 h-12 w-72 overflow-hidden border-b-[3px] border-dashed border-[#111111]">
          <div className="animate-drive absolute bottom-1 flex items-center gap-1 rounded-full border-2 border-[#111111] bg-[#111111] px-3 py-1 text-[#FFC83D]">
            <Car className="h-5 w-5" />
            <span className="font-mono text-[10px] font-bold">CAB SPLIT</span>
          </div>
        </div>
      </div>
    );
  }

  // ---- PITCH 1 & 2 ----
  if (step === 'pitch1' || step === 'pitch2') {
    return (
      <div className="flex min-h-screen flex-col bg-[#FAF7F0]">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-4">
          <span className="font-display text-2xl font-extrabold text-[#111111]">lessgoo</span>
          <button
            type="button"
            onClick={finishOnboarding}
            className="min-h-[44px] rounded-xl px-4 text-sm font-bold text-[#4A4842] hover:bg-[#EFECE3] hover:text-[#111111]"
          >
            Skip
          </button>
        </div>

        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-8 px-5 pb-12 lg:flex-row">
          {step === 'pitch1' ? (
            <>
              <div className="flex-1 text-center lg:text-left">
                <Badge status="OPEN" labelOverride="Example split" />
                <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.06] text-[#111111] sm:text-5xl">
                  Your ride leaves soon. Why pay for it alone?
                </h1>
                <p className="mt-3 max-w-lg text-base text-[#4A4842]">
                  Share the same cab with verified classmates heading to the airport, station, or metro.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3 lg:justify-start">
                  <Button onClick={() => setStep('pitch2')}>
                    Next <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="w-full max-w-md space-y-4">
                <Card color="#FFFFFF">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#4A4842]">
                    Riding alone (example)
                  </div>
                  <div className="mt-1 font-display text-4xl font-extrabold tabular-nums text-[#4A4842] line-through">
                    ₹1200
                  </div>
                </Card>
                <Card color="#C9E265">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#111111]">
                      Split 4 ways (example)
                    </span>
                    <Users className="h-5 w-5 text-[#111111]" />
                  </div>
                  <div className="mt-1 font-display text-6xl font-extrabold tabular-nums text-[#111111]">
                    ₹{fareValue}
                  </div>
                  <p className="mt-2 text-xs font-bold text-[#111111]">
                    Auto-recalculated if anyone joins or leaves.
                  </p>
                </Card>
              </div>
            </>
          ) : (
            <>
              <div className="flex-1 text-center lg:text-left">
                <h1 className="font-display text-4xl font-extrabold leading-[1.06] text-[#111111] sm:text-5xl">
                  Built for one college, not random strangers.
                </h1>
                <p className="mt-3 text-base font-bold text-[#6C4CF1]">Plan early, seats fill up.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3 lg:justify-start">
                  <Button variant="secondary" onClick={() => setStep('pitch1')}>
                    Back
                  </Button>
                  <Button onClick={finishOnboarding}>
                    Get started <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="grid w-full max-w-md grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  { icon: ShieldCheck, title: 'Verified students', desc: 'Checked against the college list.', bg: '#FFC83D' },
                  { icon: Users, title: 'You approve', desc: 'Accept or decline every seat request.', bg: '#C9E265' },
                  { icon: MessageSquare, title: 'Member-only chat', desc: 'Coordinate pickup, bags & who books.', bg: '#ECE7FF' },
                  { icon: Wallet, title: 'Auto fare split', desc: 'Exact integer paise, zero rounding fights.', bg: '#FFFFFF' },
                ].map((f) => {
                  const Icon = f.icon;
                  return (
                    <Card key={f.title} color={f.bg}>
                      <Icon className="h-6 w-6 text-[#111111]" />
                      <div className="mt-3 font-display text-base font-extrabold text-[#111111]">
                        {f.title}
                      </div>
                      <p className="mt-1 text-xs text-[#4A4842]">{f.desc}</p>
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Animated page dots */}
        <div className="flex items-center justify-center gap-2 pb-8">
          <span
            className={`h-2.5 rounded-full border-2 border-[#111111] transition-all ${
              step === 'pitch1' ? 'w-8 bg-[#FFC83D]' : 'w-2.5 bg-white'
            }`}
          />
          <span
            className={`h-2.5 rounded-full border-2 border-[#111111] transition-all ${
              step === 'pitch2' ? 'w-8 bg-[#FFC83D]' : 'w-2.5 bg-white'
            }`}
          />
        </div>
      </div>
    );
  }

  // ---- AUTH ----
  return (
    <div className="min-h-screen bg-[#FAF7F0] px-4 py-6 sm:px-6">
      <div className="mx-auto flex max-w-5xl items-center justify-between">
        <button
          type="button"
          onClick={() => setStep('pitch1')}
          className="font-display text-2xl font-extrabold text-[#111111]"
        >
          lessgoo
        </button>
        <div className="flex shrink-0 items-center gap-2">
          <PWAInstallButton compact />
        </div>
      </div>

      <div className="mx-auto mt-6 grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Auth Card */}
        <Card className="p-6">
          <div className="mb-5 flex flex-wrap gap-2">
            <Chip label="Log in" selected={mode === 'login'} onClick={() => { setMode('login'); setErrors({}); }} />
            <Chip label="Sign up" selected={mode === 'signup' || mode === 'otp'} onClick={() => { setMode('signup'); setErrors({}); }} />
            <Chip label="Forgot password" selected={mode === 'forgot' || mode === 'reset'} onClick={() => { setMode('forgot'); setErrors({}); }} />
          </div>

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#111111]">Welcome back</h2>
                <p className="mt-0.5 text-sm text-[#4A4842]">Sign in with your college email to find or post rides.</p>
              </div>
              <Input
                label="Official email (recognized by your college)"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com or you@college.edu.in"
                required
                error={errors.form}
                shakeKey={shake}
              />
              <Input
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
                required
              />
              <Button type="submit" fullWidth loading={loading}>
                Log in to lessgoo
              </Button>
            </form>
          )}

          {mode === 'signup' && (
            <form onSubmit={handleSignup} className="space-y-3.5">
              <details className="mb-3.5 rounded-xl border-2 border-[#111111] p-3">
                <summary className="cursor-pointer text-sm font-bold">Sample college entries (tap to autofill)</summary>
                <div className="mt-2 space-y-2">
                  {SAMPLE_STUDENTS.map((st) => (
                    <button
                      key={st.roll}
                      type="button"
                      className="block w-full rounded-lg border border-[#111111]/30 bg-white p-2 text-left text-[#111111]"
                      onClick={() => {
                        setFullName(st.name);
                        setRollNumber(st.roll);
                        setEmail(st.email);
                        setCollegeId(st.collegeId);
                        setGender(st.gender);
                      }}
                    >
                      <span className="block text-sm font-bold">{st.name} · {st.roll} ({st.college})</span>
                      <span className="block break-all font-mono text-xs">{st.email}</span>
                    </button>
                  ))}
                </div>
              </details>
              {errors.form && (
                <p role="alert" className="rounded-xl border-2 border-[#111111] bg-[#FF4F7B] p-3 text-sm font-bold text-[#111111]">
                  {errors.form}
                </p>
              )}
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#111111]">Join your campus</h2>
                <p className="mt-0.5 text-xs text-[#4A4842]">
                  Use the roll number and email that your college has on record. We check them before sending a code.
                </p>
              </div>
              <Input label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Sneha Iyer" error={errors.fullName} shakeKey={shake} required />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input label="Roll number" value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} placeholder="23IT118" error={errors.rollNumber} shakeKey={shake} required />
                <Input label="Phone (10 digits)" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" error={errors.phone} shakeKey={shake} required />
              </div>
              <Input label="Official email (Gmail, .ac.in, .edu.in, etc.)" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="sneha.iyer@gmail.com" error={errors.email} shakeKey={shake} required />
              <LocationPicker
                label="Your college (Hyderabad)"
                placeholder="Search your college..."
                value={collegeId}
                options={colleges}
                onChange={setCollegeId}
                helperText={errors.collegeId || 'Trips stay strictly inside your chosen college.'}
              />
              <div>
                <div className="mb-1.5 text-xs font-bold text-[#111111]">Gender (used server-side for female-only rides)</div>
                <div className="flex flex-wrap gap-2">
                  {(['MALE', 'FEMALE', 'OTHER'] as Gender[]).map((g) => (
                    <Chip
                      key={g}
                      label={g === 'MALE' ? 'Male' : g === 'FEMALE' ? 'Female' : 'Other'}
                      selected={gender === g}
                      accentColor={g === 'FEMALE' ? '#FF4D7D' : g === 'MALE' ? '#C9E265' : '#FFC83D'}
                      onClick={() => setGender(g)}
                    />
                  ))}
                </div>
              </div>
              <Input label="Password (6+ chars)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create a password" error={errors.password} shakeKey={shake} required />
              <Button type="submit" fullWidth loading={loading}>
                Send OTP code
              </Button>
            </form>
          )}

          {mode === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              {otpTick ? (
                <div className="py-10 text-center">
                  <div className="animate-bounce-logo mx-auto flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-[#111111] bg-[#C9E265] neo-shadow">
                    <CheckCircle2 className="h-9 w-9 text-[#111111]" />
                  </div>
                  <div className="mt-3 font-display text-2xl font-extrabold text-[#111111]">Verified!</div>
                </div>
              ) : (
                <>
                  <h2 className="font-display text-2xl font-extrabold text-[#111111]">Enter 6-digit OTP</h2>
                  <p className="text-sm text-[#4A4842]">Sent to <strong>{email}</strong> (expires in 10 min, max 5 tries).</p>
                  {devOtp && (
                    <div className="rounded-xl border-2 border-[#111111] bg-[#FFF2C6] p-3 text-xs font-bold text-[#111111]">
                      Dev Email Inbox OTP: <span className="font-mono text-base">{devOtp}</span>
                    </div>
                  )}
                  <Input
                    label="OTP Code"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    maxLength={6}
                    error={errors.otp}
                    shakeKey={shake}
                    required
                  />
                  <Button type="submit" fullWidth loading={loading}>
                    Verify OTP
                  </Button>
                  <Button variant="secondary" fullWidth onClick={() => handleResendOtp('SIGNUP')}>
                    Resend code
                  </Button>
                </>
              )}
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-[#111111]" />
                <h2 className="font-display text-2xl font-extrabold text-[#111111]">Reset password</h2>
              </div>
              <p className="text-sm text-[#4A4842]">We send the same confirmation whether or not the email exists.</p>
              <Input label="College email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@college.edu.in" required />
              <Button type="submit" fullWidth loading={loading}>
                Send reset OTP
              </Button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleReset} className="space-y-4">
              <h2 className="font-display text-2xl font-extrabold text-[#111111]">Set new password</h2>
              {devOtp && (
                <div className="rounded-xl border-2 border-[#111111] bg-[#FFF2C6] p-3 text-xs font-bold text-[#111111]">
                  Dev Email Inbox Reset OTP: <span className="font-mono text-base">{devOtp}</span>
                </div>
              )}
              <Input label="6-digit OTP" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} maxLength={6} error={errors.otp} shakeKey={shake} required />
              <Input label="New password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
              <Button type="submit" fullWidth loading={loading}>
                Update password
              </Button>
            </form>
          )}

          {mode === 'pending' && (
            <div className="space-y-4">
              <Badge status="PENDING_ADMIN" />
              <h2 className="font-display text-2xl font-extrabold text-[#111111]">College ID review</h2>
              <p className="text-sm text-[#4A4842]">
                Your roll number isn&apos;t on the college CSV yet. Upload your ID photo so the Campus Admin can verify you. The image is deleted automatically right after review.
              </p>
              <label className="flex min-h-[110px] cursor-pointer flex-col items-center justify-center rounded-2xl border-[2.5px] border-dashed border-[#111111] bg-[#FAF7F0] p-4 text-center">
                <Upload className="h-6 w-6 text-[#111111]" />
                <span className="mt-1 text-xs font-bold text-[#111111]">
                  {idFileName || 'Tap to choose ID card image'}
                </span>
                <input type="file" accept="image/*" onChange={handleIdFile} className="hidden" />
              </label>
              <Button fullWidth onClick={handleUploadId} loading={loading} disabled={!idPreview}>
                Upload ID for Admin Review
              </Button>
              <Button variant="secondary" fullWidth onClick={() => setMode('login')}>
                Back to Log in
              </Button>
            </div>
          )}
        </Card>

        {/* Instant 1-tap Demo Accounts */}
        <div className="space-y-4">
          <Card color="#ECE7FF">
            <div className="flex items-center gap-2 font-display text-lg font-extrabold text-[#111111]">
              <Sparkles className="h-5 w-5" />
              <span>Instant demo accounts (1 tap)</span>
            </div>
            <p className="mt-1 text-xs text-[#4A4842]">
              Switch between students and Admin to test female-only server blocking, seat locking, chat, late cancel, and ID approval.
            </p>
            <div className="mt-4 space-y-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => quickLogin(acc.email, acc.pass)}
                  style={{ backgroundColor: acc.color, color: '#111111' }}
                  className="neo-press flex min-h-[48px] w-full items-center justify-between rounded-xl border-[2.5px] border-[#111111] px-4 text-left neo-shadow-sm"
                >
                  <div>
                    <div className="text-sm font-extrabold">{acc.label}</div>
                    <div className="font-mono text-[11px] opacity-85">{acc.email}</div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              ))}
            </div>
          </Card>

          <Card color="#FFFFFF">
            <div className="font-display text-sm font-extrabold text-[#111111]">All server rules enforced live</div>
            <ul className="mt-2 space-y-1.5 text-xs text-[#4A4842]">
              <li>• Every trip requires 1 Hyderabad college end + 1 non-college end.</li>
              <li>• Only students of the same college can see &amp; join (try Vikram · CBIT).</li>
              <li>• Male accounts never see Female-only rides (blocked on server).</li>
              <li>• Accepting a seat locks out ±2h overlapping trips automatically.</li>
              <li>• Phone numbers stay hidden until both students are active members.</li>
              <li>• Cancelling &lt;2h before departure records an undeletable LATE log.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
