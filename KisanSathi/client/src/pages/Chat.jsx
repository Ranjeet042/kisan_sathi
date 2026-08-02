import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Send, Clock, Plus, MessageSquare, Trash2, PanelLeftClose, PanelLeft, Sparkles, Bot } from 'lucide-react';
import { sendMessage, listSessions, getSession, deleteSession } from '../api/chat.js';
import { useLang } from '../context/LangContext.jsx';
import { useOnlineStatus } from '../hooks/useOnlineStatus.js';
import { useGeolocation } from '../hooks/useGeolocation.js';
import { enqueueChatMessage, flushChatOutbox } from '../lib/outbox.js';
import VoiceInput from '../components/VoiceInput.jsx';
import VoiceOutput from '../components/VoiceOutput.jsx';

// Agricultural AI expert chat: crop advice, fertilizer, disease, schemes,
// market prices, and weather all funnel through this one conversational
// endpoint — the server decides how to answer based on the question.
//
// Sessions sidebar: every conversation is its own saved session (the server
// already supports this — list/get/delete-by-id — this page just needed a
// ChatGPT-style sidebar to expose it instead of only ever resuming the
// single most recent chat).
//
// Offline behaviour: there's no on-device model here (the real one runs via
// Ollama on the server), so "offline chatbot" means you can keep typing —
// messages sent with no connection are queued locally and shown as
// "pending", then actually delivered and answered the moment the app is
// back online (see src/lib/outbox.js).
export default function Chat() {
  const { t } = useTranslation();
  const { language } = useLang();
  const routerLocation = useLocation();
  const online = useOnlineStatus();
  const { coords } = useGeolocation();
  const [sessions, setSessions] = useState([]);
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sessionError, setSessionError] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(() => typeof window === 'undefined' || window.innerWidth >= 768);
  const bottomRef = useRef(null);

  const loadSessions = () => listSessions({ limit: 50 })
    .then((d) => setSessions(d.items || []))
    .catch((err) => console.error('[chat] failed to load sessions:', err));

  // Load the session list, and resume the most recent conversation, if any.
  useEffect(() => {
    loadSessions();
    listSessions({ limit: 1 })
      .then(async (d) => {
        const last = d.items?.[0];
        if (!last) return;
        const chat = await getSession(last._id);
        setSessionId(chat._id);
        setMessages(chat.messages || []);
      })
      .catch((err) => console.error('[chat] failed to resume last session:', err));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (routerLocation.state?.prefill) setInput(routerLocation.state.prefill);
  }, [routerLocation.state]);

  // Flush any messages queued while offline as soon as connectivity returns.
  useEffect(() => {
    if (!online) return;
    flushChatOutbox(async (item) => {
      const res = await sendMessage({ sessionId: item.sessionId, message: item.message, language: item.language });
      setSessionId(res.sessionId);
      setMessages((m) => [
        ...m.filter((msg) => msg.queuedId !== item.id),
        { role: 'user', content: item.message },
        { role: 'assistant', content: res.reply },
      ]);
      loadSessions();
      return res;
    });
  }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

  const startNewChat = () => {
    setSessionId(null);
    setMessages([]);
    setInput('');
  };

  const openSession = async (id) => {
    if (id === sessionId) return;
    setSessionError(null);
    try {
      const chat = await getSession(id);
      setSessionId(chat._id);
      setMessages(chat.messages || []);
    } catch (err) {
      console.error('[chat] failed to open session:', err);
      setSessionError(err?.response?.data?.error?.message || t('common.error'));
    }
  };

  const removeSession = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm(t('chat.confirmDelete') || 'Ye baatcheet delete karein?')) return;
    setSessionError(null);
    try {
      await deleteSession(id);
      setSessions((s) => s.filter((it) => it._id !== id));
      if (id === sessionId) startNewChat();
    } catch (err) {
      console.error('[chat] failed to delete session:', err);
      setSessionError(err?.response?.data?.error?.message || t('common.error'));
    }
  };

  const send = async (e) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setInput('');

    if (!online) {
      const queued = enqueueChatMessage({ sessionId, message: text, language });
      setMessages((m) => [...m, { role: 'user', content: text, pending: true, queuedId: queued.id }]);
      return;
    }

    setMessages((m) => [...m, { role: 'user', content: text }]);
    setSending(true);
    try {
      const res = await sendMessage({ sessionId, message: text, language, context: { lat: coords.lat, lon: coords.lon } });
      const isNewSession = !sessionId;
      setSessionId(res.sessionId);
      setMessages((m) => [...m, { role: 'assistant', content: res.reply }]);
      if (isNewSession) loadSessions();
    } catch (err) {
      if (!err?.response) {
        // True network drop (no response at all) — queue for auto-retry
        // once connectivity returns.
        const queued = enqueueChatMessage({ sessionId, message: text, language });
        setMessages((m) => [...m, { role: 'assistant', content: t('chat.errorGeneric'), queuedId: queued.id }]);
        setMessages((m) => m.map((msg) => (msg.content === text && msg.role === 'user' ? { ...msg, pending: true, queuedId: queued.id } : msg)));
      } else {
        // Server responded with a real error (e.g. Gemini rate-limited,
        // 429/503) — show it directly instead of silently parking the
        // message in the offline queue, where it would sit "pending"
        // forever since it only auto-retries on an offline->online flip.
        const msg = err.response.data?.error?.message || t('chat.errorGeneric');
        setMessages((m) => [...m, { role: 'assistant', content: msg }]);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-9rem)] gap-4">
      {/* Sessions sidebar — collapsible so it doesn't eat the whole screen on mobile */}
      {sidebarOpen && (
        <>
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 bg-black/30 md:hidden" 
            onClick={() => setSidebarOpen(false)} 
          />
          <motion.aside
            initial={{ x: -300 }}
            animate={{ x: 0 }}
            exit={{ x: -300 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-y-4 left-4 z-40 flex w-72 shrink-0 flex-col rounded-3xl border border-slate-200 bg-white/90 backdrop-blur-xl p-3 shadow-2xl md:static md:inset-auto md:z-auto md:shadow-none"
          >
            <motion.button
              type="button"
              onClick={startNewChat}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="group w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 py-3 font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 flex items-center justify-center gap-2 mb-3"
            >
              <Plus size={18} /> {t('chat.newChat') || 'Nayi Baatcheet'}
            </motion.button>
            <div className="flex-1 space-y-2 overflow-y-auto">
              {sessions.length === 0 && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="px-3 py-6 text-center text-sm text-slate-400"
                >
                  {t('chat.noHistory') || 'Abhi tak koi purani baatcheet nahi hai'}
                </motion.p>
              )}
              {sessions.map((s, i) => (
                <motion.div
                  key={s._id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  onClick={() => openSession(s._id)}
                  className={`group flex cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 text-sm transition-all ${s._id === sessionId ? 'bg-gradient-to-r from-emerald-50 to-emerald-100 text-emerald-800 font-semibold border border-emerald-200' : 'text-slate-700 hover:bg-slate-50'}`}
                >
                  <MessageSquare size={16} className="shrink-0 opacity-60" />
                  <span className="flex-1 truncate">{s.title || t('chat.untitled') || 'Baatcheet'}</span>
                  <motion.button
                    type="button"
                    onClick={(e) => removeSession(s._id, e)}
                    whileHover={{ scale: 1.1 }}
                    className="shrink-0 rounded-xl p-2 text-slate-400 opacity-0 hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 transition-all"
                    aria-label={t('chat.delete') || 'Delete'}
                  >
                    <Trash2 size={14} />
                  </motion.button>
                </motion.div>
              ))}
            </div>
          </motion.aside>
        </>
      )}

      <div className="flex flex-1 flex-col">
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 flex items-center gap-3"
        >
          <motion.button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="rounded-2xl p-2.5 text-slate-500 hover:bg-slate-100 transition-colors"
            aria-label={sidebarOpen ? (t('chat.hideHistory') || 'History chupayein') : (t('chat.showHistory') || 'History dikhayein')}
          >
            {sidebarOpen ? <PanelLeftClose size={20} /> : <PanelLeft size={20} />}
          </motion.button>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white shadow-lg">
              <Bot size={20} />
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900">{t('chat.title')}</h1>
          </div>
        </motion.div>
        {sessionError && (
          <p role="alert" className="mb-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">{sessionError}</p>
        )}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex-1 space-y-4 overflow-y-auto rounded-3xl border border-slate-200 bg-white/80 backdrop-blur-xl p-6 shadow-xl"
        >
          {messages.length === 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-12"
            >
              <div className="inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-2xl mb-4">
                <Sparkles size={32} />
              </div>
              <p className="text-lg text-slate-600 font-medium mb-2">{t('chat.intro')}</p>
              <p className="text-sm text-slate-400">Ask anything about crops, weather, or farming practices</p>
            </motion.div>
          )}
          {messages.map((m, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[85%] rounded-3xl px-5 py-3 text-sm shadow-md ${m.role === 'user' ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white' : 'bg-slate-100 text-slate-800'} ${m.pending ? 'opacity-60' : ''}`}>
                {String(m.content || '').split(/\n{2,}/).map((para, pi) => (
                  <p key={pi} className={pi > 0 ? 'mt-2 whitespace-pre-wrap' : 'whitespace-pre-wrap'}>{para}</p>
                ))}
                {m.pending && <span className="ml-1.5 inline-flex items-center gap-1 align-middle text-[10px] opacity-90"><Clock size={11} /> {t('chat.pending')}</span>}
                {m.role === 'assistant' && <VoiceOutput text={m.content} className="ml-1 -mr-1 align-middle" />}
              </div>
            </motion.div>
          ))}
          {sending && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-sm text-slate-400 flex items-center gap-2"
            >
              <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              {t('chat.thinking')}
            </motion.div>
          )}
          <div ref={bottomRef} />
        </motion.div>
        <motion.form 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          onSubmit={send} 
          className="mt-4 flex gap-3"
        >
          <input
            className="flex-1 rounded-2xl border border-slate-300 px-5 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all shadow-sm"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('chat.placeholder')}
          />
          <VoiceInput onResult={(text) => setInput((v) => (v ? `${v} ${text}` : text))} />
          <motion.button
            type="submit"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-5 py-3 text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={sending || !input.trim()}
          >
            <Send size={18} />
          </motion.button>
        </motion.form>
      </div>
    </div>
  );
}
