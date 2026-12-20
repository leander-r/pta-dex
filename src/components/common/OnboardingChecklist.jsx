// ============================================================
// Onboarding Checklist
// ============================================================
// Extracted from MainNavigation so it can be rendered both in the
// desktop sidebar and as a mobile banner (sidebar checklist is CSS-hidden
// on mobile — bottom nav bar has no room for it).

import { useModal, useData } from '../../contexts/index.js';
import { useOnboarding } from '../../hooks/useOnboarding.js';
import { scrollToSectionWithFlash } from '../../utils/scrollUtils.js';

const OnboardingChecklist = ({ setActiveTab, layout = 'sidebar', className }) => {
    const { openSaveLoadModal } = useModal();
    const { loadDemoTrainer } = useData();
    const { steps, allDone, dismissed, dismiss } = useOnboarding();

    const showChecklist = !dismissed && !allDone;
    const showAllDone   = !dismissed && allDone;
    const blockMargin   = layout === 'sidebar' ? '10px 8px 0' : '0 0 16px';
    const doneCount = steps.filter(s => s.done).length;
    const donePct = steps.length > 0 ? Math.round((doneCount / steps.length) * 100) : 0;

    if (!showChecklist && !showAllDone) return null;

    return (
        <div className={className}>
            {showChecklist && (
                <div style={{
                    margin: blockMargin,
                    borderRadius: '8px',
                    border: '1px solid var(--tint-orange-border)',
                    overflow: 'hidden',
                    fontSize: '12px'
                }}>
                    {/* Header */}
                    <div style={{
                        position: 'relative',
                        background: 'linear-gradient(135deg, var(--poke-orange), var(--poke-orange-dark))',
                        color: 'white',
                        padding: '7px 10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontWeight: 700,
                        fontSize: '13px',
                        letterSpacing: '0.3px'
                    }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            ✦ Getting Started
                            <span style={{ fontSize: '11px', fontWeight: 700, padding: '1px 6px', borderRadius: '8px', background: 'rgba(255,255,255,0.25)' }}>
                                {doneCount}/{steps.length}
                            </span>
                        </span>
                        {/* Thin completion bar along the header's bottom edge — same
                            visual language as the quest-log progress bar */}
                        <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '3px', background: 'rgba(255,255,255,0.25)' }}>
                            <div style={{ width: `${donePct}%`, height: '100%', background: 'white', transition: 'width 0.3s ease' }} />
                        </div>
                        <button
                            onClick={dismiss}
                            aria-label="Dismiss getting started checklist"
                            style={{
                                background: 'none',
                                border: 'none',
                                color: 'rgba(255,255,255,0.85)',
                                cursor: 'pointer',
                                fontSize: '16px',
                                lineHeight: 1,
                                padding: '4px 6px',
                                minWidth: '28px',
                                minHeight: '28px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderRadius: '50%',
                                transition: 'background 0.15s ease'
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.2)'; }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
                        >✕</button>
                    </div>

                    {/* Steps */}
                    <div style={{ padding: '6px 0', background: 'var(--surface-bg)' }}>
                        {steps.map(step => (
                            step.done ? (
                                <div key={step.id} style={{
                                    padding: '5px 10px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '7px',
                                    color: 'var(--color-success-text)',
                                    fontWeight: 600
                                }}>
                                    <span style={{ flexShrink: 0 }}>✓</span>
                                    {/* No opacity dimming — it was taking --color-success-text's
                                        already-fine contrast down to ~2.8:1. Strikethrough alone
                                        clearly conveys "done". */}
                                    <span style={{ textDecoration: 'line-through' }}>{step.label}</span>
                                </div>
                            ) : (
                                <button
                                    key={step.id}
                                    onClick={() => {
                                        if (step.tab) setActiveTab(step.tab);
                                        else openSaveLoadModal();
                                        if (step.sectionId) {
                                            setTimeout(() => scrollToSectionWithFlash(step.sectionId), 50);
                                        }
                                    }}
                                    className="onboarding-step-btn"
                                    style={{
                                        width: '100%',
                                        border: 'none',
                                        textAlign: 'left',
                                        padding: '6px 10px',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'flex-start',
                                        gap: '7px',
                                        color: 'var(--text-color)',
                                        fontSize: '13px'
                                    }}
                                    title={step.tab ? `Go to ${step.tab} tab` : 'Open Save / Load'}
                                >
                                    <span style={{ flexShrink: 0, marginTop: '1px', color: 'var(--poke-orange)' }}>○</span>
                                    <span>
                                        <span style={{ display: 'block', fontWeight: 600 }}>{step.label}</span>
                                        {step.hint && (
                                            <span style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)', marginTop: '1px', lineHeight: '1.4' }}>
                                                {step.hint}
                                            </span>
                                        )}
                                    </span>
                                </button>
                            )
                        ))}
                    </div>

                    {/* Demo trainer link */}
                    <div style={{
                        padding: '6px 10px 8px',
                        background: 'var(--surface-bg)',
                        borderTop: '1px solid var(--border-light)',
                    }}>
                        <button
                            onClick={loadDemoTrainer}
                            className="onboarding-demo-btn"
                            style={{
                                width: '100%',
                                border: '1px dashed var(--border-color)',
                                borderRadius: '6px',
                                padding: '6px 8px',
                                cursor: 'pointer',
                                color: 'var(--text-muted)',
                                fontSize: '12px',
                                textAlign: 'center',
                                lineHeight: '1.4'
                            }}
                            title="Load a pre-built trainer to explore the app"
                        >
                            ★ Load example trainer
                        </button>
                    </div>
                </div>
            )}

            {showAllDone && (
                <div style={{
                    margin: blockMargin,
                    borderRadius: '8px',
                    background: 'var(--success-bg)',
                    border: '1px solid var(--success-border)',
                    fontSize: '12px',
                    overflow: 'hidden'
                }}>
                    <div style={{
                        padding: '7px 10px',
                        background: 'linear-gradient(135deg, var(--success-header-start), var(--success-header-end))',
                        color: 'white',
                        fontWeight: 700,
                        fontSize: '13px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                    }}>
                        <span>✓ Setup complete!</span>
                        <button
                            onClick={dismiss}
                            aria-label="Dismiss setup complete message"
                            style={{
                                background: 'none',
                                border: 'none',
                                color: 'rgba(255,255,255,0.85)',
                                cursor: 'pointer',
                                fontSize: '16px',
                                lineHeight: 1,
                                padding: '4px 6px',
                                minWidth: '28px',
                                minHeight: '28px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderRadius: '50%',
                                transition: 'background 0.15s ease'
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.2)'; }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
                        >✕</button>
                    </div>
                    <div style={{ padding: '8px 10px', color: 'var(--color-success-text)', lineHeight: '1.6' }}>
                        <div style={{ fontWeight: 600, marginBottom: '4px' }}>What to do next:</div>
                        <ul style={{ margin: 0, paddingLeft: '16px', opacity: 0.9 }}>
                            <li>Add more Pokémon to your party</li>
                            <li>Browse the Inventory tab for items</li>
                            <li>Set abilities &amp; held items per Pokémon</li>
                            <li>Roll dice in the Dice Roller tab</li>
                        </ul>
                    </div>
                </div>
            )}
        </div>
    );
};

export default OnboardingChecklist;
