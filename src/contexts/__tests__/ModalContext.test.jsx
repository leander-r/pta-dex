// ============================================================
// ModalContext Tests
// ============================================================
// confirmModal/showConfirm and detailModal/showDetail moved to
// ConfirmModalContext.test.jsx / DetailModalContext.test.jsx.

import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { ModalProvider, useModal } from '../ModalContext.jsx';

const wrapper = ({ children }) => <ModalProvider>{children}</ModalProvider>;
const renderModal = () => renderHook(() => useModal(), { wrapper });

describe('ModalContext', () => {
    describe('comparison modal', () => {
        it('openComparison sets both ids and shows the modal; closeComparison clears both', () => {
            const { result } = renderModal();

            act(() => result.current.openComparison('p1', 'p2'));
            expect(result.current.showComparisonModal).toBe(true);
            expect(result.current.comparisonIds).toEqual(['p1', 'p2']);

            act(() => result.current.closeComparison());
            expect(result.current.showComparisonModal).toBe(false);
            expect(result.current.comparisonIds).toEqual([]);
        });
    });

    describe('save/load and print sheet modals', () => {
        it('open/close toggles each modal independently', () => {
            const { result } = renderModal();

            act(() => result.current.openSaveLoadModal());
            expect(result.current.showSaveLoadModal).toBe(true);
            expect(result.current.showPrintSheetModal).toBe(false);

            act(() => result.current.openPrintSheet());
            expect(result.current.showPrintSheetModal).toBe(true);
            expect(result.current.showSaveLoadModal).toBe(true); // unaffected

            act(() => result.current.closeSaveLoadModal());
            expect(result.current.showSaveLoadModal).toBe(false);
            expect(result.current.showPrintSheetModal).toBe(true); // unaffected

            act(() => result.current.closePrintSheet());
            expect(result.current.showPrintSheetModal).toBe(false);
        });
    });
});
