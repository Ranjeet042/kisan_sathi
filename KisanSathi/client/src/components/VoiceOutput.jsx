import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useLang, toBcp47 } from '../context/LangContext.jsx';

const VOICE_PREF_KEY = 'kisansathi.ttsVoiceURI';

function loadVoices() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
    ? window.speechSynthesis.getVoices()
    : [];
}

// Reads text aloud using the browser's SpeechSynthesis API.
// - Tap toggles play/stop (previously there was no way to stop mid-sentence).
// - When the device offers more than one voice for the current language, a
//   small picker lets the farmer choose which speaker/voice to hear.
export default function VoiceOutput({ text, className = '' }) {
  const { language } = useLang();
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [speaking, setSpeaking] = useState(false);
  const [voices, setVoices] = useState(() => loadVoices());
  const [voiceURI, setVoiceURI] = useState(() => {
    try { return localStorage.getItem(VOICE_PREF_KEY) || ''; } catch { return ''; }
  });
  const utterRef = useRef(null);

  // Chrome/Edge load voices asynchronously — the list is empty on first
  // render, so we re-read it once the browser fires 'voiceschanged'.
  useEffect(() => {
    if (!supported) return undefined;
    const onVoices = () => setVoices(loadVoices());
    window.speechSynthesis.addEventListener('voiceschanged', onVoices);
    onVoices();
    return () => window.speechSynthesis.removeEventListener('voiceschanged', onVoices);
  }, [supported]);

  // Stop playback if this bubble unmounts mid-speech (e.g. navigating away
  // or the chat list re-renders) so audio doesn't keep playing over new text.
  useEffect(() => () => { if (supported) window.speechSynthesis.cancel(); }, [supported]);

  if (!supported || !text) return null;

  const bcp47 = toBcp47(language);
  const langPrefix = bcp47.split('-')[0];
  const matchingVoices = voices.filter((v) => v.lang?.toLowerCase().startsWith(langPrefix));
  const pickableVoices = matchingVoices.length ? matchingVoices : voices;

  const stop = () => {
    window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  const speak = () => {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = bcp47;
    const chosen = pickableVoices.find((v) => v.voiceURI === voiceURI);
    if (chosen) utter.voice = chosen;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    utterRef.current = utter;
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const toggle = () => (speaking ? stop() : speak());

  const changeVoice = (e) => {
    const uri = e.target.value;
    setVoiceURI(uri);
    try { localStorage.setItem(VOICE_PREF_KEY, uri); } catch { /* storage unavailable — ignore */ }
    if (speaking) stop(); // don't auto-restart mid-sentence with a new voice; wait for an explicit tap
  };

  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <button
        type="button"
        onClick={toggle}
        title={speaking ? 'Stop' : 'Listen'}
        className={`btn-ghost !px-2 !py-1 ${speaking ? 'text-red-600' : ''}`}
      >
        {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>
      {pickableVoices.length > 1 && (
        <select
          value={voiceURI}
          onChange={changeVoice}
          title="Speaker"
          onClick={(e) => e.stopPropagation()}
          className="max-w-[90px] truncate rounded border border-stone-200 bg-transparent text-[10px] text-stone-500"
        >
          <option value="">Default</option>
          {pickableVoices.map((v) => (
            <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>
          ))}
        </select>
      )}
    </span>
  );
}
