// ============================================================
// Toast Container Component
// ============================================================
// Renders toast notifications from the global toast utility

import { useState, useEffect, useCallback, useRef } from 'react';
import toast from '../../utils/toast.js';

const ToastContainer = () => {
    const [toasts, setToasts] = useState([]);
    // Per-toast pending timers + how much time was left when last (re)scheduled — lets
    // hover/focus pause the auto-dismiss clock (WCAG 2.2.1: a time limit must be
    // extendable, not just dismissible-early) without losing track of where it was.
    const timersRef = useRef({});

    const clearTimers = (id) => {
        const t = timersRef.current[id];
        if (!t) return;
        clearTimeout(t.exitTimer);
        clearTimeout(t.removeTimer);
    };

    const scheduleTimers = useCallback((id, remaining) => {
        const exitTimer = setTimeout(() => {
            setToasts(prev => prev.map(x => x.id === id ? { ...x, exiting: true } : x));
        }, Math.max(remaining - 300, 0));
        const removeTimer = setTimeout(() => {
            setToasts(prev => prev.filter(x => x.id !== id));
            delete timersRef.current[id];
        }, remaining);
        timersRef.current[id] = { exitTimer, removeTimer, remaining, startedAt: Date.now() };
    }, []);

    useEffect(() => {
        const unsubscribe = toast.subscribe(t => {
            setToasts(prev => [...prev, { ...t, exiting: false }]);
            scheduleTimers(t.id, t.duration);
        });
        return () => {
            unsubscribe();
            Object.keys(timersRef.current).forEach(clearTimers);
        };
    }, [scheduleTimers]);

    const pauseToast = useCallback((id) => {
        const timer = timersRef.current[id];
        if (!timer) return;
        clearTimers(id);
        timer.remaining = Math.max(timer.remaining - (Date.now() - timer.startedAt), 0);
    }, []);

    const resumeToast = useCallback((id) => {
        const timer = timersRef.current[id];
        if (!timer) return;
        scheduleTimers(id, timer.remaining);
    }, [scheduleTimers]);

    const dismissToast = useCallback((id) => {
        clearTimers(id);
        delete timersRef.current[id];
        setToasts(prev => prev.map(x => x.id === id ? { ...x, exiting: true } : x));
        setTimeout(() => {
            setToasts(prev => prev.filter(x => x.id !== id));
        }, 300);
    }, []);

    if (toasts.length === 0) return null;

    const typeStyles = {
        success: { bg: '#e8f5e9', border: '#4caf50', icon: '\u2713', color: '#2e7d32' },
        error: { bg: '#ffebee', border: '#f44336', icon: '\u2717', color: '#c62828' },
        warning: { bg: '#fff3e0', border: '#ff9800', icon: '\u26A0', color: '#e65100' },
        info: { bg: '#e3f2fd', border: '#2196f3', icon: '\u2139', color: '#1565c0' }
    };

    return (
        <div style={{
            // Bottom-right, not top-right — the header's trainer selector and menu
            // buttons occupy that corner. column-reverse keeps new toasts anchored at
            // the bottom edge (closest to where they animate in from) with older ones
            // stacking upward, matching how a bottom-anchored toast stack should order.
            position: 'fixed',
            bottom: '16px',
            right: '16px',
            zIndex: 100000,
            display: 'flex',
            flexDirection: 'column-reverse',
            gap: '8px',
            maxWidth: '400px',
            width: '90vw',
            pointerEvents: 'none'
        }}>
            {toasts.map(t => {
                const s = typeStyles[t.type] || typeStyles.info;
                // Routine success/info toasts use "status" (polite) so they don't interrupt
                // the screen reader's current reading; error/warning use "alert" (assertive)
                // since those need immediate attention.
                const liveRole = (t.type === 'error' || t.type === 'warning') ? 'alert' : 'status';
                return (
                    <div
                        key={t.id}
                        role={liveRole}
                        className={`toast-notification toast-${t.type}`}
                        onMouseEnter={() => pauseToast(t.id)}
                        onMouseLeave={() => resumeToast(t.id)}
                        onFocus={() => pauseToast(t.id)}
                        onBlur={() => resumeToast(t.id)}
                        style={{
                            background: s.bg,
                            border: `2px solid ${s.border}`,
                            borderRadius: '10px',
                            padding: '12px 16px',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '10px',
                            boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
                            pointerEvents: 'auto',
                            animation: t.exiting ? 'toastOut 0.3s ease forwards' : 'toastIn 0.3s ease',
                            whiteSpace: 'pre-line',
                            fontSize: '14px',
                            lineHeight: '1.4'
                        }}
                    >
                        <span style={{
                            fontSize: '18px',
                            lineHeight: '1',
                            flexShrink: 0,
                            marginTop: '1px',
                            color: s.color
                        }}>{s.icon}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ color: s.color, fontWeight: 500 }}>
                                {t.message}
                            </span>
                            {t.action && (
                                <div style={{ marginTop: '6px' }}>
                                    <button
                                        onClick={() => {
                                            t.action.onClick();
                                            dismissToast(t.id);
                                        }}
                                        style={{
                                            padding: '3px 12px',
                                            background: s.color,
                                            color: 'white',
                                            border: 'none',
                                            borderRadius: '4px',
                                            cursor: 'pointer',
                                            fontSize: '12px',
                                            fontWeight: 700
                                        }}
                                    >
                                        {t.action.label}
                                    </button>
                                </div>
                            )}
                        </div>
                        <button
                            onClick={() => dismissToast(t.id)}
                            aria-label="Dismiss notification"
                            style={{
                                flexShrink: 0,
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                fontSize: '16px',
                                lineHeight: '1',
                                color: s.color,
                                opacity: 0.6,
                                padding: '2px 4px'
                            }}
                        >
                            ×
                        </button>
                    </div>
                );
            })}
        </div>
    );
};

export default ToastContainer;
