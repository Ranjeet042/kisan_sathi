"""advisory_engine.py — weather-aware Gen-AI advisory + audio accessibility.

Spec items 4 & 5:
  4. Gen-AI API call: crop name + detected disease + weather forecast summary
     + target language code -> a 4-section report, fully in the local
     language, in simple rural-friendly terms with emojis and bullet points.
     Resilience: Gemini (Key 1 -> 2 -> 3 + Model Fallbacks) -> Groq Fallback (Llama 3.3 70B).
  5. gTTS: convert that generated text to an MP3 so non-literate farmers can
     listen instead of read.
"""
from __future__ import annotations

import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import google.generativeai as genai
from gtts import gTTS

try:
    from groq import Groq
except ImportError:
    Groq = None

from app import config

# Support mapping for regional language translation
_LANGUAGE_NAMES = {
    "hi": "Hindi", "pa": "Punjabi", "te": "Telugu", "ta": "Tamil", "bn": "Bengali",
    "mr": "Marathi", "gu": "Gujarati", "kn": "Kannada", "ml": "Malayalam",
    "or": "Odia", "as": "Assamese", "ur": "Urdu", "en": "English",
}

_GTTS_LANG_MAP = {
    "hi": "hi", "pa": "pa", "te": "te", "ta": "ta", "bn": "bn", "mr": "mr",
    "gu": "gu", "kn": "kn", "ml": "ml", "ur": "ur", "en": "en",
}

_SECTION_HEADERS = {
    "health_alert": "Current Health Alert (Bimari ka haal aur nuksan)",
    "weather_risk": "Future Weather Risks (Mausam ke badalte niyam aur fasal par asar)",
    "action_plan": "Immediate Action Plan / Prevention (Khet ke bade upay, organic/chemical sprays)",
    "booster_tip": "Production Booster Tip (Fasal ki paidawar aur munafe ko badhane ka tarika)",
}


@dataclass
class AdvisoryReport:
    language_code: str
    text: str          # full report, ready to display and to speak
    audio_path: str    # absolute filesystem path to the generated MP3
    audio_url: str     # relative URL the client can fetch (served via StaticFiles)


def _build_prompt(crop_name: str, disease: str, weather_summary: str, language_code: str) -> str:
    lang_name = _LANGUAGE_NAMES.get(language_code, language_code)
    return f"""You are an expert agricultural scientist advising a smallholder Indian farmer.

Write your ENTIRE reply in {lang_name} ({language_code}) — every word, including section
headings. Do not include any English except crop/chemical brand names that have
no common local equivalent. Use simple, rural-friendly vocabulary a farmer with
no formal education can understand. Use relevant emojis and short bullet points
(use "-" for bullets). Keep each section highly detailed, practical, and clear.

Crop: {crop_name}
Detected disease/condition: {disease}
Weather forecast summary: {weather_summary}

Structure your reply with EXACTLY these 4 sections, translating each heading
into {lang_name} yourself (keep the numbering, translate the heading text):

1. {_SECTION_HEADERS['health_alert']}
   - Explain what the disease is, its symptoms, and the exact percentage/yield damage it can cause if ignored.
2. {_SECTION_HEADERS['weather_risk']}
   - Explain how the given weather forecast will affect disease spreading over the coming days.
3. {_SECTION_HEADERS['action_plan']}
   - Give concrete, immediate treatment steps. MUST INCLUDE:
     * Organic remedies: Exact mixture ratios (e.g., Neem oil % + detergent per liter) and spray timing.
     * Chemical treatment: Exact fungicide/insecticide names, EXACT DOSAGE per liter of water (e.g., 2g/L or 1.5ml/L) AND per 15L pump tank, spray frequency (e.g., every 10 days), and safety instructions (masks/gloves).
4. {_SECTION_HEADERS['booster_tip']}
   - One practical soil/fertilizer or field management tip to improve crop yield and profit.

Reply with ONLY the report text (no preamble, no "Here is your report")."""


def _generate_with_groq(prompt: str) -> str:
    """Fallback generator using Groq's Llama 3.3 70B model when Gemini is rate-limited."""
    if not config.GROQ_API_KEY:
        raise RuntimeError("Groq API key is not configured in environment variables.")
    
    if Groq is None:
        raise RuntimeError("groq package is not installed. Run: pip install groq")

    client = Groq(api_key=config.GROQ_API_KEY)
    response = client.chat.completions.create(
        messages=[{"role": "user", "content": prompt}],
        model=config.GROQ_MODEL,
        temperature=0.4,
        max_tokens=2048,
    )
    
    text = response.choices[0].message.content.strip() if response.choices else ""
    if not text:
        raise RuntimeError("Groq API returned an empty advisory response.")
    return text


def generate_report(crop_name: str, disease: str, weather_summary: str, language_code: str) -> str:
    """Spec item 4: Multi-Key + Multi-Model Gemini rotation with Groq failover."""
    prompt = _build_prompt(crop_name, disease, weather_summary, language_code)
    last_err: Optional[Exception] = None

    # Fallback models list agar primary model quota hit kare
    models_to_try = [
        getattr(config, "GEMINI_MODEL", "gemini-2.5-flash"),
        "gemini-2.5-flash-lite",
        "gemini-2-flash",
    ]

    # Step 1: Try Gemini rotating keys & fallback models
    if config.GEMINI_API_KEYS:
        for i, key in enumerate(config.GEMINI_API_KEYS, start=1):
            genai.configure(api_key=key)
            for model_name in models_to_try:
                try:
                    model = genai.GenerativeModel(model_name)
                    response = model.generate_content(
                        prompt,
                        generation_config=genai.types.GenerationConfig(temperature=0.4, max_output_tokens=2048),
                    )
                    text = (getattr(response, "text", None) or "").strip()
                    if text:
                        return text
                except Exception as exc:
                    last_err = exc
                    err_str = str(exc)
                    if "429" in err_str:
                        print(f"[advisory] Gemini key {i}/{len(config.GEMINI_API_KEYS)} ({model_name}) rate-limited (429).")
                    elif "404" in err_str:
                        print(f"[advisory] Gemini key {i}/{len(config.GEMINI_API_KEYS)} ({model_name}) 404 Not Found.")
                    else:
                        print(f"[advisory] Gemini error on key {i} ({model_name}): {exc}")
                    continue  # Next model/key

    # Step 2: Fallback to Groq Text Generation
    print("[advisory] All Gemini options exhausted. Activating Groq Llama-3.3 fallback...")
    try:
        return _generate_with_groq(prompt)
    except Exception as groq_exc:
        raise RuntimeError(
            f"All Advisory Gen-AI options exhausted. Gemini last error: {last_err} | Groq error: {groq_exc}"
        ) from groq_exc


def synthesize_audio(text: str, language_code: str) -> tuple[str, str]:
    """Spec item 5: gTTS -> MP3 file on disk. Returns (absolute_path, url)."""
    gtts_lang = _GTTS_LANG_MAP.get(language_code, "hi")
    filename = f"{uuid.uuid4().hex}.mp3"
    
    out_dir = Path(config.AUDIO_DIR)
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / filename

    tts = gTTS(text=text, lang=gtts_lang)
    tts.save(str(out_path))

    url = f"{config.AUDIO_URL_PREFIX}/{filename}"
    return str(out_path), url


def build_advisory(crop_name: str, disease: str, weather_summary: str, language_code: str) -> AdvisoryReport:
    """Full pipeline: Gen-AI report (Gemini/Groq) -> gTTS audio -> AdvisoryReport."""
    text = generate_report(crop_name, disease, weather_summary, language_code)
    audio_path, audio_url = synthesize_audio(text, language_code)
    return AdvisoryReport(language_code=language_code, text=text, audio_path=audio_path, audio_url=audio_url)