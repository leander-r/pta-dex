// ============================================================
// ConfirmModalContext Tests
// ============================================================

import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { ConfirmModalProvider, useConfirmModal } from '../ConfirmModalContext.jsx';

const wrapper = ({ children }) => <ConfirmModalProvider>{children}</ConfirmModalProvider>;
const renderConfirmModal = () => renderHook(() => useConfirmModal(), { wrapper });

describe('ConfirmModalContext', () => {
    describe('showConfirm', () => {
        it('always resets to the default labels/danger flag, even after a previous custom call', () => {
            const { result } = renderConfirmModal();

            act(() => result.current.showConfirm({
                title: 'Delete Item', message: 'Sure?', confirmLabel: 'Delete', danger: true,
            }));
            expect(result.current.confirmModal.confirmLabel).toBe('Delete');
            expect(result.current.confirmModal.danger).toBe(true);

            // A second call with no overrides must NOT inherit the previous call's
            // confirmLabel/danger — it should fall back to the plain defaults.
            act(() => result.current.showConfirm({ title: 'Clear Notes?', message: 'Sure?' }));
            expect(result.current.confirmModal.confirmLabel).toBe('Confirm');
            expect(result.current.confirmModal.danger).toBe(false);
            expect(result.current.confirmModal.show).toBe(true);
        });
    });
});
