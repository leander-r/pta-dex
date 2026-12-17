// ============================================================
// DetailModalContext Tests
// ============================================================

import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { DetailModalProvider, useDetailModal } from '../DetailModalContext.jsx';

const wrapper = ({ children }) => <DetailModalProvider>{children}</DetailModalProvider>;
const renderDetailModal = () => renderHook(() => useDetailModal(), { wrapper });

describe('DetailModalContext', () => {
    describe('showDetail', () => {
        it('populates type/name/data and sets show true', () => {
            const { result } = renderDetailModal();
            act(() => result.current.showDetail('ability', 'Overgrow', { effect: 'Powers up Grass moves.' }));
            expect(result.current.detailModal).toMatchObject({
                show: true, type: 'ability', name: 'Overgrow', data: { effect: 'Powers up Grass moves.' },
            });
        });
    });
});
