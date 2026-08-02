import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Upload, Send, AlertCircle, CheckCircle2, Loader2, User, Mail, Phone } from 'lucide-react';
import { createTicket } from '../api/support.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../lib/apiError.js';

export default function SupportModal({ isOpen, onClose }) {
  const { t } = useTranslation();
  const { user, isAuthed } = useAuth();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    description: '',
    category: 'other',
    priority: 'medium',
  });
  const [images, setImages] = useState([]);
  const [previewImages, setPreviewImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 5) {
      setError(t('support.errorMaxImages'));
      return;
    }
    
    const validFiles = files.filter(file => file.size <= 5 * 1024 * 1024); // 5MB
    if (validFiles.length !== files.length) {
      setError(t('support.errorFileSize'));
    }

    setImages(validFiles);
    
    // Create previews
    const previews = validFiles.map(file => URL.createObjectURL(file));
    setPreviewImages(previews);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!form.subject || !form.description) {
      setError(t('support.errorRequiredFields'));
      return;
    }

    if (!isAuthed && (!form.name || !form.email || !form.phone)) {
      setError(t('support.errorContactInfo'));
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('subject', form.subject);
      formData.append('description', form.description);
      formData.append('category', form.category);
      formData.append('priority', form.priority);
      
      // Add user info for non-authenticated users
      if (!isAuthed) {
        formData.append('name', form.name);
        formData.append('email', form.email);
        formData.append('phone', form.phone);
      }
      
      images.forEach(image => {
        formData.append('images', image);
      });

      await createTicket(formData);
      setSuccess(true);
      setTimeout(() => {
        onClose();
        setSuccess(false);
        setForm({ name: '', email: '', phone: '', subject: '', description: '', category: 'other', priority: 'medium' });
        setImages([]);
        setPreviewImages([]);
      }, 2000);
    } catch (err) {
      setError(getErrorMessage(err, t('support.errorSubmitFailed')));
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ duration: 0.2 }}
          className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
            <h2 className="text-2xl font-bold text-slate-900">{t('support.title')}</h2>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X className="h-5 w-5 text-slate-500" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6">
            {success ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-8"
              >
                <CheckCircle2 className="h-16 w-16 text-emerald-500 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-slate-900 mb-2">{t('support.ticketSubmitted')}</h3>
                <p className="text-slate-600">{t('support.ticketSubmittedDesc')}</p>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* User Info - Only for non-authenticated users */}
                {!isAuthed && (
                  <div className="bg-slate-50 rounded-lg p-4 space-y-4">
                    <h3 className="font-semibold text-slate-900 mb-2">{t('support.yourInfo')}</h3>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        {t('support.name')} <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        placeholder={t('support.namePlaceholder')}
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        {t('support.email')} <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        placeholder={t('support.emailPlaceholder')}
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        {t('support.phone')} <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="tel"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        placeholder={t('support.phonePlaceholder')}
                        required
                      />
                    </div>
                  </div>
                )}

                {/* User Info - For authenticated users (read-only) */}
                {isAuthed && (
                  <div className="bg-slate-50 rounded-lg p-4">
                    <p className="text-sm text-slate-600">
                      <span className="font-medium">{t('support.name')}:</span> {user?.name}
                    </p>
                    <p className="text-sm text-slate-600">
                      <span className="font-medium">{t('support.email')}:</span> {user?.email}
                    </p>
                    <p className="text-sm text-slate-600">
                      <span className="font-medium">{t('support.phone')}:</span> {user?.phone}
                    </p>
                  </div>
                )}

                {/* Subject */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    {t('support.subject')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    placeholder={t('support.subjectPlaceholder')}
                    required
                  />
                </div>

                {/* Category */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    {t('support.category')}
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="technical">{t('support.categoryTechnical')}</option>
                    <option value="account">{t('support.categoryAccount')}</option>
                    <option value="payment">{t('support.categoryPayment')}</option>
                    <option value="feature_request">{t('support.categoryFeature')}</option>
                    <option value="bug_report">{t('support.categoryBug')}</option>
                    <option value="other">{t('support.categoryOther')}</option>
                  </select>
                </div>

                {/* Priority */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    {t('support.priority')}
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="low">{t('support.priorityLow')}</option>
                    <option value="medium">{t('support.priorityMedium')}</option>
                    <option value="high">{t('support.priorityHigh')}</option>
                    <option value="urgent">{t('support.priorityUrgent')}</option>
                  </select>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    {t('support.description')} <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 min-h-[150px]"
                    placeholder={t('support.descriptionPlaceholder')}
                    required
                  />
                </div>

                {/* Image Upload */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    {t('support.attachImages')}
                  </label>
                  <div className="border-2 border-dashed border-slate-300 rounded-lg p-6 text-center hover:border-emerald-500 transition-colors">
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={handleImageChange}
                      className="hidden"
                      id="image-upload"
                    />
                    <label
                      htmlFor="image-upload"
                      className="cursor-pointer flex flex-col items-center"
                    >
                      <Upload className="h-8 w-8 text-slate-400 mb-2" />
                      <p className="text-sm text-slate-600">{t('support.clickUpload')}</p>
                      <p className="text-xs text-slate-400 mt-1">{t('support.uploadHint')}</p>
                    </label>
                  </div>
                  
                  {/* Image Previews */}
                  {previewImages.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 mt-4">
                      {previewImages.map((preview, index) => (
                        <div key={index} className="relative">
                          <img
                            src={preview}
                            alt={`Preview ${index + 1}`}
                            className="w-full h-24 object-cover rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setImages(images.filter((_, i) => i !== index));
                              setPreviewImages(previewImages.filter((_, i) => i !== index));
                            }}
                            className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Error */}
                {error && (
                  <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                    <AlertCircle className="h-4 w-4" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 text-white py-3 rounded-lg font-semibold hover:from-emerald-700 hover:to-emerald-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      {t('support.submitting')}
                    </>
                  ) : (
                    <>
                      <Send className="h-5 w-5" />
                      {t('support.submitTicket')}
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
