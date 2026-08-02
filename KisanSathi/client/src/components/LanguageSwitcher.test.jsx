import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import LanguageSwitcher from './LanguageSwitcher.jsx';
import { LangProvider } from '../context/LangContext.jsx';

describe('LanguageSwitcher', () => {
  it('lists English, Hindi, and Punjabi as options', () => {
    render(<LangProvider><LanguageSwitcher /></LangProvider>);
    const select = screen.getByRole('combobox', { name: /select language/i });
    const values = Array.from(select.options).map((o) => o.value);
    expect(values).toEqual(['en', 'hi', 'pa']);
  });

  it('changing the selection updates the current language', () => {
    render(<LangProvider><LanguageSwitcher /></LangProvider>);
    const select = screen.getByRole('combobox', { name: /select language/i });
    fireEvent.change(select, { target: { value: 'pa' } });
    expect(select.value).toBe('pa');
  });
});
