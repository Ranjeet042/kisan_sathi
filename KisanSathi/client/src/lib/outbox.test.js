import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  enqueueChatMessage,
  listQueuedChatMessages,
  removeQueuedChatMessage,
  queuedCount,
  flushChatOutbox,
} from '../lib/outbox.js';

beforeEach(() => {
  localStorage.clear();
});

describe('outbox', () => {
  it('starts empty', () => {
    expect(queuedCount()).toBe(0);
    expect(listQueuedChatMessages()).toEqual([]);
  });

  it('enqueues a message with a unique id and timestamp', () => {
    const item = enqueueChatMessage({ sessionId: null, message: 'hello', language: 'en' });
    expect(item.id).toBeTruthy();
    expect(item.message).toBe('hello');
    expect(item.queuedAt).toBeGreaterThan(0);
    expect(queuedCount()).toBe(1);
  });

  it('preserves FIFO order across multiple enqueues', () => {
    enqueueChatMessage({ sessionId: null, message: 'first', language: 'en' });
    enqueueChatMessage({ sessionId: null, message: 'second', language: 'en' });
    const items = listQueuedChatMessages();
    expect(items.map((i) => i.message)).toEqual(['first', 'second']);
  });

  it('removes a specific message by id without touching the rest', () => {
    const a = enqueueChatMessage({ sessionId: null, message: 'a', language: 'en' });
    const b = enqueueChatMessage({ sessionId: null, message: 'b', language: 'en' });
    removeQueuedChatMessage(a.id);
    const items = listQueuedChatMessages();
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe(b.id);
  });

  it('flushChatOutbox sends every item in order and empties the queue on success', async () => {
    enqueueChatMessage({ sessionId: null, message: 'one', language: 'en' });
    enqueueChatMessage({ sessionId: null, message: 'two', language: 'en' });
    const sender = vi.fn().mockResolvedValue({ ok: true });

    const results = await flushChatOutbox(sender);

    expect(sender).toHaveBeenCalledTimes(2);
    expect(results.every((r) => r.ok)).toBe(true);
    expect(queuedCount()).toBe(0);
  });

  it('flushChatOutbox stops at the first failure and leaves the rest queued', async () => {
    enqueueChatMessage({ sessionId: null, message: 'ok', language: 'en' });
    enqueueChatMessage({ sessionId: null, message: 'will fail', language: 'en' });
    enqueueChatMessage({ sessionId: null, message: 'never sent', language: 'en' });

    let call = 0;
    const sender = vi.fn().mockImplementation(() => {
      call += 1;
      if (call === 2) return Promise.reject(new Error('offline'));
      return Promise.resolve({ ok: true });
    });

    const results = await flushChatOutbox(sender);

    expect(sender).toHaveBeenCalledTimes(2);
    expect(results[0].ok).toBe(true);
    expect(results[1].ok).toBe(false);
    // First message removed (sent), the failed one and the untried one remain.
    expect(queuedCount()).toBe(2);
    expect(listQueuedChatMessages().map((i) => i.message)).toEqual(['will fail', 'never sent']);
  });
});
