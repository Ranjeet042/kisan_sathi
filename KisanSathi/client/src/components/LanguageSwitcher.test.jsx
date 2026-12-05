import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import LanguageSwitcher from './LanguageSwitcher.jsx';
import { LangProvider } from '../context/LangContext.jsx';

describe('LanguageSwitcher', () => {
  it('lists every translated language, starting with English, Hindi, Punjabi', () => {
    render(<LangProvider><LanguageSwitcher /></LangProvider>);
    const select = screen.getByRole('combobox', { name: /select language/i });
    const values = Array.from(select.options).map((o) => o.value);
    expect(values.slice(0, 3)).toEqual(['en', 'hi', 'pa']);
    expect(values).toEqual([...new Set(values)]);
    expect(values).toContain('bn');
    expect(values).toContain('ur');
  });

  it('changing the selection updates the current language', () => {
    render(<LangProvider><LanguageSwitcher /></LangProvider>);
    const select = screen.getByRole('combobox', { name: /select language/i });
    fireEvent.change(select, { target: { value: 'pa' } });
    expect(select.value).toBe('pa');
  });
});
