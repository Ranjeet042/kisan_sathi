// Lightweight offline outbox for chat messages. Scope is intentionally
// narrow: this is what "offline chatbot" realistically means in a browser —
// there's no on-device LLM here (the real model runs via Gemini on the
// server), so what we *can* do offline is let a farmer keep typing
// questions, queue them locally, and auto-send + get real replies the
// moment connectivity returns. Read screens (weather, crops, schemes,
// notifications…) are handled separately by the service worker's
// StaleWhileRevalidate cache — see vite.config.js.

const KEY = 'kisansathi.chat.outbox';

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

function write(items) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* storage full or unavailable — degrade silently */
  }
}

export function enqueueChatMessage({ sessionId, message, language }) {
  const item = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, sessionId, message, language, queuedAt: Date.now() };
  write([...read(), item]);
  return item;
}

export function listQueuedChatMessages() {
  return read();
}

export function removeQueuedChatMessage(id) {
  write(read().filter((it) => it.id !== id));
}

export function queuedCount() {
  return read().length;
}

// Sends every queued message in order via `sender`, removing each on
// success. Stops at the first failure (still offline / server unreachable)
// rather than reordering the conversation.
export async function flushChatOutbox(sender) {
  const items = read();
  const results = [];
  for (const item of items) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const res = await sender(item);
      removeQueuedChatMessage(item.id);
      results.push({ item, res, ok: true });
    } catch (err) {
      results.push({ item, err, ok: false });
      break;
    }
  }
  return results;
}
