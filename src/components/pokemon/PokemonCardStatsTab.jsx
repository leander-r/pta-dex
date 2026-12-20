// ============================================================
// Pokemon Card — Stats Tab
// ============================================================
// Split out of PokemonCard.jsx.

import { useState } from 'react';
import { getActualStats, calculatePokemonHP, calculateSTAB, getBaseRelationViolations, applyNature } from '../../utils/dataUtils.js';
import { HELP_BTN_STYLE } from '../common/helpBtnStyle.js';
import { useConfirmModal, useHelp, useUI } from '../../contexts/index.js';

const statBtnStyle = {
    width: '32px',
    height: '32px',
    border: '1px solid var(--border-medium)',
    borderRadius: '4px',
    background: 'var(--input-bg)',
    color: 'var(--text-primary)',
    cursor: 'pointer',
    fontSize: '16px'
};

// Breeder Bonus — one-time "NEW" nudge so the feature isn't missed on launch.
// Auto-expands the section and shows a badge until the player has opened or used it once.
const BREEDER_BONUS_SEEN_KEY = 'pta-seen-breeder-bonus';
const hasSeenBreederBonus = () => {
    try { return localStorage.getItem(BREEDER_BONUS_SEEN_KEY) === 'true'; } catch { return true; }
};
const markBreederBonusSeen = () => {
    try { localStorage.setItem(BREEDER_BONUS_SEEN_KEY, 'true'); } catch { /* ignore */ }
};

// Returns a human-readable reason string if applying `delta` to `stat` would violate Base Relation,
// or null if it wouldn't. E.g. "ATK (base 7) must stay above DEF (base 5)".
function getBaseRelationBlockReason(stat, baseStats, addedStats, delta) {
    const STAT_LABELS = { hp: 'HP', atk: 'ATK', def: 'DEF', satk: 'SATK', sdef: 'SDEF', spd: 'SPD' };
    const STATS = ['hp', 'atk', 'def', 'satk', 'sdef', 'spd'];
    const base = baseStats || {};
    const newAdded = { ...addedStats };
    newAdded[stat] = (newAdded[stat] || 0) + delta;
    const totals = {};
    for (const s of STATS) totals[s] = (base[s] || 0) + (newAdded[s] || 0);
    for (const sA of STATS) {
        for (const sB of STATS) {
            if (sA === sB) continue;
            if ((base[sA] || 0) > (base[sB] || 0) && totals[sA] <= totals[sB]) {
                return `${STAT_LABELS[sA]} (base ${base[sA] || 0}) must stay above ${STAT_LABELS[sB]} (base ${base[sB] || 0}) — Base Relation rule (PH2 p.257)`;
            }
        }
    }
    return null;
}

// Same violation check as above, but returns the conflicting stat pair + current
// totals (for a small visual comparison) instead of just a message string.
function getBaseRelationViolationPair(stat, baseStats, addedStats, delta) {
    const STATS = ['hp', 'atk', 'def', 'satk', 'sdef', 'spd'];
    const base = baseStats || {};
    const newAdded = { ...addedStats };
    newAdded[stat] = (newAdded[stat] || 0) + delta;
    const totals = {};
    for (const s of STATS) totals[s] = (base[s] || 0) + (newAdded[s] || 0);
    for (const sA of STATS) {
        for (const sB of STATS) {
            if (sA === sB) continue;
            if ((base[sA] || 0) > (base[sB] || 0) && totals[sA] <= totals[sB]) {
                return { sA, sB, totalA: totals[sA], totalB: totals[sB] };
            }
        }
    }
    return null;
}

const PokemonCardStatsTab = ({ pokemon, updatePokemon, setEditing }) => {
    const { showConfirm } = useConfirmModal();
    const { showHelp } = useHelp();
    const { setActiveTab } = useUI();

    // Breeder Bonus section: collapsed by default, but auto-expanded the first
    // time ever (or whenever this Pokémon already has a bonus set)
    const [breederBonusSeen, setBreederBonusSeen] = useState(() => hasSeenBreederBonus());
    const [showBreederBonus, setShowBreederBonus] = useState(() => {
        const hasExistingBonus = ['hp', 'atk', 'def', 'satk', 'sdef', 'spd'].some(s => (pokemon.breederBonus?.[s] || 0) > 0);
        return hasExistingBonus || !hasSeenBreederBonus();
    });
    const markBreederBonusDiscovered = () => {
        if (!breederBonusSeen) {
            markBreederBonusSeen();
            setBreederBonusSeen(true);
        }
    };

    const actualStats = getActualStats(pokemon);
    const maxHP = calculatePokemonHP(pokemon);
    const currentHP = maxHP - (pokemon.currentDamage || 0);
    const stabBonus = calculateSTAB(pokemon.level || 1);

    return (
        <div>
            {/* Homebrew toggle — lets a GM-approved homebrew Pokémon bypass the
                Base Relation rule's +/- blocking below, for builds that intentionally
                don't follow standard base-stat ordering. */}
            <label style={{
                display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px',
                cursor: 'pointer', fontSize: '12px', fontWeight: 'bold', color: 'var(--text-secondary)'
            }}>
                <input
                    type="checkbox"
                    checked={!!pokemon.homebrew}
                    onChange={(e) => updatePokemon({ homebrew: e.target.checked })}
                    style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
                🛠️ Homebrew (ignore Base Relation stat limit)
            </label>

            {/* Pre-existing Base Relation violation — offers reset as escape hatch,
                unless this is a Homebrew Pokémon intentionally breaking the rule */}
            {(() => {
                const violations = getBaseRelationViolations(pokemon);
                if (!violations.length) return null;

                if (pokemon.homebrew) {
                    return (
                        <div style={{
                            marginBottom: '12px', padding: '10px 14px', borderRadius: '8px',
                            background: 'var(--bg-light)', border: '1px solid var(--border-light)',
                            fontSize: '12px', color: 'var(--text-muted)'
                        }}>
                            ℹ️ Base Relation ignored (Homebrew): {violations.join('; ')}
                        </div>
                    );
                }

                return (
                    <div style={{
                        marginBottom: '12px', padding: '14px 16px', borderRadius: '8px',
                        background: 'var(--tint-fail-bg)', border: '1px solid var(--color-danger-text)'
                    }}>
                        <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--color-danger-text)', marginBottom: '6px' }}>
                            ⚠️ Base Relation Violated — stat allocation is stuck
                        </div>
                        <ul style={{ margin: '0 0 8px 0', paddingLeft: '18px', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                            {violations.map(v => <li key={v}>{v}</li>)}
                        </ul>
                        <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '10px' }}>
                            These violations prevent any +/− moves from being allowed. Reset the allocation to start fresh, or mark this Pokémon Homebrew above to ignore the rule.
                        </div>
                        <button
                            onClick={() => showConfirm({
                                title: 'Reset Stat Allocation',
                                message: `Clear all added stats for ${pokemon.name || pokemon.species}? All spent points will be returned.`,
                                confirmLabel: 'Reset',
                                danger: true,
                                onConfirm: () => updatePokemon({
                                    addedStats: {},
                                    statPointsAvailable: Math.max(0, (pokemon.highestLevelReached || pokemon.level || 1) - 1),
                                    statAllocationHistory: []
                                })
                            })}
                            style={{
                                padding: '5px 14px', borderRadius: '6px', border: 'none',
                                background: 'var(--color-danger-text)', color: 'white',
                                fontSize: '12px', fontWeight: 700, cursor: 'pointer'
                            }}
                        >
                            Reset Stat Allocation
                        </button>
                    </div>
                );
            })()}

            {/* Nature is already shown in Info tab — no redundant box here */}

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>Stat Allocation</div>
                <div style={{
                    marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '6px',
                    padding: '3px 8px', borderRadius: '6px',
                    background: (pokemon.statPointsAvailable || 0) > 0 ? 'var(--tint-success-bg)' : 'var(--bg-light)',
                    border: `1px solid ${(pokemon.statPointsAvailable || 0) > 0 ? 'var(--stat-hp)' : 'var(--border-light)'}`,
                    transition: 'background 0.2s, border-color 0.2s'
                }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Stat Points:</span>
                    <span style={{ fontSize: '13px', fontWeight: 'bold', color: (pokemon.statPointsAvailable || 0) > 0 ? 'var(--color-success-text)' : 'var(--text-muted)' }} title="Spend these to increase stats. Pokémon gain stat points when leveling up.">{pokemon.statPointsAvailable || 0}</span>
                </div>
                <button
                    onClick={() => showHelp('pokemon-stats')}
                    style={HELP_BTN_STYLE}
                    aria-label="Help: Pokémon Stats"
                    title="About Pokémon stat allocation"
                >?</button>
            </div>

            <div className="stat-cards-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                {(() => {
                    const natureModifiedBase = applyNature(pokemon.baseStats || { hp: 10, atk: 10, def: 10, satk: 10, sdef: 10, spd: 10 }, pokemon.nature);
                    return ['hp', 'atk', 'def', 'satk', 'sdef', 'spd'].map(stat => {
                    const statColor = `var(--stat-${stat})`;
                    const addedVal = pokemon.addedStats?.[stat] || 0;
                    const pointsLeft = pokemon.statPointsAvailable || 0;
                    const addBlockReason = (!pokemon.homebrew && pointsLeft > 0) ? getBaseRelationBlockReason(stat, natureModifiedBase, pokemon.addedStats || {}, 1) : null;
                    const removeBlockReason = (!pokemon.homebrew && addedVal > 0) ? getBaseRelationBlockReason(stat, natureModifiedBase, pokemon.addedStats || {}, -1) : null;
                    const addViolates = !!addBlockReason;
                    const removeViolates = !!removeBlockReason;
                    const minusDisabled = addedVal <= 0 || removeViolates;
                    const plusDisabled = pointsLeft <= 0 || addViolates;
                    const canAdd = pointsLeft > 0 && !addViolates;
                    return (
                    <div key={stat} className="bg-light" style={{ padding: '10px', paddingBottom: '8px', borderRadius: '8px', textAlign: 'center', boxShadow: canAdd ? `0 0 0 2px ${statColor}` : '0 1px 3px rgba(0,0,0,0.06)', borderTop: `3px solid ${statColor}`, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ fontSize: '12px', fontWeight: 'bold', color: statColor }}>
                            {stat.toUpperCase()}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }} title="Nature-modified base stat">
                            {natureModifiedBase[stat] || 10}
                        </div>
                        {/* −/+ buttons flanking the added-points counter */}
                        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '4px' }}>
                            <button
                                onClick={() => {
                                    if (!minusDisabled) {
                                        const history = [...(pokemon.statAllocationHistory || [])];
                                        const lastIdx = history.lastIndexOf(stat);
                                        if (lastIdx !== -1) history.splice(lastIdx, 1);
                                        updatePokemon({
                                            addedStats: { ...pokemon.addedStats, [stat]: addedVal - 1 },
                                            statPointsAvailable: pointsLeft + 1,
                                            statAllocationHistory: history
                                        });
                                    }
                                }}
                                disabled={minusDisabled}
                                title={removeBlockReason || undefined}
                                aria-label={`Decrease ${stat.toUpperCase()}`}
                                className="stat-alloc-btn"
                                style={{ ...statBtnStyle, opacity: minusDisabled ? 'var(--disabled-opacity)' : 1, cursor: minusDisabled ? 'not-allowed' : 'pointer', background: minusDisabled ? 'var(--border-light)' : statBtnStyle.background, color: minusDisabled ? 'var(--text-muted)' : statBtnStyle.color }}
                            >
                                −
                            </button>
                            <span aria-label={`${stat.toUpperCase()} added points`} style={{ minWidth: '28px', fontSize: '12px', fontWeight: 'bold', color: addedVal > 0 ? statColor : 'var(--text-muted)', opacity: addedVal > 0 ? 1 : 0.4 }} title="Points added from level-up bonuses">
                                {addedVal > 0 ? `+${addedVal}` : '+0'}
                            </span>
                            <button
                                onClick={() => {
                                    if (!plusDisabled) {
                                        updatePokemon({
                                            addedStats: { ...pokemon.addedStats, [stat]: addedVal + 1 },
                                            statPointsAvailable: pointsLeft - 1,
                                            statAllocationHistory: [...(pokemon.statAllocationHistory || []), stat]
                                        });
                                    }
                                }}
                                disabled={plusDisabled}
                                title={addBlockReason || undefined}
                                aria-label={`Increase ${stat.toUpperCase()}`}
                                className="stat-alloc-btn"
                                style={{ ...statBtnStyle, opacity: plusDisabled ? 'var(--disabled-opacity)' : 1, cursor: plusDisabled ? 'not-allowed' : 'pointer', background: plusDisabled ? 'var(--border-light)' : statBtnStyle.background, color: plusDisabled ? 'var(--text-muted)' : statBtnStyle.color }}
                            >
                                +
                            </button>
                        </div>
                        <div aria-label={`${stat.toUpperCase()} total`} style={{ borderTop: '1px solid var(--border-light)', marginTop: '4px', paddingTop: '4px', fontSize: '20px', fontWeight: 'bold' }} title="Total stat (base ± added). Used for damage calculations and skill checks.">
                            {actualStats[stat]}
                        </div>
                        {/* Relative-size bar so a build's shape (glass cannon vs. tank)
                            is readable at a glance, not just as six separate numbers */}
                        <div
                            aria-hidden="true"
                            title={`${actualStats[stat]} / 20`}
                            style={{ height: '4px', background: 'var(--border-light)', borderRadius: '2px', overflow: 'hidden', marginTop: '2px' }}
                        >
                            <div style={{
                                width: `${Math.min(100, Math.round((actualStats[stat] / 20) * 100))}%`,
                                height: '100%',
                                background: statColor,
                                borderRadius: '2px',
                                transition: 'width 0.3s ease'
                            }} />
                        </div>
                        {(addViolates || removeViolates) && (() => {
                            const pair = addViolates
                                ? getBaseRelationViolationPair(stat, natureModifiedBase, pokemon.addedStats || {}, 1)
                                : getBaseRelationViolationPair(stat, natureModifiedBase, pokemon.addedStats || {}, -1);
                            const maxTotal = pair ? Math.max(pair.totalA, pair.totalB, 1) : 1;
                            return (
                                <div style={{ fontSize: '11px', color: 'var(--color-danger-text)', lineHeight: 1.3, textAlign: 'center', opacity: 0.85 }}>
                                    ⚠ Base Relation
                                    {/* Tiny two-bar comparison — makes the violation visually
                                        self-evident instead of requiring a hover to read why */}
                                    {pair && (
                                        <div style={{ marginTop: '3px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                            {[['sA', pair.sA, pair.totalA], ['sB', pair.sB, pair.totalB]].map(([k, s, total]) => (
                                                <div key={k} style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                                                    <span style={{ fontSize: '9px', width: '26px', textAlign: 'right', color: `var(--stat-${s})`, fontWeight: 'bold', flexShrink: 0 }}>{s.toUpperCase()}</span>
                                                    <div style={{ flex: 1, height: '3px', background: 'var(--border-light)', borderRadius: '2px', overflow: 'hidden' }}>
                                                        <div style={{ width: `${Math.max(4, (total / maxTotal) * 100)}%`, height: '100%', background: `var(--stat-${s})` }} />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })()}
                    </div>
                    );
                });
                })()}
            </div>

            {/* Breeder Bonus — permanent base-stat bonus from Natural Edge/+ or Natural Progression.
                Collapsed by default once discovered, but auto-expanded + badged the first time ever. */}
            <div style={{
                marginTop: '10px', borderRadius: '6px', padding: '6px 10px',
                background: !breederBonusSeen ? 'var(--tint-success-bg)' : 'var(--bg-light)',
                border: `1px solid ${!breederBonusSeen ? 'var(--stat-hp)' : 'var(--border-light)'}`,
                transition: 'background 0.2s, border-color 0.2s'
            }}>
                <button
                    onClick={() => { setShowBreederBonus(v => !v); markBreederBonusDiscovered(); }}
                    style={{
                        display: 'flex', alignItems: 'center', gap: '6px', width: '100%',
                        padding: '4px 0', background: 'none', border: 'none', cursor: 'pointer',
                        fontSize: '12px', fontWeight: 'bold', color: 'var(--text-secondary)',
                        marginBottom: showBreederBonus ? '10px' : '0'
                    }}
                    aria-expanded={showBreederBonus}
                >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
                        style={{ transition: 'transform 0.15s ease', transform: showBreederBonus ? 'rotate(90deg)' : 'rotate(0deg)' }}
                        aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
                    🧬 Breeder Bonus
                    {!breederBonusSeen && (
                        <span style={{
                            fontSize: '10px', fontWeight: 800, color: 'white', background: 'var(--stat-hp)',
                            borderRadius: '10px', padding: '1px 6px', letterSpacing: '0.4px'
                        }}>NEW</span>
                    )}
                    {!showBreederBonus && (() => {
                        const bonus = pokemon.breederBonus || {};
                        const parts = ['hp', 'atk', 'def', 'satk', 'sdef', 'spd']
                            .filter(s => bonus[s] > 0)
                            .map(s => `${s.toUpperCase()} +${bonus[s]}`);
                        return (
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 'normal' }}>
                                {parts.length ? `(${parts.join(', ')})` : '(none)'}
                            </span>
                        );
                    })()}
                    <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => { e.stopPropagation(); showHelp('breeder-bonus'); }}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); showHelp('breeder-bonus'); } }}
                        style={{ ...HELP_BTN_STYLE, marginLeft: 'auto' }}
                        aria-label="Help: Breeder Bonus"
                        title="About the Breeder Bonus"
                    >?</span>
                </button>
                {showBreederBonus && (
                    <>
                        <p style={{ margin: '0 0 10px', fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                            Permanent base-stat bonus from a Breeder's Natural Edge, Natural Edge +, or Natural Progression Feature. Capped at +6 per stat — your GM tracks prerequisites, Daily/Weekly limits, and egg ownership.
                        </p>
                        <div className="stat-cards-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                            {['hp', 'atk', 'def', 'satk', 'sdef', 'spd'].map(stat => {
                                const statColor = `var(--stat-${stat})`;
                                const bonusVal = pokemon.breederBonus?.[stat] || 0;
                                const minusDisabled = bonusVal <= 0;
                                const plusDisabled = bonusVal >= 6;
                                const adjust = (delta) => {
                                    markBreederBonusDiscovered();
                                    updatePokemon({
                                        breederBonus: { ...pokemon.breederBonus, [stat]: bonusVal + delta },
                                        baseStats: { ...pokemon.baseStats, [stat]: (pokemon.baseStats?.[stat] || 10) + delta }
                                    });
                                };
                                return (
                                    <div key={stat} className="bg-light" style={{ padding: '10px', paddingBottom: '8px', borderRadius: '8px', textAlign: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', borderTop: `3px solid ${statColor}`, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                        <div style={{ fontSize: '12px', fontWeight: 'bold', color: statColor }}>
                                            {stat.toUpperCase()}
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '4px' }}>
                                            <button
                                                onClick={() => !minusDisabled && adjust(-1)}
                                                disabled={minusDisabled}
                                                title={minusDisabled ? 'No Breeder Bonus to remove' : undefined}
                                                aria-label={`Decrease ${stat.toUpperCase()} breeder bonus`}
                                                className="stat-alloc-btn"
                                                style={{ ...statBtnStyle, opacity: minusDisabled ? 'var(--disabled-opacity)' : 1, cursor: minusDisabled ? 'not-allowed' : 'pointer', background: minusDisabled ? 'var(--border-light)' : statBtnStyle.background, color: minusDisabled ? 'var(--text-muted)' : statBtnStyle.color }}
                                            >
                                                −
                                            </button>
                                            <span aria-label={`${stat.toUpperCase()} breeder bonus value`} style={{ minWidth: '28px', fontSize: '12px', fontWeight: 'bold', color: bonusVal > 0 ? statColor : 'var(--text-muted)', opacity: bonusVal > 0 ? 1 : 0.4 }} title="Permanent bonus added to this Pokémon's base stat">
                                                {bonusVal > 0 ? `+${bonusVal}` : '+0'}
                                            </span>
                                            <button
                                                onClick={() => !plusDisabled && adjust(1)}
                                                disabled={plusDisabled}
                                                title={plusDisabled ? 'Breeder Bonus capped at +6 per stat' : undefined}
                                                aria-label={`Increase ${stat.toUpperCase()} breeder bonus`}
                                                className="stat-alloc-btn"
                                                style={{ ...statBtnStyle, opacity: plusDisabled ? 'var(--disabled-opacity)' : 1, cursor: plusDisabled ? 'not-allowed' : 'pointer', background: plusDisabled ? 'var(--border-light)' : statBtnStyle.background, color: plusDisabled ? 'var(--text-muted)' : statBtnStyle.color }}
                                            >
                                                +
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}
            </div>

            <div style={{ marginTop: '8px', padding: '12px 14px', background: 'var(--bg-light)', borderRadius: '8px', border: '1px solid var(--border-light)', borderTop: '3px solid var(--stat-hp)' }}>
                <div className="stat-cards-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', textAlign: 'center' }}>
                    <div title="Maximum Hit Points = Level + (HP stat × 3)">
                        <div style={{ fontSize: '12px', color: 'var(--stat-hp)', opacity: 0.75, marginBottom: '2px' }}>Max HP</div>
                        <div style={{ fontSize: '18px', fontWeight: 'bold', color: 'var(--stat-hp)' }}>{maxHP}</div>
                    </div>
                    <div title="Same Type Attack Bonus: +0 at Lv.1–4, then +1 per 5 levels (Lv.5=+1, Lv.10=+2, Lv.15=+3 … Lv.100=+20)">
                        <div style={{ fontSize: '12px', color: 'var(--color-purple)', opacity: 0.75, marginBottom: '2px' }}>STAB Bonus</div>
                        <div style={{ fontSize: '18px', fontWeight: 'bold', color: 'var(--color-purple)' }}>+{stabBonus}</div>
                    </div>
                    <div title="Current HP after damage. When reduced to 0, the Pokémon faints.">
                        <div style={{ fontSize: '12px', color: 'var(--stat-hp)', opacity: 0.75, marginBottom: '2px' }}>Current HP</div>
                        <div style={{ fontSize: '18px', fontWeight: 'bold', color: 'var(--stat-hp)' }}>{currentHP}</div>
                    </div>
                </div>
            </div>

            <div style={{ marginTop: '8px', textAlign: 'right' }}>
                <button
                    onClick={() => { setEditing(false); setActiveTab('battle'); }}
                    title="Track damage and healing for this Pokémon in the Dice Roller tab's HP Tracker"
                    style={{ background: 'var(--tint-purple-bg)', border: '1px solid var(--tint-purple-border)', borderRadius: '12px', padding: '4px 12px', fontSize: '12px', color: 'var(--color-purple)', cursor: 'pointer', fontWeight: 'bold' }}
                >Set current HP in Dice Roller tab →</button>
            </div>
        </div>
    );
};

export default PokemonCardStatsTab;
