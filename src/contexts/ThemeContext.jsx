// ============================================================
// Theme Context
// ============================================================
// Split out of UIContext: Header (the one permanently-mounted "chrome"
// component always on screen) reads theme/compactMode here, and was
// previously re-rendering on every tab switch, Pokemon selection, and
// level-up notification because that state lived in the same context value.

import { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { safeLocalStorageGet, safeLocalStorageSet } from '../utils/storageUtils.js';

const ThemeContext = createContext(null);

export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within ThemeProvider');
    }
    return context;
};

export const ThemeProvider = ({ children }) => {
    // Theme State - respects saved preference, falls back to system preference
    const [theme, setTheme] = useState(() => {
        const saved = safeLocalStorageGet('pta-theme', null);
        const initial = saved || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        document.documentElement.setAttribute('data-theme', initial);
        return initial;
    });

    // Compact/dense UI mode
    const [compactMode, setCompactMode] = useState(() => safeLocalStorageGet('pta-compact-mode', false));
    useEffect(() => {
        document.documentElement.setAttribute('data-compact', compactMode ? 'true' : 'false');
        safeLocalStorageSet('pta-compact-mode', compactMode);
    }, [compactMode]);

    // Save theme to localStorage and apply to document
    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
        safeLocalStorageSet('pta-theme', theme);
    }, [theme]);

    const value = useMemo(() => ({
        theme,
        setTheme,
        compactMode,
        setCompactMode
    }), [theme, setTheme, compactMode, setCompactMode]);

    return (
        <ThemeContext.Provider value={value}>
            {children}
        </ThemeContext.Provider>
    );
};

export default ThemeContext;
