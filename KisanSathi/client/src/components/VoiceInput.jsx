import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { useLang, toBcp47 } from '../context/LangContext.jsx';

// Wraps the browser's Web Speech API (SpeechRecognition) for voice input.
// Silently disables itself in browsers that don't support it (e.g. Firefox).
export default function VoiceInput({ onResult, className = '' }) {
  const { language } = useLang();
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const supported = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => () => recognitionRef.current?.stop(), []);

  if (!supported) return null;

  const toggle = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = toBcp47(language);
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript;
      if (text) onResult(text);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      title={listening ? 'Stop listening' : 'Speak'}
      className={`btn ${listening ? 'bg-red-600 text-white hover:bg-red-700' : 'btn-outline'} ${className}`}
    >
      {listening ? <Square size={16} /> : <Mic size={16} />}
    </button>
  );
}
