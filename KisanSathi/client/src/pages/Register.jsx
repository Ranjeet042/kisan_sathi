import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { register as registerApi, sendRegistrationOTP, getGoogleAuthUrl } from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ICAR_SOIL_TYPES } from '../lib/icarSoilTypes.js';
import {
  Sprout, User, Phone, Mail, Lock, Eye, EyeOff, MapPin,
  Droplets, Wheat, Check, AlertCircle, ArrowRight, Shield,
  Users, Award, Zap, Leaf, CloudSun, RefreshCw
} from 'lucide-react';

export default function Register() {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    name: '', phone: '', email: '', password: '', language: 'en',
    district: '', state: '', soilType: 'unknown', areaHectares: '', otp: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpMessage, setOtpMessage] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleGoogleAuth = () => {
    window.location.href = getGoogleAuthUrl();
  };

  const getPasswordStrength = (password) => {
    if (!password) return { strength: 0, label: '' };
    let strength = 0;
    if (password.length >= 6) strength++;
    if (password.length >= 8) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;
    
    const labels = ['', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];
    return { strength, label: labels[strength] };
  };

  const passwordStrength = getPasswordStrength(form.password);

  const handleSendOTP = async () => {
    if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setError('Please enter a valid email address');
      return;
    }
    
    setSendingOtp(true);
    setError('');
    setOtpMessage('');
    try {
      const response = await sendRegistrationOTP({ email: form.email });
      setOtpSent(true);
      setOtpMessage('OTP sent to your email');
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Failed to send OTP');
    } finally {
      setSendingOtp(false);
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    // Require OTP verification before registration
    if (!otpSent || !form.otp) {
      setError('Please verify your email with OTP before registering');
      return;
    }
    
    setLoading(true);
    try {
      const payload = {
        name: form.name,
        phone: form.phone,
        email: form.email || undefined,
        password: form.password,
        language: form.language,
        otp: form.otp,
        farm: {
          district: form.district || undefined,
          state: form.state || undefined,
          soilType: form.soilType,
          areaHectares: form.areaHectares ? Number(form.areaHectares) : undefined,
        },
      };
      const { token, user } = await registerApi(payload);
      login(token, user);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err?.response?.data?.error?.message || t('auth.registerError'));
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
          className="hidden lg:flex lg:w-[45%] flex-col justify-center bg-gradient-to-br from-emerald-600 via-emerald-700 to-blue-800 p-12 text-white relative overflow-hidden"
        >
          {/* Background Image */}
          <div className="absolute inset-0">
            <img
              src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80"
              alt="Green agricultural field with tractor"
              className="h-full w-full object-cover animate-[pulse_8s_ease-in-out_infinite]"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-900/50 via-emerald-800/45 to-blue-900/50" />
            {/* Vignette effect */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/20" />
          </div>

          {/* Decorative Elements */}
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute -top-40 -right-40 h-96 w-96 rounded-full bg-emerald-400/20 animate-pulse blur-3xl" />
            <div className="absolute top-60 -left-20 h-72 w-72 rounded-full bg-blue-400/20 animate-pulse blur-3xl" />
            <div className="absolute bottom-20 right-1/4 h-64 w-64 rounded-full bg-sky-400/20 animate-pulse blur-3xl" />
          </div>

          <div className="relative z-10 flex flex-col justify-center h-full">
            <div className="flex items-center gap-3 mb-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
                <Sprout className="h-7 w-7" />
              </div>
              <span className="font-display text-2xl font-bold">{t('app.name')}</span>
            </div>
            
            <h2 className="font-display text-4xl font-bold leading-tight mb-4">
              {t('register.welcomeTitle')}
            </h2>
            <p className="text-lg text-white/90 mb-8">
              {t('register.welcomeDesc')}
            </p>

            <div className="space-y-4">
              {[
                { icon: CloudSun, text: t('register.featureWeather') },
                { icon: Leaf, text: t('register.featureCrops') },
                { icon: Shield, text: t('register.featureSchemes') },
              ].map((feature, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-center gap-3 text-white/90"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <span>{feature.text}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Right Side - Registration Form */}
        <div className="flex-1 flex items-center justify-center p-6 sm:p-8 lg:p-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="w-full max-w-lg"
          >
            {/* Mobile Logo */}
            <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white">
                <Sprout className="h-7 w-7" />
              </div>
              <span className="font-display text-2xl font-bold text-slate-800">{t('app.name')}</span>
            </div>

            <div className="rounded-3xl bg-white/80 backdrop-blur-xl p-8 shadow-2xl border border-white/50">
              <div className="text-center mb-8">
                <h1 className="font-display text-3xl font-bold text-slate-900 mb-2">
                  {t('auth.registerCta')}
                </h1>
                <p className="text-sm text-slate-600">{t('app.tagline')}</p>
              </div>

              <form className="space-y-5" onSubmit={onSubmit}>
                {/* Name */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                >
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    {t('auth.name')} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input
                      className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                      value={form.name}
                      onChange={set('name')}
                      required
                      minLength={2}
                      placeholder={t('register.namePlaceholder')}
                    />
                  </div>
                </motion.div>

                {/* Phone and Password */}
                <div className="grid grid-cols-2 gap-4">
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                  >
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      {t('auth.phone')} <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                      <input
                        className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                        value={form.phone}
                        onChange={set('phone')}
                        required
                        minLength={8}
                        maxLength={15}
                        placeholder={t('register.phonePlaceholder')}
                      />
                    </div>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                  >
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      {t('auth.password')} <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                      <input
                        className="w-full rounded-2xl border border-slate-300 pl-12 pr-12 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                        type={showPassword ? 'text' : 'password'}
                        value={form.password}
                      onChange={set('password')}
                      required
                      minLength={6}
                      placeholder={t('register.passwordPlaceholder')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                    {/* Password Strength Indicator */}
                    {form.password && (
                      <div className="mt-2">
                        <div className="flex gap-1 mb-1">
                          {[1, 2, 3, 4, 5].map((level) => (
                            <div
                              key={level}
                              className={`h-1 flex-1 rounded-full transition-all ${
                                level <= passwordStrength.strength
                                  ? passwordStrength.strength <= 2
                                    ? 'bg-red-500'
                                    : passwordStrength.strength <= 3
                                    ? 'bg-yellow-500'
                                    : 'bg-emerald-500'
                                  : 'bg-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-xs text-slate-500">{passwordStrength.label}</p>
                      </div>
                    )}
                  </motion.div>
                </div>

                {/* Email */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 }}
                >
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Email <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input
                      className="w-full rounded-2xl border border-slate-300 pl-12 pr-32 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                      type="email"
                      value={form.email}
                      onChange={set('email')}
                      required
                      placeholder="example@gmail.com"
                      disabled={otpSent}
                    />
                    <button
                      type="button"
                      onClick={handleSendOTP}
                      disabled={sendingOtp || otpSent}
                      className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-1"
                    >
                      {sendingOtp ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : otpSent ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        'Send OTP'
                      )}
                    </button>
                  </div>
                  {otpMessage && (
                    <p className="mt-1 text-xs text-emerald-600">{otpMessage}</p>
                  )}
                </motion.div>

                {/* OTP Verification */}
                {otpSent && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.26 }}
                  >
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Enter OTP <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                      <input
                        className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                        type="text"
                        value={form.otp}
                        onChange={set('otp')}
                        required
                        maxLength={6}
                        placeholder="Enter 6-digit OTP"
                      />
                    </div>
                  </motion.div>
                )}

                {/* Language */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                >
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    {t('auth.language')} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <select
                      className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all appearance-none cursor-pointer"
                      value={form.language}
                      onChange={set('language')}
                    >
                      <option value="en">{t('languages.en')}</option>
                      <option value="hi">{t('languages.hi')}</option>
                      <option value="pa">{t('languages.pa')}</option>
                      <option value="bn">{t('languages.bn')}</option>
                      <option value="ta">{t('languages.ta')}</option>
                      <option value="te">{t('languages.te')}</option>
                      <option value="mr">{t('languages.mr')}</option>
                      <option value="gu">{t('languages.gu')}</option>
                      <option value="kn">{t('languages.kn')}</option>
                      <option value="ml">{t('languages.ml')}</option>
                      <option value="or">{t('languages.or')}</option>
                      <option value="as">{t('languages.as')}</option>
                      <option value="ur">{t('languages.ur')}</option>
                    </select>
                    <ArrowRight className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 rotate-90 pointer-events-none" />
                  </div>
                </motion.div>

                {/* State and District */}
                <div className="grid grid-cols-2 gap-4">
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35 }}
                  >
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      {t('auth.state')} <span className="text-xs font-normal text-slate-400">({t('common.optional') || 'optional'})</span>
                    </label>
                    <div className="relative">
                      <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                      <input
                        className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                        value={form.state}
                        onChange={set('state')}
                        placeholder={t('register.statePlaceholder')}
                      />
                    </div>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                  >
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      {t('auth.district')} <span className="text-xs font-normal text-slate-400">({t('common.optional') || 'optional'})</span>
                    </label>
                    <div className="relative">
                      <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                      <input
                        className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                        value={form.district}
                        onChange={set('district')}
                        placeholder={t('register.districtPlaceholder')}
                      />
                    </div>
                  </motion.div>
                </div>

                {/* Soil Type and Farm Size */}
                <div className="grid grid-cols-2 gap-4">
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.45 }}
                  >
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      {t('auth.soilType')} <span className="text-xs font-normal text-slate-400">({t('common.optional') || 'optional'})</span>
                    </label>
                    <div className="relative">
                      <Droplets className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                      <select
                        className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all appearance-none cursor-pointer"
                        value={form.soilType}
                        onChange={set('soilType')}
                      >
                        {ICAR_SOIL_TYPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </select>
                      <ArrowRight className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 rotate-90 pointer-events-none" />
                    </div>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                  >
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      {t('auth.farmSize')} <span className="text-xs font-normal text-slate-400">({t('common.optional') || 'optional'})</span>
                    </label>
                    <div className="relative">
                      <Wheat className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                      <input
                        className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                        type="number"
                        step="0.1"
                        min="0"
                        value={form.areaHectares}
                        onChange={set('areaHectares')}
                        placeholder={t('register.farmSizePlaceholder')}
                      />
                    </div>
                  </motion.div>
                </div>

                {/* Error Message */}
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 text-sm text-red-600 bg-red-50 p-3 rounded-xl"
                  >
                    <AlertCircle className="h-5 w-5 flex-shrink-0" />
                    <span>{error}</span>
                  </motion.div>
                )}

                {/* Terms & Conditions */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.55 }}
                  className="flex items-start gap-3"
                >
                  <input
                    type="checkbox"
                    id="terms"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <label htmlFor="terms" className="text-sm text-slate-600">
                    {t('register.agreeTerms')}{' '}
                    <Link to="/privacy" className="text-emerald-600 hover:text-emerald-700 font-medium">
                      {t('register.privacyPolicy')}
                    </Link>
                  </label>
                </motion.div>

                {/* Submit Button */}
                <motion.button
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                  type="submit"
                  className="group w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-8 py-4 font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                  disabled={loading || !agreeTerms}
                >
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      {t('common.loading')}
                    </span>
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      {t('auth.registerCta')}
                      <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                    </span>
                  )}
                </motion.button>
              </form>

              {/* Divider */}
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="bg-white/80 px-4 text-slate-500">{t('register.orContinue')}</span>
                </div>
              </div>

              {/* Google Button */}
              <motion.button
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.65 }}
                type="button"
                onClick={handleGoogleAuth}
                className="w-full rounded-2xl border-2 border-slate-200 px-8 py-3 font-semibold text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50 flex items-center justify-center gap-3"
              >
                    <svg className="h-5 w-5" viewBox="0 0 24 24">
                      <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                      <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    {t('register.continueWithGoogle')}
              </motion.button>

              {/* Login Link */}
              <p className="mt-6 text-center text-sm text-slate-600">
                {t('auth.haveAccount')}{' '}
                <Link to="/login" className="font-semibold text-emerald-600 hover:text-emerald-700 transition-colors">
                  {t('auth.loginLink')}
                </Link>
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
