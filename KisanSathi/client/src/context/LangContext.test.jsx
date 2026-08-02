import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { toBcp47, LangProvider, useLang } from './LangContext.jsx';
import i18n from '../i18n.js';

describe('toBcp47', () => {
  it('maps Hindi to hi-IN', () => {
    expect(toBcp47('hi')).toBe('hi-IN');
  });
  it('maps Punjabi to pa-IN', () => {
    expect(toBcp47('pa')).toBe('pa-IN');
  });
  it('falls back to en-IN for English and unknown codes', () => {
    expect(toBcp47('en')).toBe('en-IN');
    expect(toBcp47('fr')).toBe('en-IN');
    expect(toBcp47(undefined)).toBe('en-IN');
  });
});

function Probe() {
  const { language, setLanguage } = useLang();
  return (
    <div>
      <span data-testid="lang">{language}</span>
      <button onClick={() => setLanguage('hi')}>set-hi</button>
      <button onClick={() => setLanguage('xx')}>set-invalid</button>
    </div>
  );
}

describe('LangProvider', () => {
  beforeEach(() => {
    localStorage.clear();
    i18n.changeLanguage('en');
  });

  it('defaults to English', () => {
    render(<LangProvider><Probe /></LangProvider>);
    expect(screen.getByTestId('lang').textContent).toBe('en');
  });

  it('updates language and persists it to localStorage', () => {
    render(<LangProvider><Probe /></LangProvider>);
    fireEvent.click(screen.getByText('set-hi'));
    expect(screen.getByTestId('lang').textContent).toBe('hi');
    expect(localStorage.getItem('kisansathi.lang')).toBe('hi');
  });

  it('ignores unsupported language codes', () => {
    render(<LangProvider><Probe /></LangProvider>);
    fireEvent.click(screen.getByText('set-invalid'));
    expect(screen.getByTestId('lang').textContent).toBe('en');
  });
});
