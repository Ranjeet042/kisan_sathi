import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { 
  CloudSun, Mic, TrendingUp, Sprout, MessageCircle, Bug, 
  Store, Landmark, Map, ScanText, ShieldCheck, Star, 
  ArrowRight, Users, Award, Zap, Leaf, Droplets, Sun,
  CheckCircle2, ChevronRight, Thermometer, Wind,
  BarChart3, Smartphone, Globe, Mail, HandCoins,
  Facebook, Twitter, Instagram, Linkedin, ArrowDown
} from 'lucide-react';
import SupportModal from '../components/SupportModal.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Home() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isAuthed } = useAuth();
  const [tooltip, setTooltip] = useState({ show: false, x: 0, y: 0 });
  const [supportModalOpen, setSupportModalOpen] = useState(false);

  const handleDisabledClick = (e) => {
    e.preventDefault();
    setTooltip({ show: true, x: e.clientX, y: e.clientY });
    setTimeout(() => setTooltip({ show: false, x: 0, y: 0 }), 2000);
  };

  const handleServiceClick = (link) => {
    navigate('/login', { state: { from: link } });
  };

  const services = [
    { icon: MessageCircle, title: t('home.serviceAI'), desc: t('home.serviceAIDesc'), color: 'from-emerald-500 to-emerald-600', link: '/chat' },
    { icon: CloudSun, title: t('home.serviceWeather'), desc: t('home.serviceWeatherDesc'), color: 'from-sky-500 to-sky-600', link: '/weather' },
    { icon: Leaf, title: t('home.serviceCrops'), desc: t('home.serviceCropsDesc'), color: 'from-emerald-500 to-emerald-600', link: '/crop-recommendation' },
    { icon: Bug, title: t('home.serviceDisease'), desc: t('home.serviceDiseaseDesc'), color: 'from-amber-500 to-amber-600', link: '/disease-detection' },
    { icon: HandCoins, title: t('home.serviceLoan'), desc: t('home.serviceLoanDesc'), color: 'from-emerald-500 to-emerald-600', link: '/loan-eligibility' },
    { icon: Store, title: t('home.serviceMarketplace'), desc: t('home.serviceMarketplaceDesc'), color: 'from-emerald-500 to-emerald-600', link: '/marketplace' },
    { icon: Landmark, title: t('home.serviceSchemes'), desc: t('home.serviceSchemesDesc'), color: 'from-blue-500 to-blue-600', link: '/schemes' },
    { icon: Map, title: t('home.serviceMaps'), desc: t('home.serviceMapsDesc'), color: 'from-sky-500 to-sky-600', link: '/maps' },
    { icon: ScanText, title: t('home.serviceOCR'), desc: t('home.serviceOCRDesc'), color: 'from-amber-500 to-amber-600', link: '/ocr' },
  ];

  const benefits = [
    { icon: CheckCircle2, text: t('home.benefitAI') },
    { icon: CheckCircle2, text: t('home.benefitWeather') },
    { icon: CheckCircle2, text: t('home.benefitDisease') },
    { icon: CheckCircle2, text: t('home.benefitSchemes') },
    { icon: CheckCircle2, text: t('home.benefitMarketplace') },
    { icon: CheckCircle2, text: t('home.benefitLanguage') },
  ];

  const steps = [
    { number: '01', title: t('home.step1Title'), desc: t('home.step1Desc') },
    { number: '02', title: t('home.step2Title'), desc: t('home.step2Desc') },
    { number: '03', title: t('home.step3Title'), desc: t('home.step3Desc') },
    { number: '04', title: t('home.step4Title'), desc: t('home.step4Desc') },
  ];

  const fadeInUp = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6 }
  };

  const staggerContainer = {
    animate: {
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Premium Hero Section */}
      <section className="relative overflow-hidden min-h-screen">
        {/* Background Image */}
        <img
          src="https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=1920&q=80"
          alt="Farmer using smartphone in agricultural field"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900/80 via-emerald-900/75 to-blue-900/80" />
        
        {/* Animated Background Elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <motion.div 
            animate={{ 
              scale: [1, 1.2, 1],
              rotate: [0, 90, 0],
            }}
            transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -top-40 -right-40 h-96 w-96 rounded-full bg-emerald-400/20 blur-3xl"
          />
          <motion.div 
            animate={{ 
              scale: [1, 1.1, 1],
              x: [0, 50, 0],
            }}
            transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-60 -left-20 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl"
          />
          <motion.div 
            animate={{ 
              scale: [1, 1.3, 1],
              y: [0, -30, 0],
            }}
            transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
            className="absolute bottom-20 right-1/4 h-64 w-64 rounded-full bg-amber-400/20 blur-3xl"
          />
          <motion.div 
            animate={{ 
              scale: [1, 1.2, 1],
              rotate: [0, -45, 0],
            }}
            transition={{ duration: 25, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-1/2 left-1/2 h-48 w-48 rounded-full bg-blue-400/10 blur-2xl"
          />
        </div>

        {/* Floating Leaves */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {[...Array(6)].map((_, i) => (
            <motion.div
              key={i}
              animate={{
                y: [0, -20, 0],
                rotate: [0, 10, -10, 0],
                opacity: [0.3, 0.6, 0.3],
              }}
              transition={{
                duration: 4 + i * 0.5,
                repeat: Infinity,
                delay: i * 0.3,
              }}
              className="absolute text-emerald-300/30"
              style={{
                left: `${10 + i * 15}%`,
                top: `${20 + i * 12}%`,
              }}
            >
              <Leaf size={24 + i * 4} />
            </motion.div>
          ))}
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-2 lg:gap-16 items-center min-h-[80vh]">
            {/* Left Side - Content */}
            <motion.div 
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8 }}
              className="text-center lg:text-left"
            >
              <motion.div 
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm text-white backdrop-blur-md border border-white/20 mb-6"
              >
                <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-400" />
                <span>{t('home.trustBadge')}</span>
              </motion.div>
              
              <motion.h1 
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="font-display text-3xl font-bold text-white sm:text-5xl lg:text-6xl leading-tight"
              >
                {t('home.heroTitle')}
              </motion.h1>
              
              <motion.p 
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="mt-6 text-base text-white/90 sm:text-lg lg:text-xl max-w-2xl"
              >
                {t('home.heroSubtitle')}
              </motion.p>

              <motion.div 
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="mt-10 flex flex-col gap-4 sm:flex-row sm:justify-center lg:justify-start"
              >
                <button
                  onClick={() => handleServiceClick('/register')}
                  className="group inline-flex items-center justify-center gap-2 rounded-full bg-amber-500 px-8 py-4 font-semibold text-white transition-all hover:bg-amber-600 hover:shadow-lg hover:shadow-amber-500/30 hover:-translate-y-0.5"
                >
                  {t('home.ctaPrimary')}
                  <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </button>
                <button
                  onClick={() => handleServiceClick('/chat')}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-white/10 px-8 py-4 font-semibold text-white backdrop-blur-md border border-white/20 hover:bg-white/20 transition-all"
                >
                  {t('home.ctaSecondary')}
                </button>
              </motion.div>
            </motion.div>

            {/* Right Side - Dashboard Preview */}
            <motion.div 
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="relative hidden lg:block"
            >
              <motion.div 
                animate={{ y: [0, -15, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                className="relative"
              >
                {/* Glow Effect */}
                <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-emerald-400 to-blue-600 blur-3xl opacity-40" />
                
                {/* Dashboard Card */}
                <div className="relative rounded-3xl bg-white/10 backdrop-blur-xl p-6 border border-white/20 shadow-2xl">
                  {/* Dashboard Header */}
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center">
                        <Sprout className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <div className="text-white font-semibold">Dashboard</div>
                        <div className="text-white/60 text-xs">Real-time Overview</div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <div className="h-2 w-2 rounded-full bg-emerald-400" />
                      <div className="h-2 w-2 rounded-full bg-sky-400" />
                      <div className="h-2 w-2 rounded-full bg-amber-400" />
                    </div>
                  </div>

                  {/* Dashboard Grid */}
                  <div className="grid grid-cols-2 gap-4">
                    {/* Weather Card */}
                    <motion.div 
                      whileHover={{ scale: 1.05 }}
                      className="rounded-2xl bg-white/10 p-4 backdrop-blur-sm border border-white/10"
                    >
                      <Sun className="h-6 w-6 text-amber-400 mb-2" />
                      <div className="text-2xl font-bold text-white">28°C</div>
                      <div className="text-xs text-white/70">{t('home.weatherTemp')}</div>
                    </motion.div>

                    {/* Humidity Card */}
                    <motion.div 
                      whileHover={{ scale: 1.05 }}
                      className="rounded-2xl bg-white/10 p-4 backdrop-blur-sm border border-white/10"
                    >
                      <Droplets className="h-6 w-6 text-sky-400 mb-2" />
                      <div className="text-2xl font-bold text-white">65%</div>
                      <div className="text-xs text-white/70">{t('home.weatherHumidity')}</div>
                    </motion.div>

                    {/* Crop Recommendation */}
                    <motion.div 
                      whileHover={{ scale: 1.05 }}
                      className="rounded-2xl bg-white/10 p-4 backdrop-blur-sm border border-white/10 col-span-2"
                    >
                      <Leaf className="h-6 w-6 text-emerald-400 mb-2" />
                      <div className="text-sm font-bold text-white">{t('home.cropSuggestion')}</div>
                      <div className="text-xs text-white/70">{t('home.cropSuggestionDesc')}</div>
                    </motion.div>

                    {/* Soil Health */}
                    <motion.div 
                      whileHover={{ scale: 1.05 }}
                      className="rounded-2xl bg-white/10 p-4 backdrop-blur-sm border border-white/10"
                    >
                      <BarChart3 className="h-6 w-6 text-emerald-400 mb-2" />
                      <div className="text-lg font-bold text-white">Good</div>
                      <div className="text-xs text-white/70">Soil Health</div>
                    </motion.div>

                    {/* Market Prices */}
                    <motion.div 
                      whileHover={{ scale: 1.05 }}
                      className="rounded-2xl bg-white/10 p-4 backdrop-blur-sm border border-white/10"
                    >
                      <TrendingUp className="h-6 w-6 text-emerald-400 mb-2" />
                      <div className="text-lg font-bold text-white">+12%</div>
                      <div className="text-xs text-white/70">Market</div>
                    </motion.div>

                    {/* AI Assistant */}
                    <motion.div 
                      whileHover={{ scale: 1.05 }}
                      className="rounded-2xl bg-gradient-to-br from-emerald-500/20 to-blue-500/20 p-4 backdrop-blur-sm border border-emerald-400/30 col-span-2"
                    >
                      <MessageCircle className="h-6 w-6 text-emerald-400 mb-2" />
                      <div className="text-sm font-bold text-white">AI Assistant Ready</div>
                      <div className="text-xs text-white/70">Ask anything about your crops</div>
                    </motion.div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>

        {/* Scroll Indicator */}
        <motion.div 
          animate={{ y: [0, 10, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2"
        >
          <ArrowDown className="h-6 w-6 text-white/50" />
        </motion.div>
      </section>

      {/* Premium Features Section */}
      <section className="py-24 bg-gradient-to-b from-slate-50 to-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <h2 className="font-display text-4xl font-bold text-slate-900 sm:text-5xl">
              {t('home.servicesTitle')}
            </h2>
            <p className="mt-4 text-lg text-slate-600 max-w-2xl mx-auto">
              {t('home.servicesSubtitle')}
            </p>
          </motion.div>

          <motion.div 
            variants={staggerContainer}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
            className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {services.map((service, index) => (
              <motion.div
                key={index}
                variants={fadeInUp}
                transition={{ duration: 0.3 }}
              >
                <div
                  onClick={() => handleServiceClick(service.link)}
                  className="relative block h-full overflow-hidden rounded-3xl bg-white p-6 shadow-lg border border-slate-100 cursor-pointer hover:shadow-xl transition-shadow"
                >
                  {/* Gradient Border Effect */}
                  <div className={`absolute inset-0 bg-gradient-to-br ${service.color} opacity-0`} />
                  
                  <div 
                    className={`relative inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br ${service.color} text-white shadow-lg mb-4`}
                  >
                    <service.icon className="h-8 w-8" />
                  </div>
                  
                  <h3 className="relative font-display text-lg font-semibold text-slate-900">
                    {service.title}
                  </h3>
                  
                  <p className="relative mt-2 text-sm text-slate-600 line-clamp-2">
                    {service.desc}
                  </p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>


      {/* Why Choose KisanSathi Section */}
      <section className="py-24 bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-900 relative overflow-hidden">
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute inset-0" style={{
            backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)',
            backgroundSize: '40px 40px'
          }} />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-16 lg:grid-cols-2 items-center">
            {/* Left - Image Placeholder */}
            <motion.div
              initial={{ opacity: 0, x: -50 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
              className="relative"
            >
              <div className="relative rounded-3xl overflow-hidden shadow-2xl">
                <div className="aspect-[4/3] bg-gradient-to-br from-emerald-600 to-blue-700 flex items-center justify-center">
                  <div className="text-center text-white p-8">
                    <Sprout className="h-24 w-24 mx-auto mb-4 opacity-80" />
                    <p className="text-lg opacity-90">Indian Farmer with Modern Technology</p>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Right - Benefits */}
            <motion.div
              initial={{ opacity: 0, x: 50 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
            >
              <h2 className="font-display text-4xl font-bold text-white sm:text-5xl mb-6">
                {t('home.whyChooseTitle')}
              </h2>
              <p className="text-lg text-white/80 mb-8">
                {t('home.whyChooseDesc')}
              </p>
              
              <div className="space-y-4">
                {benefits.map((benefit, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: 20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.1 }}
                    className="flex items-center gap-4 text-white"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 backdrop-blur-sm">
                      <benefit.icon className="h-5 w-5 text-emerald-400" />
                    </div>
                    <span className="text-lg">{benefit.text}</span>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-24 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <h2 className="font-display text-4xl font-bold text-slate-900 sm:text-5xl">
              {t('home.howItWorksTitle')}
            </h2>
            <p className="mt-4 text-lg text-slate-600 max-w-2xl mx-auto">
              {t('home.howItWorksDesc')}
            </p>
          </motion.div>

          <div className="grid gap-8 lg:grid-cols-4">
            {steps.map((step, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.2 }}
                className="rounded-3xl bg-white p-8 shadow-lg border border-slate-100 text-center cursor-default outline-none focus:outline-none focus:ring-0 active:outline-none active:ring-0 hover:outline-none hover:ring-0"
              >
                {/* Step Number */}
                <div 
                  className="mx-auto mb-6 h-20 w-20 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-lg"
                >
                  <span className="text-2xl font-bold text-white">{step.number}</span>
                </div>
                
                <h3 className="font-display text-xl font-semibold text-slate-900 mb-2">
                  {step.title}
                </h3>
                <p className="text-slate-600">
                  {step.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Tooltip */}
      {tooltip.show && (
        <div 
          className="fixed z-50 bg-slate-900 text-white px-4 py-2 rounded-lg shadow-xl text-sm pointer-events-none"
          style={{ left: tooltip.x, top: tooltip.y + 10 }}
        >
          Please log in or sign up to access this feature
        </div>
      )}

      {/* Premium CTA Section */}
      <section className="py-24 bg-gradient-to-r from-emerald-600 via-emerald-700 to-blue-800 relative overflow-hidden">
        {/* Animated Background */}
        <div className="absolute inset-0 overflow-hidden">
          <motion.div 
            animate={{ scale: [1, 1.3, 1] }}
            transition={{ duration: 20, repeat: Infinity }}
            className="absolute -top-40 -right-40 h-96 w-96 rounded-full bg-white/10 blur-3xl"
          />
          <motion.div 
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 15, repeat: Infinity }}
            className="absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-white/10 blur-3xl"
          />
        </div>

        <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            <Sprout className="mx-auto h-20 w-20 text-amber-400 mb-6" />
            <h2 className="font-display text-4xl font-bold text-white sm:text-5xl mb-4">
              {t('home.finalCTATitle')}
            </h2>
            <p className="text-xl text-white/90 mb-10 max-w-2xl mx-auto">
              {t('home.finalCTADesc')}
            </p>
            
            <div className="flex flex-col gap-4 sm:flex-row sm:justify-center">
              <button
                onClick={() => handleServiceClick('/register')}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-amber-500 px-10 py-4 font-semibold text-white transition-all hover:bg-amber-600 hover:shadow-lg hover:shadow-amber-500/30 hover:-translate-y-0.5"
              >
                {t('home.finalCTAPrimary')}
                <ArrowRight className="h-5 w-5" />
              </button>
              <button
                onClick={() => handleServiceClick('/chat')}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white/10 px-10 py-4 font-semibold text-white backdrop-blur-md border border-white/20 hover:bg-white/20 transition-all"
              >
                {t('home.finalCTASecondary')}
              </button>
            </div>
          </motion.div>
        </div>
      </section>


      {/* Professional Footer */}
      <footer className="bg-slate-900 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-4">
            {/* Brand */}
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center">
                  <Sprout className="h-6 w-6 text-white" />
                </div>
                <span className="font-display text-2xl font-bold text-white">{t('app.name')}</span>
              </div>
              <p className="text-sm text-slate-400 mb-6">{t('app.tagline')}</p>
              {/* Social Icons */}
              <div className="flex gap-4">
                <a
                  href="#"
                  className="h-10 w-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-emerald-400 hover:bg-slate-700 transition-colors"
                >
                  <Facebook className="h-5 w-5" />
                </a>
                <a
                  href="#"
                  className="h-10 w-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-emerald-400 hover:bg-slate-700 transition-colors"
                >
                  <Twitter className="h-5 w-5" />
                </a>
                <a
                  href="#"
                  className="h-10 w-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-emerald-400 hover:bg-slate-700 transition-colors"
                >
                  <Instagram className="h-5 w-5" />
                </a>
                <a
                  href="#"
                  className="h-10 w-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-emerald-400 hover:bg-slate-700 transition-colors"
                >
                  <Linkedin className="h-5 w-5" />
                </a>
              </div>
            </div>
            
            {/* Quick Links */}
            <div>
              <h3 className="font-semibold text-white mb-6">{t('home.footerServices')}</h3>
              <ul className="space-y-3">
                <li><span onClick={() => handleServiceClick('/chat')} className="text-sm text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer">{t('home.serviceAI')}</span></li>
                <li><span onClick={() => handleServiceClick('/weather')} className="text-sm text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer">{t('home.serviceWeather')}</span></li>
                <li><span onClick={() => handleServiceClick('/crop-recommendation')} className="text-sm text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer">{t('home.serviceCrops')}</span></li>
                <li><span onClick={() => handleServiceClick('/disease-detection')} className="text-sm text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer">{t('home.serviceDisease')}</span></li>
              </ul>
            </div>
            
            {/* Resources */}
            <div>
              <h3 className="font-semibold text-white mb-6">{t('home.footerResources')}</h3>
              <ul className="space-y-3">
                <li><span onClick={() => handleServiceClick('/loan-eligibility')} className="text-sm text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer">{t('home.serviceLoan')}</span></li>
                <li><span onClick={() => handleServiceClick('/marketplace')} className="text-sm text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer">{t('home.serviceMarketplace')}</span></li>
                <li><span onClick={() => handleServiceClick('/schemes')} className="text-sm text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer">{t('home.serviceSchemes')}</span></li>
                <li><span onClick={() => handleServiceClick('/maps')} className="text-sm text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer">{t('home.serviceMaps')}</span></li>
                <li><span onClick={() => handleServiceClick('/ocr')} className="text-sm text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer">{t('home.serviceOCR')}</span></li>
              </ul>
            </div>
            
            {/* Contact */}
            <div>
              <h3 className="font-semibold text-white mb-6">{t('home.footerConnect')}</h3>
              <ul className="space-y-3">
                <li 
                  onClick={() => setSupportModalOpen(true)}
                  className="flex items-center gap-3 text-sm text-slate-400 hover:text-emerald-400 cursor-pointer transition-colors"
                >
                  <Mail className="h-4 w-4" />
                  <span>KisanSathi.app@gmail.com</span>
                </li>
              </ul>
            </div>
          </div>
          
          <div className="mt-12 border-t border-slate-800 pt-8">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
              <p className="text-sm text-slate-500">{t('home.footerCopyright')}</p>
              <div className="flex gap-6 text-sm text-slate-500">
                <a href="#" className="hover:text-emerald-400 transition-colors">Privacy Policy</a>
                <a href="#" className="hover:text-emerald-400 transition-colors">Terms of Service</a>
                <a href="#" className="hover:text-emerald-400 transition-colors">Cookie Policy</a>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Support Modal */}
      <SupportModal isOpen={supportModalOpen} onClose={() => setSupportModalOpen(false)} />
    </div>
  );
}
