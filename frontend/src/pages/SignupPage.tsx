import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiRequestError } from '../lib/api';
import { CleoAvatar } from '../components/CleoAvatar';
import { GrainOverlay } from '../components/GrainOverlay';

export const SignupPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { signup } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      await signup(email, password);
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      if (err instanceof ApiRequestError) {
        if (err.code === 'email_taken') {
          setErrorMsg("This email already has an account, you're already in the club! Log in instead.");
        } else if (err.code === 'weak_password') {
          setErrorMsg('At least 8 characters, please. Thoda strong rakho.');
        } else {
          setErrorMsg(err.message || "Couldn't create your account right now. Try again in a bit?");
        }
      } else {
        setErrorMsg('Network just ghosted us. Try again?');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-[calc(100vh-72px)]">
      {/* Mobile-only compact banner (visible on screens < lg) */}
      <div className="relative overflow-hidden lg:hidden bg-[#E9E3FF] p-5 sm:p-8 flex items-center gap-4 border-b border-[#E7E5F0]">
        <GrainOverlay />
        <div className="relative z-10 shrink-0">
          <CleoAvatar size={48} />
        </div>
        <div className="relative z-10 bg-white border border-[#E7E5F0] bubble-in px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#1C1A33] shadow-xs">
          Make an account and drop your first chat.
        </div>
      </div>

      {/* Desktop Left Column: Lilac Panel with Cleo Avatar (96) and Speech Bubbles */}
      <div className="relative overflow-hidden hidden lg:flex lg:col-span-5 bg-[#E9E3FF] p-8 sm:p-12 lg:p-16 flex-col items-start justify-center gap-6">
        <GrainOverlay />
        <div className="relative z-10 flex flex-col items-start gap-6">
          <CleoAvatar size={96} />
          <div className="flex flex-col gap-3 max-w-[360px]">
            <div className="bg-white border border-[#E7E5F0] bubble-in p-4 text-base font-semibold text-[#1C1A33] shadow-sm">
              Hi, I'm Cleo.
            </div>
            <div className="bg-white border border-[#E7E5F0] bubble-in p-4 text-sm text-[#1C1A33] leading-relaxed shadow-sm">
              Sign up to see what actually changed across your chat.
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Centered Form (Mobile-first padding) */}
      <div className="lg:col-span-7 bg-white p-5 sm:p-10 lg:p-16 flex items-center justify-center">
        <div className="w-full max-w-[400px]">
          <h1 className="text-[28px] sm:text-[34px] md:text-[36px] font-heading font-bold text-[#1C1A33]">
            Create an account
          </h1>
          <p className="text-sm sm:text-base text-[#5A5873] mt-1.5 sm:mt-2">
            Your reports are saved to your account until you delete them.
          </p>

          {errorMsg && (
            <div className="mt-4 p-3.5 bg-[#FFE5D6] border border-[#CF3A26]/30 text-[#B42318] text-sm font-medium rounded-xl">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4 sm:gap-5 mt-6">
            <div>
              <label className="block text-sm font-semibold text-[#1C1A33] mb-1.5" htmlFor="signup-email">
                Email
              </label>
              <input
                id="signup-email"
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[48px] px-4 py-2.5 text-base text-[#1C1A33] border border-[#E7E5F0] rounded-xl bg-white focus-visible:ring-2 focus-visible:ring-[#1C1A33]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-semibold text-[#1C1A33]" htmlFor="signup-password">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-xs text-[#5A5873] hover:text-[#1C1A33] font-medium p-1"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full min-h-[48px] px-4 py-2.5 text-base text-[#1C1A33] border border-[#E7E5F0] rounded-xl bg-white focus-visible:ring-2 focus-visible:ring-[#1C1A33]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-chunky-coral mt-2 min-h-[48px] w-full px-6 py-3 bg-[#CF3A26] hover:bg-[#B32F1D] text-white font-semibold text-base rounded-full transition-colors duration-150 flex items-center justify-center disabled:opacity-50"
            >
              {isSubmitting ? 'Creating account…' : 'Sign up'}
            </button>
          </form>

          <p className="text-sm text-[#5A5873] mt-6 text-center">
            Already have an account?{' '}
            <Link to="/login" className="text-[#1C1A33] font-semibold underline underline-offset-4 hover:text-[#CF3A26]">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};