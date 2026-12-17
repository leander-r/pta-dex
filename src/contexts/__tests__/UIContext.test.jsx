// ============================================================
// UIContext Tests
// ============================================================
// theme/compactMode moved to ThemeContext.test.jsx; help modal moved to
// HelpContext.test.jsx.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { UIProvider, useUI } from '../UIContext.jsx';

const wrapper = ({ children }) => <UIProvider>{children}</UIProvider>;
const renderUI = () => renderHook(() => useUI(), { wrapper });

describe('UIContext', () => {
    describe('level up notification', () => {
        beforeEach(() => vi.useFakeTimers());
        afterEach(() => vi.useRealTimers());

        it('sets the notification then auto-clears after 5s', () => {
            const { result } = renderUI();
            act(() => result.current.showLevelUpNotification({ type: 'trainer', level: 2 }));
            expect(result.current.levelUpNotification).toMatchObject({ type: 'trainer', level: 2 });

            act(() => vi.advanceTimersByTime(5000));
            expect(result.current.levelUpNotification).toBeNull();
        });
    });
});
