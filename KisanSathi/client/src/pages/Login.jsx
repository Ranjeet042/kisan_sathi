import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { login as loginApi } from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../lib/apiError.js';
import AuthDivider from '../components/AuthDivider.jsx';
import FormError from '../components/FormError.jsx';
import GoogleAuthButton from '../components/GoogleAuthButton.jsx';
import SubmitButton from '../components/SubmitButton.jsx';
import {
  Sprout, Phone, Lock, Eye, EyeOff, ArrowRight,
  Shield, CloudSun, Leaf, Check
} from 'lucide-react';

export default function Login() {
  const { t } = useTranslation();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { token, user } = await loginApi({ phone, password });
      login(token, user);
      navigate(location.state?.from?.pathname || '/dashboard', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, t('auth.loginError')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50 to-blue-50">
      <div className="flex min-h-screen">
        {/* Left Side - Branding Panel */}
        <motion.div 
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
          className="hidden lg:flex lg:w-[42%] flex-col justify-center bg-gradient-to-br from-emerald-600 via-emerald-700 to-blue-800 p-10 text-white relative overflow-hidden"
        >
          {/* Background Image */}
          <img
            src="https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=1200&q=80"
            alt="Farmer using smartphone in field"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-900/70 via-emerald-800/65 to-blue-900/70" />
          
          {/* Decorative Elements */}
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute -top-40 -right-40 h-96 w-96 rounded-full bg-emerald-400/20 animate-pulse blur-3xl" />
            <div className="absolute top-60 -left-20 h-72 w-72 rounded-full bg-blue-400/20 animate-pulse blur-3xl" />
            <div className="absolute bottom-20 right-1/4 h-64 w-64 rounded-full bg-sky-400/20 animate-pulse blur-3xl" />
          </div>

          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
                <Sprout className="h-6 w-6" />
              </div>
              <span className="font-display text-xl font-bold">{t('app.name')}</span>
            </div>
            
            <h2 className="font-display text-4xl font-black leading-tight mb-4 drop-shadow-lg">
              {t('login.welcomeBack')}
            </h2>
            <p className="text-lg font-semibold text-white/95 mb-8 drop-shadow-md">
              {t('login.welcomeBackDesc')}
            </p>

            <div className="space-y-3">
              {[
                { icon: CloudSun, text: t('login.featureWeather') },
                { icon: Leaf, text: t('login.featureCrops') },
                { icon: Shield, text: t('login.featureSchemes') },
              ].map((feature, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-center gap-3 text-white font-semibold text-base drop-shadow-sm"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/20 backdrop-blur-sm">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <span>{feature.text}</span>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="relative z-10 mt-8">
            <p className="text-xs text-white/50">© {new Date().getFullYear()} {t('app.name')}</p>
          </div>
        </motion.div>

        {/* Right Side - Login Form */}
        <div className="flex-1 flex items-center justify-center p-6 sm:p-8 lg:p-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="w-full max-w-md"
          >
            {/* Mobile Logo */}
            <div className="lg:hidden flex items-center gap-3 mb-6 justify-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white">
                <Sprout className="h-6 w-6" />
              </div>
              <span className="font-display text-xl font-bold text-slate-800">{t('app.name')}</span>
            </div>

            <div className="rounded-2xl bg-white/80 backdrop-blur-xl p-6 sm:p-8 shadow-2xl border border-white/50">
              <div className="text-center mb-6">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mb-2">
                  {t('auth.loginCta')}
                </h1>
                <p className="text-sm text-slate-600">{t('app.tagline')}</p>
              </div>

              <form className="space-y-4" onSubmit={onSubmit}>
                {/* Phone */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                >
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    {t('auth.phone')} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input
                      className="w-full rounded-xl border border-slate-300 pl-12 pr-4 py-2.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                      minLength={8}
                      maxLength={15}
                      placeholder="9876543210"
                    />
                  </div>
                </motion.div>

                {/* Password */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-slate-700">
                      {t('auth.password')} <span className="text-red-500">*</span>
                    </label>
                    <Link to="/forgot-password" className="text-xs font-medium text-emerald-600 hover:text-emerald-700 transition-colors">
                      {t('auth.forgotPassword') || 'Password bhool gaye?'}
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input
                      className="w-full rounded-xl border border-slate-300 pl-12 pr-12 py-2.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                      placeholder={t('login.passwordPlaceholder')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </motion.div>

                {/* Remember Me */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="checkbox"
                    id="remember"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <label htmlFor="remember" className="text-sm text-slate-600">
                    {t('login.rememberMe')}
                  </label>
                </motion.div>

                <FormError message={error} />

                {/* Submit Button */}
                <SubmitButton
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="group w-full rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-6 py-3 font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                  loading={loading}
                  loadingLabel={t('common.loading')}
                >
                  {t('auth.loginCta')}
                  <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                </SubmitButton>
              </form>

              <AuthDivider label={t('login.newToKisanSathi')} className="my-5" />

              {/* Create Account Button */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
              >
                <Link
                  to="/register"
                  className="block w-full rounded-xl border-2 border-emerald-500 px-6 py-3 font-semibold text-emerald-600 text-center transition-all hover:bg-emerald-50 hover:border-emerald-600"
                >
                  {t('auth.registerCta')}
                </Link>
              </motion.div>

              {/* Google Button */}
              <GoogleAuthButton
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.55 }}
                className="w-full rounded-xl border-2 border-slate-200 px-6 py-3"
              />

              {/* Benefits Section */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                className="mt-6 pt-5 border-t border-slate-200"
              >
                <p className="text-sm font-medium text-slate-700 mb-3 text-center">{t('login.benefitsTitle')}</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { text: t('login.benefitAI') },
                    { text: t('login.benefitWeather') },
                    { text: t('login.benefitDisease') },
                    { text: t('login.benefitSchemes') },
                  ].map((benefit, index) => (
                    <div key={index} className="flex items-center gap-2 text-xs text-slate-600">
                      <Check className="h-3.5 w-3.5 text-emerald-500 flex-shrink-0" />
                      <span>{benefit.text}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
