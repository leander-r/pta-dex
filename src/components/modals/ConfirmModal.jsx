// ============================================================
// Confirm Modal Component
// ============================================================
// Reusable confirm/prompt dialog replacing window.confirm() and window.prompt()

import { useState, useEffect } from 'react';
import useModalKeyboard from '../../hooks/useModalKeyboard.js';
import { useConfirmModal } from '../../contexts/index.js';

const DEFAULT_STATE = {
    show: false,
    title: '',
    message: '',
    confirmLabel: 'Confirm',
    cancelLabel: 'Cancel',
    danger: false,
    inputConfig: null,
    onConfirm: null,
    onCancel: null
};

const ConfirmModal = () => {
    const { confirmModal, setConfirmModal } = useConfirmModal();
    const [inputValue, setInputValue] = useState('');

    // Reset input when modal opens
    useEffect(() => {
        if (confirmModal.show) {
            setInputValue(confirmModal.inputConfig?.defaultValue || '');
        }
    }, [confirmModal.show, confirmModal.inputConfig]);

    // Dismissing the modal (×, backdrop click, Escape) must always be a safe
    // no-op — it must never run onCancel, since some callers repurpose the
    // Cancel-labeled button as a second destructive action (e.g. "Replace All").
    // Only an explicit click on that button counts as choosing it.
    const handleDismiss = () => {
        setConfirmModal({ ...DEFAULT_STATE });
    };

    const handleCancelClick = () => {
        const { onCancel } = confirmModal;
        setConfirmModal({ ...DEFAULT_STATE });
        if (onCancel) onCancel();
    };

    const handleConfirm = () => {
        const { onConfirm, inputConfig } = confirmModal;
        const value = inputConfig ? inputValue.trim() : undefined;
        setConfirmModal({ ...DEFAULT_STATE });
        if (onConfirm) onConfirm(value);
    };

    const { modalRef } = useModalKeyboard(confirmModal.show, handleDismiss);

    if (!confirmModal.show) return null;

    const { title, message, confirmLabel, cancelLabel, danger, inputConfig } = confirmModal;

    const headerBg = danger
        ? 'linear-gradient(135deg, var(--danger-btn-start), var(--danger-btn-end))'
        : 'var(--gradient-purple)';

    return (
        <div className="modal-overlay" onClick={handleDismiss} role="presentation">
            <div
                ref={modalRef}
                className="modal"
                style={{ maxWidth: 'min(95vw, 480px)', maxHeight: 'min(90vh, 700px)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
                onClick={e => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="confirm-modal-title"
            >
                <div
                    className="modal-header"
                    style={{
                        background: headerBg,
                        color: 'white',
                        margin: '-25px -25px 0 -25px',
                        padding: '18px 20px',
                        borderRadius: '17px 17px 0 0',
                        borderBottom: 'none',
                        position: 'relative',
                        zIndex: 2
                    }}
                >
                    <h3
                        id="confirm-modal-title"
                        style={{
                            margin: 0,
                            fontSize: '18px',
                            fontWeight: '800',
                            textShadow: '0 1px 2px rgba(0,0,0,0.2)'
                        }}
                    >
                        {title}
                    </h3>
                    <button
                        onClick={handleDismiss}
                        aria-label="Close modal"
                        title="Close"
                        className="modal-close-btn"
                        style={{
                            background: 'rgba(255,255,255,0.2)',
                            border: '2px solid rgba(255,255,255,0.3)',
                            fontSize: '18px',
                            cursor: 'pointer',
                            color: 'white',
                            borderRadius: '50%',
                            width: '36px',
                            height: '36px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'background 0.2s ease, transform 0.2s ease',
                            fontWeight: 'bold',
                            flexShrink: 0
                        }}
                    >
                        ×
                    </button>
                </div>

                <div className="modal-body confirm-modal-body" style={{ padding: '16px 25px 8px 25px', overflowY: 'auto', flex: 1 }}>
                    {message.split('\n').map((line, i) => (
                        <p key={i} style={{ margin: '0 0 6px 0', lineHeight: '1.5' }}>{line}</p>
                    ))}

                    {inputConfig && (
                        <input
                            type="text"
                            value={inputValue}
                            onChange={e => setInputValue(e.target.value)}
                            placeholder={inputConfig.placeholder || ''}
                            aria-label={inputConfig.label || inputConfig.placeholder || 'Input value'}
                            onKeyDown={e => { if (e.key === 'Enter') handleConfirm(); }}
                            style={{
                                width: '100%',
                                padding: '8px 12px',
                                marginTop: '10px',
                                border: '1px solid var(--border-medium)',
                                borderRadius: '6px',
                                background: 'var(--input-bg)',
                                color: 'var(--text-primary)',
                                fontSize: '14px',
                                boxSizing: 'border-box'
                            }}
                            autoFocus
                        />
                    )}
                </div>

                <div style={{
                    display: 'flex',
                    gap: '10px',
                    justifyContent: 'flex-end',
                    padding: '16px 25px',
                    position: 'relative',
                    background: 'var(--card-bg)',
                    borderTop: '1px solid var(--border-light)'
                }}>
                    <button
                        onClick={handleCancelClick}
                        style={{
                            padding: '10px 20px',
                            border: '1px solid var(--border-medium)',
                            borderRadius: '6px',
                            background: 'var(--surface-bg)',
                            color: 'var(--text-primary)',
                            cursor: 'pointer',
                            fontSize: '14px'
                        }}
                    >
                        {cancelLabel}
                    </button>
                    <button
                        onClick={handleConfirm}
                        disabled={inputConfig ? !inputValue.trim() : false}
                        style={{
                            padding: '10px 20px',
                            border: 'none',
                            borderRadius: '6px',
                            background: danger ? 'var(--danger-btn-start)' : 'var(--gradient-purple)',
                            color: 'white',
                            cursor: (inputConfig && !inputValue.trim()) ? 'not-allowed' : 'pointer',
                            fontSize: '14px',
                            fontWeight: '600',
                            opacity: (inputConfig && !inputValue.trim()) ? 0.5 : 1
                        }}
                    >
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ConfirmModal;
