// ============================================================
// ThemeContext Tests
// ============================================================

import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { ThemeProvider, useTheme } from '../ThemeContext.jsx';

const wrapper = ({ children }) => <ThemeProvider>{children}</ThemeProvider>;
const renderTheme = () => renderHook(() => useTheme(), { wrapper });

beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-compact');
});

describe('ThemeContext', () => {
    describe('theme', () => {
        it('defaults to light when no saved preference and no dark system preference', () => {
            const { result } = renderTheme();
            expect(result.current.theme).toBe('light');
            expect(document.documentElement.getAttribute('data-theme')).toBe('light');
        });

        it('restores a previously saved theme from localStorage', () => {
            localStorage.setItem('pta-theme', JSON.stringify('dark'));
            const { result } = renderTheme();
            expect(result.current.theme).toBe('dark');
        });

        it('setTheme updates both state and the document attribute, and persists it', () => {
            const { result } = renderTheme();
            act(() => result.current.setTheme('dark'));
            expect(result.current.theme).toBe('dark');
            expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
            expect(JSON.parse(localStorage.getItem('pta-theme'))).toBe('dark');
        });
    });

    describe('compactMode', () => {
        it('defaults to false and sets data-compact="false" on the document', () => {
            const { result } = renderTheme();
            expect(result.current.compactMode).toBe(false);
            expect(document.documentElement.getAttribute('data-compact')).toBe('false');
        });

        it('setCompactMode(true) flips the document attribute and persists it', () => {
            const { result } = renderTheme();
            act(() => result.current.setCompactMode(true));
            expect(document.documentElement.getAttribute('data-compact')).toBe('true');
            expect(JSON.parse(localStorage.getItem('pta-compact-mode'))).toBe(true);
        });
    });
});
