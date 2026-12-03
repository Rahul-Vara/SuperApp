import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, Lock, LogOut, Mail, Phone, ShieldCheck, UserPlus } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  NoticeBanner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@superapp/ui';
import { useAuthMutations } from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next') || '/profile';
  const { currentUser, sessionExpiredMessage } = useCustomerStore();
  const {
    loginMutation,
    registerMutation,
    requestOtpMutation,
    verifyOtpMutation,
    requestEmailVerifyMutation,
    verifyEmailMutation,
    forgotPasswordMutation,
    resetPasswordMutation,
    logoutMutation,
  } = useAuthMutations();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSentInfo, setOtpSentInfo] = useState<{
    message: string;
    previewOtp?: string;
  } | null>(null);

  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [verifyEmailAddr, setVerifyEmailAddr] = useState('');
  const [verifyEmailOtp, setVerifyEmailOtp] = useState('');

  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setStatusSuccess(null);

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setStatusError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setStatusError('Password must be at least 6 characters.');
      return;
    }

    try {
      const res = await loginMutation.mutateAsync({ email: trimmedEmail, password });
      setStatusSuccess(`Signed in as ${res.data.user.name} using httpOnly session cookies.`);
      navigate(nextPath);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to sign in against backend.',
      );
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setStatusSuccess(null);

    if (regName.trim().length < 2) {
      setStatusError('Name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) {
      setStatusError('Please enter a valid email address.');
      return;
    }
    if (regPassword.length < 8) {
      setStatusError('Password must be at least 8 characters.');
      return;
    }

    try {
      const res = await registerMutation.mutateAsync({
        name: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim() || undefined,
        password: regPassword,
      });
      setStatusSuccess(`Account created for ${res.data.user.name} (httpOnly cookie issued).`);
      navigate(nextPath);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setStatusSuccess(null);
    if (otpIdentifier.trim().length < 5) {
      setStatusError('Enter a valid phone number or email address.');
      return;
    }

    try {
      const res = await requestOtpMutation.mutateAsync({
        identifier: otpIdentifier.trim(),
        purpose: 'LOGIN',
      });
      setOtpSentInfo({
        message: `OTP requested (${res.data.deliveryMode}). Valid for ${res.data.expiresInMinutes} mins.`,
        previewOtp: res.data.sandboxPreviewOtp,
      });
      if (res.data.sandboxPreviewOtp) {
        setOtpCode(res.data.sandboxPreviewOtp);
      }
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to request OTP.');
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setStatusSuccess(null);
    try {
      const res = await verifyOtpMutation.mutateAsync({
        identifier: otpIdentifier.trim(),
        otp: otpCode.trim(),
        purpose: 'LOGIN',
      });
      if (res.data.session?.user) {
        setStatusSuccess(`OTP verified and signed in as ${res.data.session.user.name}.`);
        navigate(nextPath);
      } else {
        setStatusSuccess(
          `OTP verified for ${res.data.identifier}. No existing customer account matched—use Create Account to register.`,
        );
      }
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Invalid or expired OTP code.');
    }
  };

  const handleRequestReset = async () => {
    setStatusError(null);
    setStatusSuccess(null);
    if (!resetEmail.trim()) {
      setStatusError('Enter your account email to request a password reset OTP.');
      return;
    }
    try {
      const res = await forgotPasswordMutation.mutateAsync(resetEmail.trim());
      if (res.data.sandboxPreviewOtp) setResetOtp(res.data.sandboxPreviewOtp);
      setStatusSuccess(
        `Reset OTP sent (${res.data.deliveryMode}).${res.data.sandboxPreviewOtp ? ` Preview OTP: ${res.data.sandboxPreviewOtp}` : ''}`,
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to request password reset.');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setStatusSuccess(null);
    try {
      await resetPasswordMutation.mutateAsync({
        email: resetEmail.trim(),
        otp: resetOtp.trim(),
        newPassword: resetNewPassword,
      });
      setStatusSuccess('Password reset cleanly and all previous sessions revoked. Sign in now.');
      setResetOtp('');
      setResetNewPassword('');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to reset password.');
    }
  };

  const handleRequestEmailVerify = async () => {
    setStatusError(null);
    setStatusSuccess(null);
    if (!verifyEmailAddr.trim()) {
      setStatusError('Enter your email address to request a verification OTP.');
      return;
    }
    try {
      const res = await requestEmailVerifyMutation.mutateAsync(verifyEmailAddr.trim());
      if (res.data.sandboxPreviewOtp) setVerifyEmailOtp(res.data.sandboxPreviewOtp);
      setStatusSuccess(
        `Verification OTP sent.${res.data.sandboxPreviewOtp ? ` Preview OTP: ${res.data.sandboxPreviewOtp}` : ''}`,
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to send verification OTP.');
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setStatusSuccess(null);
    try {
      const res = await verifyEmailMutation.mutateAsync({
        email: verifyEmailAddr.trim(),
        otp: verifyEmailOtp.trim(),
      });
      setStatusSuccess(`Email ${res.data.email} verified cleanly.`);
      setVerifyEmailOtp('');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Email verification failed.');
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6 py-4">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300">
          <ShieldCheck className="h-3.5 w-3.5" /> httpOnly Cookie Session Auth
        </div>
        <h1 className="font-display text-3xl font-extrabold text-stone-900 dark:text-stone-50">
          Sign in to SuperApp
        </h1>
        <p className="text-sm text-stone-500 dark:text-stone-400">
          No browser localStorage tokens are stored—sessions authenticate via backend httpOnly cookies.
        </p>
      </div>

      {sessionExpiredMessage && !currentUser && (
        <NoticeBanner title="Session Expired" description={sessionExpiredMessage} tone="warning" />
      )}

      {currentUser && (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold">{currentUser.name}</span>
              <Badge variant="success">Active Session</Badge>
            </div>
            <div className="text-xs text-stone-500 dark:text-stone-400">{currentUser.email}</div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending}
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </Button>
        </Card>
      )}

      {statusError && (
        <NoticeBanner title="Authentication Error" description={statusError} tone="warning" />
      )}
      {statusSuccess && (
        <NoticeBanner title="Success" description={statusSuccess} tone="success" />
      )}

      <Card className="p-6">
        <Tabs defaultValue="password">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="password">Password</TabsTrigger>
            <TabsTrigger value="otp">OTP</TabsTrigger>
            <TabsTrigger value="register">Register</TabsTrigger>
            <TabsTrigger value="recovery">Reset / Verify</TabsTrigger>
          </TabsList>

          <TabsContent value="password">
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-stone-700 dark:text-stone-300">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
                  <Input
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-stone-700 dark:text-stone-300">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
                  <Input
                    type="password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
                {loginMutation.isPending ? 'Signing in...' : 'Sign In via Cookie Auth'}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="otp">
            <div className="space-y-4">
              <form onSubmit={handleRequestOtp} className="space-y-3">
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                  Phone Number or Email
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
                    <Input
                      value={otpIdentifier}
                      onChange={(e) => setOtpIdentifier(e.target.value)}
                      placeholder="+91-9000000003 or you@example.com"
                      className="pl-9"
                    />
                  </div>
                  <Button type="submit" variant="outline" disabled={requestOtpMutation.isPending}>
                    {requestOtpMutation.isPending ? 'Sending...' : 'Request OTP'}
                  </Button>
                </div>
              </form>

              {otpSentInfo && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                  <div>{otpSentInfo.message}</div>
                  {otpSentInfo.previewOtp && (
                    <div className="mt-1 font-mono font-bold">
                      Dev Sandbox OTP Preview: {otpSentInfo.previewOtp}
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                  6-Digit OTP Code
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
                  <Input
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Enter 6-digit OTP"
                    maxLength={6}
                    className="pl-9 font-mono tracking-widest"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={verifyOtpMutation.isPending}>
                  {verifyOtpMutation.isPending ? 'Verifying...' : 'Verify OTP & Sign In'}
                </Button>
              </form>
            </div>
          </TabsContent>

          <TabsContent value="register">
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                  Full Name
                </label>
                <Input
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Aarav Sharma"
                  required
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                    Email
                  </label>
                  <Input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                    Phone (Optional)
                  </label>
                  <Input
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+91-98..."
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                  Password (min 8 characters)
                </label>
                <Input
                  type="password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={registerMutation.isPending}>
                <UserPlus className="h-4 w-4" />
                {registerMutation.isPending ? 'Creating account...' : 'Create Customer Account'}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="recovery">
            <div className="space-y-6">
              <form onSubmit={handleResetPassword} className="space-y-3">
                <div className="font-display text-sm font-bold">Reset Password</div>
                <div className="flex gap-2">
                  <Input
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="Account email"
                    required
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={forgotPasswordMutation.isPending}
                    onClick={() => void handleRequestReset()}
                  >
                    Send OTP
                  </Button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Input
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value)}
                    placeholder="6-digit OTP"
                    maxLength={6}
                    required
                  />
                  <Input
                    type="password"
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                    placeholder="New password (8+ chars)"
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={resetPasswordMutation.isPending}>
                  {resetPasswordMutation.isPending ? 'Resetting...' : 'Reset Password'}
                </Button>
              </form>

              <form
                onSubmit={handleVerifyEmail}
                className="space-y-3 border-t border-[#EAE2D6] pt-4 dark:border-[#2B252E]"
              >
                <div className="font-display text-sm font-bold">Verify Email Address</div>
                <div className="flex gap-2">
                  <Input
                    type="email"
                    value={verifyEmailAddr}
                    onChange={(e) => setVerifyEmailAddr(e.target.value)}
                    placeholder="Account email"
                    required
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={requestEmailVerifyMutation.isPending}
                    onClick={() => void handleRequestEmailVerify()}
                  >
                    Send Code
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Input
                    value={verifyEmailOtp}
                    onChange={(e) => setVerifyEmailOtp(e.target.value)}
                    placeholder="6-digit OTP"
                    maxLength={6}
                    required
                  />
                  <Button type="submit" disabled={verifyEmailMutation.isPending}>
                    Verify Email
                  </Button>
                </div>
              </form>
            </div>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
}
