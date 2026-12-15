import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout';
import FormField from '../components/auth/FormField';
import PasswordField from '../components/auth/PasswordField';
import { loginUser, googleLogin, getPregnancyProfile } from '../api/auth';
import { GoogleLogin } from '@react-oauth/google';
import { ArrowRight, Loader2, Sparkles, AlertCircle, Info } from 'lucide-react';

export default function LoginPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false,
  });

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverNotice, setServerNotice] = useState(null);

  const validate = () => {
    const newErrors = {};

    if (!formData.email.trim()) {
      newErrors.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = 'Please enter a valid email address.';
    }

    if (!formData.password) {
      newErrors.password = 'Please enter your password.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
    if (serverNotice) {
      setServerNotice(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setServerNotice(null);

    const result = await loginUser({
      email: formData.email,
      password: formData.password,
      rememberMe: formData.rememberMe,
    });

    setIsSubmitting(false);

    if (result.isBackendUnavailable) {
      setServerNotice({
        type: 'error',
        title: 'Backend Connection Issue',
        message: result.message,
      });
    } else if (!result.success) {
      setServerNotice({
        type: 'error',
        title: 'Unable to sign in',
        message: result.message || 'Please check your credentials and try again.',
      });
    } else {
      // Successful login from backend
      const user = result.data?.user;
      const token = result.data?.token;
      setServerNotice({
        type: 'success',
        title: `Welcome back, ${user?.name || 'lovely'}! 💗`,
        message: 'You are now signed into your private, gentle space.',
      });
      if (token) {
        localStorage.setItem('baikology_token', token);
        localStorage.setItem('baikology_user', JSON.stringify(user));
      }

      let targetRoute = '/journey';
      if (user?.role === 'partner') {
        targetRoute = '/partner-dashboard';
      } else {
        const lastJourney = localStorage.getItem('baikology_last_journey');
        if (lastJourney === 'pregnancy' && token) {
          const pregRes = await getPregnancyProfile(token);
          const pregProfile = pregRes.data?.data ?? pregRes.data;
          if (pregRes.success && pregProfile?.isCompleted) {
            targetRoute = '/pregnancy-dashboard';
          } else if (user?.isOnboardingCompleted) {
            targetRoute = '/dashboard';
          }
        } else if (user?.isOnboardingCompleted) {
          targetRoute = '/dashboard';
        } else if (token) {
          const pregRes = await getPregnancyProfile(token);
          const pregProfile = pregRes.data?.data ?? pregRes.data;
          if (pregRes.success && pregProfile?.isCompleted) {
            targetRoute = '/pregnancy-dashboard';
          }
        }
      }

      setTimeout(() => {
        navigate(targetRoute);
      }, 700);
    }
  };

const handleGoogleSuccess = async (credentialResponse) => {
  if (!credentialResponse?.credential) {
    setServerNotice({
      type: 'error',
      title: 'Google Sign-In Failed',
      message: 'Google did not return a valid credential. Please try again.',
    });
    return;
  }

  setIsSubmitting(true);
  setServerNotice(null);

  try {
    const result = await googleLogin(credentialResponse.credential);

    if (!result.success) {
      setServerNotice({
        type: 'error',
        title: 'Google Sign-In Failed',
        message: result.message || 'Unable to sign in with Google.',
      });
      return;
    }

    const user = result.data?.user;
    const token = result.data?.token;

    if (!user || !token) {
      setServerNotice({
        type: 'error',
        title: 'Authentication Error',
        message: 'The server returned an incomplete login response.',
      });
      return;
    }

    localStorage.setItem('baikology_token', token);
    localStorage.setItem('baikology_user', JSON.stringify(user));

    // Incomplete Google profile: collect age and preferred name.
    if (user.role === 'girl' && !user.age) {
      navigate('/register', {
        state: { completeGoogleProfile: true },
      });
      return;
    }

    let targetRoute = '/journey';

    if (user.role === 'partner') {
      targetRoute = '/partner-dashboard';
    } else {
      const lastJourney = localStorage.getItem('baikology_last_journey');

      if (lastJourney === 'pregnancy') {
        const pregRes = await getPregnancyProfile(token);
        const pregProfile = pregRes.data?.data ?? pregRes.data;

        if (pregRes.success && pregProfile?.isCompleted) {
          targetRoute = '/pregnancy-dashboard';
        } else if (user.isOnboardingCompleted) {
          targetRoute = '/dashboard';
        }
      } else if (user.isOnboardingCompleted) {
        targetRoute = '/dashboard';
      } else {
        const pregRes = await getPregnancyProfile(token);
        const pregProfile = pregRes.data?.data ?? pregRes.data;

        if (pregRes.success && pregProfile?.isCompleted) {
          targetRoute = '/pregnancy-dashboard';
        }
      }
    }

    navigate(targetRoute);
  } catch (error) {
    setServerNotice({
      type: 'error',
      title: 'Google Sign-In Failed',
      message: 'Something went wrong. Please try again.',
    });
  } finally {
    setIsSubmitting(false);
  }
};

const handleGoogleError = () => {
  setServerNotice({
    type: 'error',
    title: 'Google Sign-In Failed',
    message: 'Unable to connect to Google. Please try again.',
  });
};


  return (
    <AuthLayout
      leftEyebrow="YOUR LITTLE CORNER OF CARE 🌷"
      leftHeadline="Hey, lovely. You're home."
      leftSupportingText="Your cycle, your feelings, your questions — let's pick up right where you left off."
      leftIllustration={
        <div className="w-full journeyoverflow-hidden shadow-xs">
          <img
            src="/joyful_duo.png"
            alt="Women across different stages of life supported by Baikology"
            className="w-full h-auto block object-contain"
          />
        </div>
      }
      // leftTagline="The Science of being 'her'."
      reassuranceText="Your personal health journey deserves privacy."
    >
      <div>
        {/* Card Header */}
        <div className="text-center sm:text-left mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#829477]/15 border border-[#829477]/30 text-[11px] font-bold font-['Plus_Jakarta_Sans',sans-serif] text-[var(--text-primary)] uppercase tracking-wider mb-3">
            <Sparkles className="w-3 h-3 text-[#829477]" />
            Member Sign In
          </div>
          <h2 className="text-2xl sm:text-[28px] font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight leading-tight">
            Welcome back 💗
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] font-['Nunito_Sans',sans-serif] mt-1.5">
            Let&apos;s make a little space for you.
          </p>
        </div>

        {/* Server Notice Banner */}
        {serverNotice && (
          <div
            className={`p-4 rounded-[16px] mb-5 text-xs border leading-relaxed animate-in fade-in duration-200 font-['Nunito_Sans',sans-serif] ${
              serverNotice.type === 'info'
                ? 'bg-[#B9A8C9]/15 border-[#B9A8C9]/45 text-[var(--text-primary)]'
                : serverNotice.type === 'error'
                ? 'bg-[#C77F62]/15 border-[#C77F62]/45 text-[var(--text-primary)]'
                : 'bg-[#829477]/15 border-[#829477]/45 text-[var(--text-primary)]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {serverNotice.type === 'info' ? (
                <Info className="w-4 h-4 text-[#B9A8C9] flex-shrink-0 mt-0.5" />
              ) : (
                <AlertCircle
                  className={`w-4 h-4 flex-shrink-0 mt-0.5 ${
                    serverNotice.type === 'error' ? 'text-[#C77F62]' : 'text-[#829477]'
                  }`}
                />
              )}
              <div>
                <p className="font-bold font-['Plus_Jakarta_Sans',sans-serif] mb-0.5">{serverNotice.title}</p>
                <p className="text-[var(--text-secondary)]">{serverNotice.message}</p>
              </div>
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField
            id="email"
            label="Email address"
            type="email"
            placeholder="lovely@example.com"
            value={formData.email}
            onChange={handleChange}
            error={errors.email}
            autoComplete="email"
            required
            disabled={isSubmitting}
          />

          <PasswordField
            id="password"
            label="Password"
            placeholder="Enter your password"
            value={formData.password}
            onChange={handleChange}
            error={errors.password}
            autoComplete="current-password"
            required
            disabled={isSubmitting}
          />

          {/* Remember Me & Forgot Password Row */}
          <div className="flex items-center justify-between text-xs pt-1 font-['Nunito_Sans',sans-serif]">
            <label className="flex items-center gap-2 cursor-pointer select-none text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              <input
                type="checkbox"
                name="rememberMe"
                checked={formData.rememberMe}
                onChange={handleChange}
                disabled={isSubmitting}
                className="w-4 h-4 rounded border-[var(--border-chai)] text-[#354B3B] focus:ring-[#829477]/30 focus:ring-offset-0 cursor-pointer accent-[#354B3B]"
              />
              <span className="font-medium">Remember me</span>
            </label>

            <Link
              to="/forgot-password"
              className="font-bold font-['Plus_Jakarta_Sans',sans-serif] text-[var(--text-primary)] hover:text-[#354B3B] dark:hover:text-[#E6C879] hover:underline underline-offset-2 transition-colors"
            >
              Forgot password?
            </Link>
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 px-6 rounded-[16px] text-sm font-semibold font-['Plus_Jakarta_Sans',sans-serif] text-[#F7F1E6] bg-[#354B3B] hover:bg-[#2a3c2f] hover:shadow-md active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#E6C879]" />
                  <span>Checking your space...</span>
                </>
              ) : (
                <>
                  <span>Log in</span>
                  <ArrowRight className="w-4 h-4 text-[#E6C879]" />
                </>
              )}
            </button>
          </div>
        </form>

{/* Google Sign-In */}
<div className="mt-5 space-y-3">
  <div className="flex items-center gap-3">
    <div className="flex-1 h-px bg-[var(--border-chai)]" />
    <span className="text-xs text-[var(--text-secondary)]">
      OR CONTINUE WITH
    </span>
    <div className="flex-1 h-px bg-[var(--border-chai)]" />
  </div>

  <div className="flex justify-center">
    <GoogleLogin
      onSuccess={handleGoogleSuccess}
      onError={handleGoogleError}
      theme="outline"
      size="large"
      shape="pill"
      text="continue_with"
      width="320"
    />
  </div>
</div>


        {/* Footer Navigation Link */}
        <div className="text-center mt-6 pt-5 border-t border-[var(--border-chai)]/70 text-xs sm:text-sm text-[var(--text-secondary)] font-['Nunito_Sans',sans-serif]">
          <span>New to Baikology? </span>
          <Link
            to="/register"
            className="font-bold font-['Plus_Jakarta_Sans',sans-serif] text-[var(--text-primary)] hover:text-[#354B3B] dark:hover:text-[#E6C879] hover:underline underline-offset-4 transition-colors"
          >
            Create your little space 🌸
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
