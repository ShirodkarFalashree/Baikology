
import { Link, useNavigate, useLocation } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout';
import FormField from '../components/auth/FormField';
import PasswordField from '../components/auth/PasswordField';
import PasswordStrength from '../components/auth/PasswordStrength';
import {
  registerUser,
  googleLogin,
  completeGoogleProfile,
} from '../api/auth';
import { GoogleLogin } from '@react-oauth/google';
import { ArrowRight, Loader2, Sparkles, AlertCircle, Info, Heart } from 'lucide-react';
import React, { useState, useEffect } from 'react';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [role, setRole] = useState('girl'); // 'girl' | 'partner'
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    age: '',
    girlIdentifier: '',
    password: '',
    confirmPassword: '',
    agreeTerms: false,
  });
  const location = useLocation();
  const selectedLifeStage = location.state?.lifeStage || '';
  const [googleProfile, setGoogleProfile] = useState(null);
  useEffect(() => {
  if (!location.state?.completeGoogleProfile) return;

  const storedUser = localStorage.getItem('baikology_user');

  if (!storedUser) return;

  try {
    const user = JSON.parse(storedUser);

    setGoogleProfile({
      name: user.name || '',
      email: user.email || '',
    });
  } catch {
    localStorage.removeItem('baikology_user');
  }
}, [location.state]);
const [googleAge, setGoogleAge] = useState('');
const [googleProfileError, setGoogleProfileError] = useState('');


  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverNotice, setServerNotice] = useState(null);

  const validate = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Please tell us what to call you (first or preferred name).';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = 'Please enter a valid email address.';
    }

    if (role === 'girl') {
      const ageNum = Number(formData.age);
      if (!formData.age || isNaN(ageNum) || ageNum < 13 || ageNum > 120) {
        newErrors.age = 'Please enter a valid age (13 or older).';
      }
    }

    if (role === 'partner') {
      if (!formData.girlIdentifier.trim()) {
        newErrors.girlIdentifier = "Please enter her BaiBond connection code or registered email.";
      }
    }

    if (!formData.password) {
      newErrors.password = 'Please create a password.';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password should be at least 8 characters for your security.';
    }

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password.';
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'The passwords do not match yet.';
    }

    if (!formData.agreeTerms) {
      newErrors.agreeTerms = 'Please check the box to agree to our Terms and Privacy commitments.';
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

    const result = await registerUser({
      name: formData.name.trim(),
  email: formData.email.trim(),
  password: formData.password,
  role,
  age: role === 'girl' ? Number(formData.age) : null,
  lifeStage: role === 'girl' ? selectedLifeStage : null,
  girlIdentifier: role === 'partner' ? formData.girlIdentifier.trim() : '',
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
        title: 'Unable to create account',
        message: result.message || 'Something went wrong. Please try again.',
      });
    } else {
      const user = result.data?.user;
      setServerNotice({
        type: 'success',
        title: `Welcome to Baikology, ${formData.name}! 🌸`,
        message:
          result.data?.message ||
          (role === 'partner'
            ? 'Your partner account is ready and your connection request has been sent!'
            : 'Your account has been created successfully. Taking you to your journey...'),
      });
      if (result.data?.token) {
        localStorage.setItem('baikology_token', result.data.token);
        localStorage.setItem(
          'baikology_user',
          JSON.stringify(
            user || {
              name: formData.name,
              email: formData.email,
              role,
              isOnboardingCompleted: role === 'partner',
            }
          )
        );
      }

      setTimeout(() => {
        if (role === 'partner') {
          navigate('/partner-dashboard');
        } else {
          navigate('/journey');
        }
      }, 700);
    }
  };
  const handleGoogleSuccess = async (credentialResponse) => {
  if (!credentialResponse?.credential) {
    setServerNotice({
      type: 'error',
      title: 'Google Sign-Up Failed',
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
        title: 'Unable to continue with Google',
        message: result.message || 'Please try again.',
      });
      return;
    }

    const user = result.data?.user;
    const token = result.data?.token;

    if (!user || !token) {
      setServerNotice({
        type: 'error',
        title: 'Authentication Error',
        message: 'The server returned an incomplete response.',
      });
      return;
    }

    localStorage.setItem('baikology_token', token);
    localStorage.setItem('baikology_user', JSON.stringify(user));

    // Existing Google account with age already completed
    if (user.age) {
      const targetRoute = user.role === 'partner'
        ? '/partner-dashboard'
        : user.isOnboardingCompleted
          ? '/dashboard'
          : '/journey';

      navigate(targetRoute);
      return;
    }

    // New or incomplete Google account
    setGoogleProfile({
      name: user.name || '',
      email: user.email || '',
    });

  } catch (error) {
    setServerNotice({
      type: 'error',
      title: 'Google Sign-Up Failed',
      message: 'Something went wrong. Please try again.',
    });
  } finally {
    setIsSubmitting(false);
  }
};
const handleGoogleProfileSubmit = async (e) => {
  e.preventDefault();
  setGoogleProfileError('');

  const age = Number(googleAge);

  if (!googleProfile.name.trim()) {
    setGoogleProfileError('Please enter your name.');
    return;
  }

  if (!googleAge || !Number.isInteger(age) || age < 13 || age > 120) {
    setGoogleProfileError('Please enter a valid age between 13 and 120.');
    return;
  }

  setIsSubmitting(true);

  try {
    const token = localStorage.getItem('baikology_token');

    const result = await completeGoogleProfile(
      { name: googleProfile.name.trim(), age },
      token
    );

    if (!result.success) {
      setGoogleProfileError(result.message || 'Unable to save your profile.');
      return;
    }

    const updatedUser = result.data?.user;

    if (updatedUser) {
      localStorage.setItem('baikology_user', JSON.stringify(updatedUser));
    }

    setServerNotice({
      type: 'success',
      title: 'Your profile is ready!',
      message: 'Taking you to your Baikology journey...',
    });

    setTimeout(() => navigate('/journey'), 700);
  } catch (error) {
    setGoogleProfileError('Something went wrong. Please try again.');
  } finally {
    setIsSubmitting(false);
  }
};

const handleGoogleError = () => {
  setServerNotice({
    type: 'error',
    title: 'Google Sign-Up Failed',
    message: 'Unable to connect to Google. Please try again.',
  });
};

  return (
    <AuthLayout
        leftEyebrow="A LITTLE SPACE, JUST FOR YOU ✨"
      leftHeadline="Let's start with you."
      leftSupportingText="No pressure to have it all figured out. We'll take things one little step at a time."
      leftIllustration={
        <div className="w-full overflow-hidden shadow-xs">
          <img
            src="/joyful_trio.png"
            alt="Women across different stages of life supported by Baikology"
            className="w-full h-auto block object-contain"
          />
        </div>
      }
      // leftTagline="The Science of being 'her'."
      reassuranceText="Your health is personal. We treat it that way."
    >
      <div>
        {/* Card Header */}
        <div className="text-center sm:text-left mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#829477]/15 border border-[#829477]/30 text-[11px] font-bold font-['Plus_Jakarta_Sans',sans-serif] text-[var(--text-primary)] uppercase tracking-wider mb-3">
            <Sparkles className="w-3 h-3 text-[#829477]" />
            New Account
          </div>
          <h2 className="text-2xl sm:text-[28px] font-semibold text-[var(--text-primary)] font-['Fraunces',serif] tracking-tight leading-tight">
            Create your Baikology account
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] font-['Nunito_Sans',sans-serif] mt-1.5">
            {role === 'partner'
              ? 'Connect through BaiBond to support her with care and privacy.'
              : 'A little clarity starts here.'}
          </p>
        </div>
        {/* Google Profile Completion */}
{googleProfile && (
  <div className="space-y-5">
    <div className="text-center sm:text-left">
      <h3 className="text-xl font-semibold text-[var(--text-primary)]">
        One last step 🌸
      </h3>
      <p className="text-sm text-[var(--text-secondary)] mt-1">
        Let's complete your profile before starting your Baikology journey.
      </p>
    </div>

    {googleProfileError && (
      <div className="p-3 rounded-xl bg-[#C77F62]/15 text-sm text-[var(--text-primary)]">
        {googleProfileError}
      </div>
    )}

    <form onSubmit={handleGoogleProfileSubmit} className="space-y-4">
      <div>
        <label className="block text-xs font-semibold mb-1.5">
          First or preferred name
        </label>
        <input
          type="text"
          value={googleProfile.name}
          onChange={(e) =>
            setGoogleProfile((prev) => ({
              ...prev,
              name: e.target.value,
            }))
          }
          disabled={isSubmitting}
          className="w-full rounded-xl border border-[var(--border-chai)] bg-transparent px-4 py-3 text-sm outline-none focus:border-[#829477]"
          placeholder="What should we call you?"
          required
        />
      </div>

      <div>
        <label className="block text-xs font-semibold mb-1.5">
          Verified email address
        </label>
        <input
          type="email"
          value={googleProfile.email}
          readOnly
          className="w-full rounded-xl border border-[var(--border-chai)] bg-[var(--bg-canvas)] px-4 py-3 text-sm opacity-75 cursor-not-allowed"
        />
        <p className="text-[11px] text-[var(--text-secondary)] mt-1">
          Your email is verified through Google and cannot be changed here.
        </p>
      </div>

      <div>
        <label className="block text-xs font-semibold mb-1.5">
          Your age
        </label>
        <input
          type="number"
          min="13"
          max="120"
          value={googleAge}
          onChange={(e) => setGoogleAge(e.target.value)}
          disabled={isSubmitting}
          className="w-full rounded-xl border border-[var(--border-chai)] bg-transparent px-4 py-3 text-sm outline-none focus:border-[#829477]"
          placeholder="e.g. 22"
          required
        />
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full py-3.5 px-6 rounded-[16px] text-sm font-semibold text-[#F7F1E6] bg-[#354B3B] hover:bg-[#2a3c2f] disabled:opacity-60 transition-all flex items-center justify-center gap-2"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Saving your profile...
          </>
        ) : (
          <>
            Complete my profile
            <ArrowRight className="w-4 h-4 text-[#E6C879]" />
          </>
        )}
      </button>
    </form>
  </div>
)}
{!googleProfile && (
  <>
        {/* Role Selector: Girl vs Partner */}
        <div className="grid grid-cols-2 gap-2 p-1.5 rounded-[16px] bg-[var(--bg-canvas)] border border-[var(--border-chai)] mb-5">
          <button
            type="button"
            onClick={() => {
              setRole('girl');
              setErrors({});
              setServerNotice(null);
            }}
            className={`py-2.5 px-3 rounded-[12px] text-xs font-semibold font-['Plus_Jakarta_Sans',sans-serif] transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              role === 'girl'
                ? 'bg-[#354B3B] text-[#F7F1E6] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span>🌸</span>
            <span>Register as a Girl</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('partner');
              setErrors({});
              setServerNotice(null);
            }}
            className={`py-2.5 px-3 rounded-[12px] text-xs font-semibold font-['Plus_Jakarta_Sans',sans-serif] transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              role === 'partner'
                ? 'bg-[#354B3B] text-[#F7F1E6] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${role === 'partner' ? 'text-[#E6C879]' : 'text-[#B9A8C9]'}`} />
            <span>Register as a Partner</span>
          </button>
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
            id="name"
            label="First or preferred name"
            placeholder="What should we call you?"
            value={formData.name}
            onChange={handleChange}
            error={errors.name}
            autoComplete="given-name"
            required
            disabled={isSubmitting}
          />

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

          {role === 'girl' ? (
            <FormField
              id="age"
              label="Your age"
              type="number"
              placeholder="e.g., 22"
              value={formData.age}
              onChange={handleChange}
              error={errors.age}
              required
              disabled={isSubmitting}
            />
          ) : (
            <div className="space-y-1">
              <FormField
                id="girlIdentifier"
                label="Her BaiBond code or registered email"
                type="text"
                placeholder="e.g., BAI-7X9K2M or her@email.com"
                value={formData.girlIdentifier}
                onChange={handleChange}
                error={errors.girlIdentifier}
                required
                disabled={isSubmitting}
              />
              <p className="text-[11px] text-[var(--text-secondary)] font-['Nunito_Sans',sans-serif] pl-1">
                We&apos;ll send her a connection request. You&apos;ll only see what she explicitly chooses to share.
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <PasswordField
              id="password"
              label="Create password"
              placeholder="At least 8 characters"
              value={formData.password}
              onChange={handleChange}
              error={errors.password}
              autoComplete="new-password"
              required
              disabled={isSubmitting}
            />
            <PasswordStrength password={formData.password} />
          </div>

          <PasswordField
            id="confirmPassword"
            label="Confirm password"
            placeholder="Type your password once more"
            value={formData.confirmPassword}
            onChange={handleChange}
            error={errors.confirmPassword}
            autoComplete="new-password"
            required
            disabled={isSubmitting}
          />

          {/* Terms & Privacy Agreement Checkbox */}
          <div className="pt-1">
            <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] font-['Nunito_Sans',sans-serif]">
              <input
                id="agreeTerms"
                type="checkbox"
                name="agreeTerms"
                checked={formData.agreeTerms}
                onChange={handleChange}
                disabled={isSubmitting}
                className="mt-1 w-4 h-4 rounded border-[var(--border-chai)] text-[#354B3B] focus:ring-[#829477]/30 focus:ring-offset-0 cursor-pointer accent-[#354B3B] flex-shrink-0"
              />
              <label htmlFor="agreeTerms" className="leading-snug cursor-pointer select-none">
                I agree to Baikology's{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    alert('Baikology Terms & Privacy: We commit to zero data-brokerage, strict privacy, and full autonomy over your personal health notes.');
                  }}
                  className="font-bold font-['Plus_Jakarta_Sans',sans-serif] text-[var(--text-primary)] hover:text-[#354B3B] dark:hover:text-[#E6C879] hover:underline inline cursor-pointer"
                >
                  Privacy Commitments
                </button>{' '}
                and understand that content is educational.
              </label>
            </div>
            {errors.agreeTerms && (
              <p className="text-xs text-[#C77F62] font-medium flex items-center gap-1.5 mt-1.5 font-['Nunito_Sans',sans-serif]">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{errors.agreeTerms}</span>
              </p>
            )}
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
                  <span>Creating your space...</span>
                </>
              ) : (
                <>
                  <span>Create my account</span>
                  <ArrowRight className="w-4 h-4 text-[#E6C879]" />
                </>
              )}
            </button>
          </div>
        </form>
        {/* Google Sign-Up - Girl Accounts Only */}
{role === 'girl' && (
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
        text="signup_with"
        width="320"
      />
    </div>
  </div>
)}

        {/* Footer Navigation Link */}
        <div className="text-center mt-6 pt-5 border-t border-[var(--border-chai)]/70 text-xs sm:text-sm text-[var(--text-secondary)] font-['Nunito_Sans',sans-serif]">
          <span>Already have an account? </span>
          <Link
            to="/login"
            className="font-bold font-['Plus_Jakarta_Sans',sans-serif] text-[var(--text-primary)] hover:text-[#354B3B] dark:hover:text-[#E6C879] hover:underline underline-offset-4 transition-colors"
          >
            Log in here
          </Link>
        </div>
         </>
      )}
      </div>
     
    </AuthLayout>
  );
}
    
