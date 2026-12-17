// ============================================================
// HelpContext Tests
// ============================================================

import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { HelpProvider, useHelp } from '../HelpContext.jsx';

const wrapper = ({ children }) => <HelpProvider>{children}</HelpProvider>;
const renderHelp = () => renderHook(() => useHelp(), { wrapper });

describe('HelpContext', () => {
    it('showHelp sets the topic, closeHelp clears it', () => {
        const { result } = renderHelp();
        act(() => result.current.showHelp('combat-stages'));
        expect(result.current.helpTopic).toBe('combat-stages');

        act(() => result.current.closeHelp());
        expect(result.current.helpTopic).toBeNull();
    });
});
