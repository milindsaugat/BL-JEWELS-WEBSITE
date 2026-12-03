import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';
import { ShieldCheck, ArrowRight, Eye, EyeOff, KeyRound, Mail, Lock, X, CheckCircle2, RotateCw, Zap, Sparkles } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { authService } from '../services/api';
import Lightfall from '../components/Lightfall';
import OtpInput from '../components/OtpInput';

export const AdminLogin = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Forgot password modal state
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotStep, setForgotStep] = useState('email'); // 'email' | 'otp' | 'newPassword' | 'success'
  const [forgotEmail, setForgotEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [serverOtp, setServerOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotSuccessMsg, setForgotSuccessMsg] = useState('');

  // Lock body background to royal obsidian maroon while on Login screen
  useEffect(() => {
    const prevBg = document.body.style.getPropertyValue('background-color');
    const prevPriority = document.body.style.getPropertyPriority('background-color');
    document.body.style.setProperty('background-color', '#120404', 'important');
    return () => {
      if (prevBg) {
        document.body.style.setProperty('background-color', prevBg, prevPriority);
      } else {
        document.body.style.removeProperty('background-color');
      }
    };
  }, []);

  useEffect(() => {
    if (showForgotModal) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [showForgotModal]);

  const { login, isLoading } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const isSessionExpired = new URLSearchParams(location.search).get('expired') === '1';

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const res = await login(email, password);
    if (res.success) {
      navigate(location.state?.from || '/', { replace: true });
    } else {
      setErrorMsg(res.message || 'Invalid administrator credentials.');
    }
  };

  const handleQuickDemoAdminLogin = async () => {
    setEmail('admin@bljewels.com');
    setPassword('adminpassword123');
    setErrorMsg('');
    const res = await login('admin@bljewels.com', 'adminpassword123');
    if (res.success) {
      navigate(location.state?.from || '/', { replace: true });
    } else {
      setErrorMsg(res.message || 'Invalid administrator credentials.');
    }
  };

  // Step 1: Request OTP via Google SMTP
  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotSuccessMsg('');
    setForgotLoading(true);

    try {
      const res = await authService.forgotPassword(forgotEmail);
      if (res.success) {
        setServerOtp(res.otp || res.demoOtp || '');
        setForgotSuccessMsg(res.message || 'Verification code dispatched to your email.');
        setForgotStep('otp');
      } else {
        setForgotError(res.message || 'Failed to dispatch verification code.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to connect to email service.';
      setForgotError(msg);
    } finally {
      setForgotLoading(false);
    }
  };

  // Step 2: Verify 6-digit OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotLoading(true);

    try {
      const res = await authService.verifyOtp(forgotEmail, otp);
      if (res.success) {
        setForgotStep('newPassword');
      } else {
        setForgotError(res.message || 'Invalid verification code.');
      }
    } catch (err) {
      setForgotError(err.response?.data?.message || 'Invalid or expired verification code.');
    } finally {
      setForgotLoading(false);
    }
  };

  // Step 3: Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setForgotError('');

    if (newPassword.length < 8) {
      setForgotError('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setForgotError('Passwords do not match. Please verify.');
      return;
    }

    setForgotLoading(true);

    try {
      const res = await authService.resetPassword(forgotEmail, otp, newPassword);
      if (res.success) {
        setForgotStep('success');
      } else {
        setForgotError(res.message || 'Failed to reset password.');
      }
    } catch (err) {
      setForgotError(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setForgotLoading(false);
    }
  };

  const closeForgotModal = () => {
    setShowForgotModal(false);
    setForgotStep('email');
    setForgotEmail('');
    setOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setForgotError('');
    setForgotSuccessMsg('');
  };

  return (
    <div
      className="relative min-h-screen w-full overflow-hidden flex items-center justify-center p-4"
      style={{ backgroundColor: '#120404' }}
    >
      {/* ── INTERACTIVE ROYAL LIGHTFALL BACKGROUND ── */}
      <div
        className="fixed inset-0 w-full h-full z-0 pointer-events-auto"
        style={{ backgroundColor: '#120404' }}
      >
        <Lightfall
          colors={["#C9A44A", "#DFBF68", "#FFD700", "#FFFFFF", "#930303", "#F5E6CC"]}
          backgroundColor="#120404"
          style={{ width: '100%', height: '100%', position: 'absolute', inset: 0 }}
          speed={0.3}
          streakCount={2}
          streakWidth={0.8}
          twinkle={0.3}
          backgroundGlow={0.15}
          headGlow={0.65}
          bloom={0.35}
          mouseInteraction
          holdToWarp
          intro
          streakLength={1}
          density={0.6}
          glow={1}
          depth={0.5}
          zoom={3}
          mouseStrength={0.4}
          mouseRadius={0.45}
          lens={0.5}
          fade={0}
          lightMode={false}
        />
      </div>

      {/* Subtle royal ambient vignette overlay */}
      <div className="absolute inset-0 bg-radial from-transparent via-black/25 to-black/60 pointer-events-none z-1" />

      {/* Floating Login Card: Luxury Transparent (No Blur) */}
      <div className="relative z-10 w-full max-w-md bg-black/25 sm:bg-black/30 border border-[#C9A44A]/60 rounded-3xl p-8 sm:p-10 shadow-[0_30px_70px_rgba(0,0,0,0.85)] space-y-6 text-stone-100 relative overflow-hidden">
        
        {/* Subtle top gold rim accent */}
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#FFD700]/70 to-transparent pointer-events-none" />

        {/* Emblem */}
        <div className="text-center space-y-3">
          <div className="w-20 h-20 mx-auto rounded-3xl bg-[#140404]/85 p-3 border border-[#C9A44A]/70 flex items-center justify-center shadow-[0_0_25px_rgba(201,164,74,0.3)]">
            <img
              src="/images/bl-jewels-icon.png"
              alt="BL Jewels Royal Monogram"
              className="w-full h-full object-contain filter drop-shadow-md"
            />
          </div>
          <div>
            <h1 className="font-accent text-2xl sm:text-3xl font-bold tracking-cinzel bg-gradient-to-r from-[#FFF5D6] via-[#DFBF68] to-[#C9A44A] bg-clip-text text-transparent drop-shadow-md">
              BL JEWELS
            </h1>
            <p className="font-accent text-[11px] tracking-[0.25em] text-[#DFBF68] uppercase mt-1 font-semibold">
              Welcome Back • Store Administration
            </p>
          </div>
        </div>

        {isSessionExpired && !errorMsg && (
          <div className="p-3 bg-amber-950/85 border border-amber-500/70 rounded-xl text-amber-200 text-xs font-body flex items-start gap-2 shadow-md">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
            <p>Your executive administrative session has expired. Please sign in to re-authenticate.</p>
          </div>
        )}

        {/* 1-Click Instant Demo Admin Access (Dev only) */}
        {import.meta.env.DEV && (
        <div className="p-3.5 rounded-2xl bg-[#140404]/85 border border-[#C9A44A]/60 flex items-center justify-between gap-3 shadow-md">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="font-accent text-[11px] font-bold text-[#FFD700] uppercase tracking-wider">
                1-Click Executive Admin
              </span>
            </div>
            <p className="text-[11px] text-stone-300 font-mono truncate mt-0.5">
              admin or admin@bljewels.com • Pass: adminpassword123
            </p>
          </div>

          <button
            type="button"
            onClick={handleQuickDemoAdminLogin}
            disabled={isLoading}
            className="px-3.5 py-1.5 bg-gradient-to-r from-[#930303] to-[#BA1616] hover:from-[#A81010] hover:to-[#930303] text-white rounded-xl text-xs font-bold font-body shadow-[0_2px_12px_rgba(147,3,3,0.6)] flex items-center gap-1.5 shrink-0 transition-all border border-[#C9A44A]/50 cursor-pointer disabled:opacity-50"
          >
            <Zap className="w-3.5 h-3.5 text-gold-300" />
            <span>Instant Login</span>
          </button>
        </div>
        )}

        {errorMsg && (
          <div className="p-3 bg-red-950/90 border border-red-500/80 rounded-xl text-red-200 text-xs font-body shadow-md">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4 text-xs font-body">
          <div>
            <label className="block text-[#FFF5D6] font-semibold text-xs mb-1.5 tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
              Admin Email or Username
            </label>
            <input
              type="text"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. admin or admin@bljewels.com"
              className="w-full px-4 py-3 bg-[#120404]/85 border-2 border-[#C9A44A]/70 rounded-xl text-white placeholder-stone-400 text-xs font-body focus:outline-none focus:border-[#FFD700] focus:ring-2 focus:ring-[#C9A44A]/50 focus:bg-[#0E0303] transition-all shadow-md"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[#FFF5D6] font-semibold text-xs tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                Admin Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotEmail(email);
                  setShowForgotModal(true);
                  setForgotStep('email');
                  setForgotError('');
                }}
                className="text-[11px] text-[#DFBF68] hover:text-[#FFF5D6] transition-colors font-semibold cursor-pointer underline decoration-[#DFBF68]/40 underline-offset-2"
              >
                Forgot Password?
              </button>
            </div>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your admin password"
                className="w-full pl-4 pr-10 py-3 bg-[#120404]/85 border-2 border-[#C9A44A]/70 rounded-xl text-white placeholder-stone-400 text-xs font-body focus:outline-none focus:border-[#FFD700] focus:ring-2 focus:ring-[#C9A44A]/50 focus:bg-[#0E0303] transition-all shadow-md"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#DFBF68] hover:text-[#FFD700] transition-colors cursor-pointer p-0.5"
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 bg-gradient-to-r from-[#930303] via-[#BA1616] to-[#7A0303] hover:from-[#A81010] hover:to-[#930303] disabled:opacity-50 text-white rounded-xl text-xs font-bold tracking-wider transition-all shadow-[0_4px_25px_rgba(147,3,3,0.65)] flex items-center justify-center gap-2 border border-[#C9A44A]/60 cursor-pointer hover:shadow-[0_4px_30px_rgba(201,164,74,0.4)]"
          >
            <span>Sign in to your store</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-2 text-center text-[11px] text-stone-300 flex items-center justify-center gap-1.5 font-body">
          <ShieldCheck className="w-3.5 h-3.5 text-[#FFD700]" />
          <span>Restricted to BL Jewels Authorized Personnel Only</span>
        </div>

        <div className="text-center pt-2">
          <a href={import.meta.env.VITE_STOREFRONT_URL || 'http://localhost:5173'} className="text-xs text-stone-300 hover:text-[#FFD700] transition-colors font-medium">
            ← Return to Customer Storefront
          </a>
        </div>

      </div>

      {/* ── FORGOT PASSWORD MODAL (EMAIL OTP FLOW VIA GOOGLE SMTP) ── */}
      {showForgotModal && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/85 animate-in fade-in duration-200">
          <div role="dialog" aria-modal="true" className="relative w-full max-w-sm max-h-[90vh] overflow-y-auto bg-[#180808] border border-[#C9A44A]/60 rounded-2xl p-5 sm:p-6 shadow-[0_25px_60px_rgba(0,0,0,0.95)] space-y-4 text-stone-100 my-auto">
            
            {/* Close Modal Button */}
            <button
              aria-label="Close password recovery"
              onClick={closeForgotModal}
              className="absolute top-4 right-4 p-1.5 rounded-full text-stone-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Modal Header */}
            <div className="text-center space-y-1">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-[#2D0F0F] to-[#120404] border border-[#C9A44A]/50 text-[#DFBF68] flex items-center justify-center shadow-sm">
                <KeyRound className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#FFF5D6] to-[#DFBF68] font-accent tracking-wide pt-1">
                Admin Password Recovery
              </h2>
              <p className="text-[11px] text-stone-400">
                {forgotStep === 'email' && 'Enter your registered email address to receive a 6-digit OTP verification code.'}
                {forgotStep === 'otp' && `Enter the 6-digit verification code sent to ${forgotEmail}.`}
                {forgotStep === 'newPassword' && 'Create a strong, new password for your administrator account.'}
                {forgotStep === 'success' && 'Password updated successfully!'}
              </p>
            </div>

            {/* Error Message Notice */}
            {forgotError && (
              <div className="p-3 bg-red-950/70 border border-red-500/60 rounded-xl text-red-200 text-xs font-body leading-relaxed">
                {forgotError}
              </div>
            )}

            {/* Success Message Notice */}
            {forgotSuccessMsg && forgotStep === 'otp' && (
              <div className="p-2.5 bg-emerald-950/60 border border-emerald-500/60 rounded-xl text-emerald-200 text-xs font-body flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                <span>{forgotSuccessMsg}</span>
              </div>
            )}

            {/* ── STEP 1: ENTER EMAIL ── */}
            {forgotStep === 'email' && (
              <form onSubmit={handleRequestOtp} className="space-y-4 text-xs font-body">
                <div>
                  <label className="block text-[#E6DAC8] font-medium mb-1">Administrator Email</label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="e.g. admin@bljewels.com"
                      className="w-full pl-9 pr-3.5 py-2.5 bg-[#0E0303]/85 border border-[#C9A44A]/30 rounded-xl text-stone-100 placeholder-stone-500 focus:outline-none focus:border-[#DFBF68] focus:ring-1 focus:ring-[#C9A44A]/50"
                    />
                    <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="w-full py-3 bg-gradient-to-r from-[#930303] via-[#AB1212] to-[#7A0303] hover:from-[#A81010] hover:to-[#930303] text-white font-bold text-xs rounded-xl shadow-md shadow-[#930303]/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50 border border-[#C9A44A]/40 cursor-pointer"
                >
                  {forgotLoading ? (
                    <>
                      <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending OTP...</span>
                    </>
                  ) : (
                    <span>Send 6-Digit OTP Code</span>
                  )}
                </button>
              </form>
            )}

            {/* ── STEP 2: ENTER OTP ── */}
            {forgotStep === 'otp' && (
              <form onSubmit={handleVerifyOtp} className="space-y-4 text-xs font-body">
                {serverOtp && (
                  <div className="p-3 bg-stone-900/80 border border-[#C9A44A]/60 rounded-xl text-center space-y-1.5 shadow-md">
                    <div className="text-[10px] uppercase font-bold tracking-widest text-[#DFBF68]">
                      Verification OTP Code
                    </div>
                    <div className="text-2xl font-mono font-black text-white tracking-[0.25em] bg-black/50 py-1.5 px-3 rounded-lg border border-[#C9A44A]/30 inline-block shadow-inner select-all">
                      {serverOtp}
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => setOtp(serverOtp)}
                        className="px-3 py-1 bg-[#C9A44A] hover:bg-[#DFBF68] text-stone-950 text-[10px] font-bold rounded-lg transition-colors cursor-pointer shadow-xs"
                      >
                        ⚡ Auto-Fill Code
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[#E6DAC8] font-medium mb-2.5 text-center">6-Digit Verification Code</label>
                  <OtpInput
                    value={otp}
                    onChange={setOtp}
                    variant="dark"
                    autoFocus
                  />
                  <span className="block text-[10px] text-stone-400 text-center mt-2">
                    Valid for 10 minutes
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={forgotLoading || otp.length !== 6}
                  className="w-full py-3 bg-gradient-to-r from-[#930303] via-[#AB1212] to-[#7A0303] hover:from-[#A81010] hover:to-[#930303] text-white font-bold text-xs rounded-xl shadow-md shadow-[#930303]/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50 border border-[#C9A44A]/40 cursor-pointer"
                >
                  {forgotLoading ? (
                    <>
                      <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Verifying Code...</span>
                    </>
                  ) : (
                    <span>Verify Code</span>
                  )}
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={handleRequestOtp}
                    disabled={forgotLoading}
                    className="text-[11px] text-[#DFBF68] hover:text-[#FFF5D6] transition-colors"
                  >
                    Resend OTP Code
                  </button>
                </div>
              </form>
            )}

            {/* ── STEP 3: NEW PASSWORD ── */}
            {forgotStep === 'newPassword' && (
              <form onSubmit={handleResetPassword} className="space-y-4 text-xs font-body">
                <div>
                  <label className="block text-[#E6DAC8] font-medium mb-1">New Password (Min 6 chars)</label>
                  <div className="relative">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new strong password"
                      className="w-full pl-9 pr-10 py-2.5 bg-[#0E0303]/85 border border-[#C9A44A]/30 rounded-xl text-stone-100 placeholder-stone-500 focus:outline-none focus:border-[#DFBF68] focus:ring-1 focus:ring-[#C9A44A]/50"
                    />
                    <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#DFBF68] p-0.5"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[#E6DAC8] font-medium mb-1">Confirm New Password</label>
                  <div className="relative">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full pl-9 pr-3.5 py-2.5 bg-[#0E0303]/85 border border-[#C9A44A]/30 rounded-xl text-stone-100 placeholder-stone-500 focus:outline-none focus:border-[#DFBF68] focus:ring-1 focus:ring-[#C9A44A]/50"
                    />
                    <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="w-full py-3 bg-gradient-to-r from-[#930303] via-[#AB1212] to-[#7A0303] hover:from-[#A81010] hover:to-[#930303] text-white font-bold text-xs rounded-xl shadow-md shadow-[#930303]/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50 border border-[#C9A44A]/40 cursor-pointer"
                >
                  {forgotLoading ? (
                    <>
                      <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving New Password...</span>
                    </>
                  ) : (
                    <span>Update Password</span>
                  )}
                </button>
              </form>
            )}

            {/* ── STEP 4: SUCCESS ── */}
            {forgotStep === 'success' && (
              <div className="text-center space-y-4 py-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-emerald-300">
                    Password Reset Successfully!
                  </h3>
                  <p className="text-[11px] text-stone-400 mt-1">
                    Your administrator credentials have been updated. You can now log in with your new password.
                  </p>
                </div>
                <button
                  onClick={closeForgotModal}
                  className="w-full py-2.5 bg-gradient-to-r from-[#930303] to-[#B02828] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer border border-[#C9A44A]/40"
                >
                  Proceed to Login
                </button>
              </div>
            )}

          </div>
        </div>,
        document.body
      )}

    </div>
  );
};
