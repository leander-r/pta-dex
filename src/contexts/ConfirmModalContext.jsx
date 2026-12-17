// ============================================================
// Confirm Modal Context
// ============================================================
// Split out of ModalContext: showConfirm is called from ~18 components
// across the app (most of them just needing the stable callback, not the
// modal's own open/closed state), so bundling it with every other modal's
// state caused all of those components to re-render on any unrelated modal
// open/close. Isolating it here means only ConfirmModal itself (which
// renders the dialog) re-renders when confirmModal changes.

import { createContext, useContext, useState, useCallback, useMemo } from 'react';

const ConfirmModalContext = createContext(null);

export const useConfirmModal = () => {
    const context = useContext(ConfirmModalContext);
    if (!context) {
        throw new Error('useConfirmModal must be used within ConfirmModalProvider');
    }
    return context;
};

export const ConfirmModalProvider = ({ children }) => {
    const [confirmModal, setConfirmModal] = useState({
        show: false, title: '', message: '', confirmLabel: 'Confirm',
        cancelLabel: 'Cancel', danger: false, inputConfig: null,
        onConfirm: null, onCancel: null
    });

    const showConfirm = useCallback((options) => {
        setConfirmModal({
            show: true, confirmLabel: 'Confirm', cancelLabel: 'Cancel',
            danger: false, inputConfig: null, onConfirm: null, onCancel: null,
            ...options
        });
    }, []);

    const value = useMemo(() => ({
        confirmModal,
        setConfirmModal,
        showConfirm
    }), [confirmModal, setConfirmModal, showConfirm]);

    return (
        <ConfirmModalContext.Provider value={value}>
            {children}
        </ConfirmModalContext.Provider>
    );
};

export default ConfirmModalContext;
