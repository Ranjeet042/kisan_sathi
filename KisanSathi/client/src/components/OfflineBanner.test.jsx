import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import '../i18n.js';
import OfflineBanner from './OfflineBanner.jsx';
import { enqueueChatMessage } from '../lib/outbox.js';

describe('OfflineBanner', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
  });

  it('renders nothing when online with no queued messages', () => {
    render(<OfflineBanner />);
    expect(screen.queryByText(/offline/i)).not.toBeInTheDocument();
  });

  it('shows an offline notice when the connection drops', () => {
    render(<OfflineBanner />);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByText(/offline/i)).toBeInTheDocument();
  });

  it('shows a syncing notice when back online with pending messages', async () => {
    enqueueChatMessage({ sessionId: null, message: 'queued while offline', language: 'en' });
    render(<OfflineBanner />);
    // The component polls the outbox every 2s; advance past that tick.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 2100));
    });
    expect(screen.getByText(/pending message/i)).toBeInTheDocument();
  }, 10000);
});
