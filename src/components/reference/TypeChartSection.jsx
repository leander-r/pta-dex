// ============================================================
// Type Chart Section Component
// ============================================================
// Interactive type effectiveness lookup with dual-type support

import { useState, useMemo } from 'react';
import { TYPE_CHART, POKEMON_TYPES, getCombinedTypeEffectiveness } from '../../data/typeChart.js';
import { getTypeColor, getContrastTextColor, getTypeIcon } from '../../utils/typeUtils.js';

// Attacker→defender multiplier for single types (dual-type stacking only ever
// multiplies these same four values, so the heatmap — one type at a time — never
// needs the 4x/0.25x tiers that getCombinedTypeEffectiveness produces for pairs).
const getSingleTypeMultiplier = (attackType, defendType) => {
    const def = TYPE_CHART[defendType];
    if (!def) return 1;
    if (def.immune.includes(attackType)) return 0;
    if (def.weak.includes(attackType)) return 2;
    if (def.resist.includes(attackType)) return 0.5;
    return 1;
};

const HEATMAP_CELL_STYLE = {
    0:   { background: '#263238', color: 'white',              label: '0' },
    0.5: { background: 'rgba(76,175,80,0.55)', color: 'white', label: '½' },
    1:   { background: 'var(--bg-light)', color: 'var(--text-muted)', label: '' },
    2:   { background: 'rgba(229,57,53,0.75)', color: 'white', label: '2' },
};

// Type badge pill used throughout the component
const TypeBadge = ({ type, size = 'md', onClick, style = {} }) => {
    const sizes = {
        sm: { padding: '2px 8px', fontSize: '12px', borderRadius: '10px' },
        md: { padding: '4px 12px', fontSize: '12px', borderRadius: '12px' },
        lg: { padding: '6px 14px', fontSize: '13px', borderRadius: '14px' }
    };
    return (
        <span
            onClick={onClick}
            style={{
                ...sizes[size],
                background: getTypeColor(type),
                color: getContrastTextColor(getTypeColor(type)),
                fontWeight: 'bold',
                // Match the same uppercase/letter-spacing/shadow "pill" language used by
                // .type-pill-single everywhere else type chips appear — this component
                // keeps its own sm/md/lg sizes (used deliberately for density reasons:
                // "lg" for the type-selector row, "sm" for the dense weak/resist/immune
                // lists), so it can't adopt the fixed-size shared class directly.
                textTransform: 'uppercase',
                letterSpacing: '0.4px',
                boxShadow: '0 2px 5px rgba(0, 0, 0, 0.2)',
                display: 'inline-flex',
                alignItems: 'center',
                cursor: onClick ? 'pointer' : 'default',
                ...style
            }}
        >
            {getTypeIcon(type)} {type}
        </span>
    );
};

// Effectiveness tier section
const EffectivenessTier = ({ label, icon, types, bgColor, borderColor, labelColor }) => {
    if (!types || types.length === 0) return null;
    return (
        <div style={{
            padding: '10px 12px',
            background: bgColor,
            borderRadius: '8px',
            border: `1px solid ${borderColor}`,
            marginBottom: '8px'
        }}>
            <div style={{
                fontSize: '12px',
                fontWeight: 'bold',
                color: labelColor,
                marginBottom: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
            }}>
                <span>{icon}</span>
                <span>{label}</span>
                <span style={{
                    marginLeft: 'auto',
                    fontSize: '12px',
                    fontWeight: 'normal',
                    opacity: 0.7
                }}>
                    {types.length} type{types.length !== 1 ? 's' : ''}
                </span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {types.map(t => (
                    <TypeBadge key={t} type={t} size="lg" />
                ))}
            </div>
        </div>
    );
};

const TypeChartSection = () => {
    const [selectedTypes, setSelectedTypes] = useState([]);
    const [showNeutral, setShowNeutral] = useState(false);
    const [showFullTable, setShowFullTable] = useState(false);
    const [showHeatmap, setShowHeatmap] = useState(false);

    // Toggle a type in selection (max 2)
    const toggleType = (type) => {
        setSelectedTypes(prev => {
            if (prev.includes(type)) {
                return prev.filter(t => t !== type);
            }
            if (prev.length >= 2) {
                // Replace oldest
                return [prev[1], type];
            }
            return [...prev, type];
        });
    };

    // Compute matchup results
    const matchup = useMemo(() => {
        if (selectedTypes.length === 0) return null;
        return getCombinedTypeEffectiveness(selectedTypes);
    }, [selectedTypes]);

    return (
        <div>
            <h3>Type Effectiveness Chart</h3>
            <p style={{ marginBottom: '15px', fontSize: '13px', color: 'var(--text-muted)' }}>
                Select 1 or 2 types to see their defensive matchups.
            </p>

            {/* Type Selector Grid */}
            <div className="section-card" style={{ marginBottom: '16px' }}>
                <div className="type-chart-grid" style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(85px, 1fr))',
                    gap: '6px'
                }}>
                    {POKEMON_TYPES.map(type => {
                        const isSelected = selectedTypes.includes(type);
                        return (
                            <button
                                key={type}
                                onClick={() => toggleType(type)}
                                style={{
                                    padding: '10px 6px',
                                    borderRadius: '8px',
                                    border: isSelected
                                        ? '3px solid var(--text-primary)'
                                        : '2px solid transparent',
                                    background: getTypeColor(type),
                                    color: getContrastTextColor(getTypeColor(type)),
                                    cursor: 'pointer',
                                    fontSize: '12px',
                                    fontWeight: 'bold',
                                    textAlign: 'center',
                                    transform: isSelected ? 'scale(1.05)' : 'scale(1)',
                                    transition: 'transform 0.15s ease, border-color 0.15s ease',
                                    boxShadow: isSelected
                                        ? '0 3px 10px rgba(0,0,0,0.3)'
                                        : '0 1px 3px rgba(0,0,0,0.15)',
                                    opacity: selectedTypes.length > 0 && !isSelected ? 0.65 : 1
                                }}
                            >
                                {getTypeIcon(type)} {type}
                            </button>
                        );
                    })}
                </div>

                {/* Selected types display */}
                {selectedTypes.length > 0 && (
                    <div style={{
                        marginTop: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        flexWrap: 'wrap'
                    }}>
                        <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-secondary)' }}>
                            Selected:
                        </span>
                        {selectedTypes.map(type => (
                            <TypeBadge
                                key={type}
                                type={type}
                                size="lg"
                                onClick={() => toggleType(type)}
                                style={{ cursor: 'pointer' }}
                            />
                        ))}
                        {selectedTypes.length < 2 && (
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                + pick a 2nd type for dual-type lookup
                            </span>
                        )}
                        {selectedTypes.length === 2 && (
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                selecting a 3rd type replaces the first
                            </span>
                        )}
                        <button
                            onClick={() => setSelectedTypes([])}
                            style={{
                                marginLeft: 'auto',
                                padding: '4px 12px',
                                borderRadius: '6px',
                                border: 'none',
                                background: 'var(--danger-btn-start)',
                                color: 'white',
                                cursor: 'pointer',
                                fontSize: '12px',
                                fontWeight: 'bold'
                            }}
                        >
                            Clear
                        </button>
                    </div>
                )}
            </div>

            {/* Matchup Results */}
            {matchup && (
                <div className="section-card-purple" style={{ marginBottom: '16px' }}>
                    <h3 className="section-title-purple" style={{ marginBottom: '4px' }}>
                        <span>🛡️</span>
                        <span style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                            {selectedTypes.map((type, i) => (
                                <span key={type} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                    {i > 0 && <span style={{ color: 'var(--text-muted)', fontWeight: 'normal' }}>/</span>}
                                    <TypeBadge type={type} size="md" />
                                </span>
                            ))}
                            <span style={{ fontWeight: 'normal', fontSize: '13px' }}>
                                Defensive Matchups
                            </span>
                        </span>
                    </h3>
                    <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '12px' }}>
                        How attacking types affect {selectedTypes.length === 2
                            ? `a ${selectedTypes[0]}/${selectedTypes[1]} Pokémon`
                            : `a ${selectedTypes[0]}-type Pokémon`
                        }
                    </p>

                    {/* 4x — Super Weak (dual-type only) */}
                    <EffectivenessTier
                        label="Super Weak (4x damage)"
                        icon="💀"
                        types={matchup.superWeak}
                        bgColor="rgba(198, 40, 40, 0.08)"
                        borderColor="rgba(229, 115, 115, 0.5)"
                        labelColor="var(--stat-atk)"
                    />

                    {/* 2x — Weak */}
                    <EffectivenessTier
                        label="Weak To (2x damage)"
                        icon="⚠️"
                        types={matchup.weak}
                        bgColor="rgba(230, 81, 0, 0.08)"
                        borderColor="rgba(255, 183, 77, 0.6)"
                        labelColor="var(--poke-orange)"
                    />

                    {/* 1x — Neutral (toggleable) */}
                    {matchup.neutral && matchup.neutral.length > 0 && (
                        <div style={{ marginBottom: '8px' }}>
                            <button
                                onClick={() => setShowNeutral(!showNeutral)}
                                style={{
                                    width: '100%',
                                    padding: '8px 12px',
                                    borderRadius: '8px',
                                    border: '1px solid var(--border-medium)',
                                    background: 'var(--bg-secondary)',
                                    cursor: 'pointer',
                                    fontSize: '12px',
                                    color: 'var(--text-secondary)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                }}
                            >
                                <span>➖</span>
                                <span>Neutral (1x) — {matchup.neutral.length} types</span>
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginLeft: 'auto', flexShrink: 0, transition: 'transform 0.2s', transform: showNeutral ? 'rotate(-90deg)' : 'rotate(90deg)' }}>
                                    <polyline points="9 18 15 12 9 6" />
                                </svg>
                            </button>
                            {showNeutral && (
                                <div style={{
                                    padding: '10px 12px',
                                    background: 'var(--bg-secondary)',
                                    borderRadius: '0 0 8px 8px',
                                    borderTop: 'none',
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    gap: '6px'
                                }}>
                                    {matchup.neutral.map(t => (
                                        <TypeBadge key={t} type={t} size="md" style={{ opacity: 0.7 }} />
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* 0.5x — Resists */}
                    <EffectivenessTier
                        label="Resists (0.5x damage)"
                        icon="🛡️"
                        types={matchup.resist}
                        bgColor="rgba(46, 125, 50, 0.08)"
                        borderColor="rgba(129, 199, 132, 0.6)"
                        labelColor="var(--stat-hp)"
                    />

                    {/* 0.25x — Super Resists (dual-type only) */}
                    <EffectivenessTier
                        label="Super Resists (0.25x damage)"
                        icon="🏰"
                        types={matchup.superResist}
                        bgColor="rgba(0, 105, 92, 0.08)"
                        borderColor="rgba(77, 182, 172, 0.5)"
                        labelColor="var(--stat-spd)"
                    />

                    {/* 0x — Immune */}
                    <EffectivenessTier
                        label="Immune To (0x damage)"
                        icon="✨"
                        types={matchup.immune}
                        bgColor="rgba(21, 101, 192, 0.08)"
                        borderColor="rgba(100, 181, 246, 0.5)"
                        labelColor="var(--stat-def)"
                    />

                    {/* Summary bar */}
                    <div style={{
                        marginTop: '4px',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        background: 'var(--bg-secondary)',
                        fontSize: '12px',
                        color: 'var(--text-muted)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '12px',
                        justifyContent: 'center'
                    }}>
                        {matchup.superWeak.length > 0 && (
                            <span style={{ color: 'var(--stat-atk)' }}>
                                <strong>{matchup.superWeak.length}</strong> super weak
                            </span>
                        )}
                        {matchup.weak.length > 0 && (
                            <span style={{ color: 'var(--poke-orange-text)' }}>
                                <strong>{matchup.weak.length}</strong> weak
                            </span>
                        )}
                        {matchup.neutral?.length > 0 && (
                            <span>
                                <strong>{matchup.neutral.length}</strong> neutral
                            </span>
                        )}
                        {matchup.resist.length > 0 && (
                            <span style={{ color: 'var(--stat-hp)' }}>
                                <strong>{matchup.resist.length}</strong> resist
                            </span>
                        )}
                        {matchup.superResist.length > 0 && (
                            <span style={{ color: 'var(--stat-spd)' }}>
                                <strong>{matchup.superResist.length}</strong> super resist
                            </span>
                        )}
                        {matchup.immune.length > 0 && (
                            <span style={{ color: 'var(--stat-def)' }}>
                                <strong>{matchup.immune.length}</strong> immune
                            </span>
                        )}
                    </div>
                </div>
            )}

            {/* Empty state */}
            {!matchup && (
                <div className="empty-state" style={{ margin: '0 0 16px 0' }}>
                    <span className="empty-state-icon">🔍</span>
                    <p className="empty-state-title">Select a type above</p>
                    <p className="empty-state-description">
                        Click one type for single-type matchups, or two types for dual-type analysis.
                    </p>
                </div>
            )}

            {/* Full Table Toggle */}
            <button
                onClick={() => setShowFullTable(!showFullTable)}
                style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-medium)',
                    background: showFullTable ? 'var(--bg-light)' : 'var(--bg-secondary)',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: 'bold',
                    color: 'var(--text-secondary)',
                    marginBottom: showFullTable ? '12px' : 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px'
                }}
            >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ flexShrink: 0, transition: 'transform 0.2s', transform: showFullTable ? 'rotate(-90deg)' : 'rotate(90deg)' }}>
                    <polyline points="9 18 15 12 9 6" />
                </svg>
                {showFullTable ? 'Hide Full Table' : 'Show Full Type Chart Table'}
            </button>

            {/* Full Table View */}
            {showFullTable && (
                <div style={{ overflowX: 'auto' }}>
                    <table style={{
                        width: '100%',
                        borderCollapse: 'collapse',
                        fontSize: '13px'
                    }}>
                        <thead>
                            <tr style={{ background: 'var(--bg-light)' }}>
                                <th style={{ padding: '10px', border: '1px solid var(--border-medium)', color: 'var(--text-primary)', textAlign: 'left', minWidth: '80px' }}>Type</th>
                                <th style={{ padding: '10px', border: '1px solid var(--border-medium)', color: 'var(--stat-atk)', textAlign: 'left' }}>Weak To (2x)</th>
                                <th style={{ padding: '10px', border: '1px solid var(--border-medium)', color: 'var(--stat-hp)', textAlign: 'left' }}>Resists (0.5x)</th>
                                <th style={{ padding: '10px', border: '1px solid var(--border-medium)', color: 'var(--stat-def)', textAlign: 'left' }}>Immune (0x)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {POKEMON_TYPES.map((type, idx) => {
                                const data = TYPE_CHART[type];
                                return (
                                    <tr
                                        key={type}
                                        style={{
                                            background: idx % 2 === 0 ? 'var(--input-bg)' : 'var(--bg-light)',
                                            cursor: 'pointer'
                                        }}
                                        onClick={() => {
                                            setSelectedTypes([type]);
                                            setShowFullTable(false);
                                            window.scrollTo({ top: 0, behavior: 'smooth' });
                                        }}
                                        title={`Click to view ${type} matchups`}
                                    >
                                        <td style={{ padding: '8px', border: '1px solid var(--border-medium)' }}>
                                            <TypeBadge type={type} size="md" />
                                        </td>
                                        <td style={{ padding: '8px', border: '1px solid var(--border-medium)' }}>
                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                                {data.weak.length > 0
                                                    ? data.weak.map(t => <TypeBadge key={t} type={t} size="sm" />)
                                                    : <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>—</span>
                                                }
                                            </div>
                                        </td>
                                        <td style={{ padding: '8px', border: '1px solid var(--border-medium)' }}>
                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                                {data.resist.length > 0
                                                    ? data.resist.map(t => <TypeBadge key={t} type={t} size="sm" />)
                                                    : <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>—</span>
                                                }
                                            </div>
                                        </td>
                                        <td style={{ padding: '8px', border: '1px solid var(--border-medium)' }}>
                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                                {data.immune.length > 0
                                                    ? data.immune.map(t => <TypeBadge key={t} type={t} size="sm" />)
                                                    : <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>—</span>
                                                }
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Heatmap Toggle */}
            <button
                onClick={() => setShowHeatmap(!showHeatmap)}
                style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-medium)',
                    background: showHeatmap ? 'var(--bg-light)' : 'var(--bg-secondary)',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: 'bold',
                    color: 'var(--text-secondary)',
                    marginTop: '8px',
                    marginBottom: showHeatmap ? '12px' : 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px'
                }}
            >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ flexShrink: 0, transition: 'transform 0.2s', transform: showHeatmap ? 'rotate(-90deg)' : 'rotate(90deg)' }}>
                    <polyline points="9 18 15 12 9 6" />
                </svg>
                {showHeatmap ? 'Hide Heatmap' : 'Show Type Chart Heatmap'}
            </button>

            {/* Heatmap View — attacking types (columns) × defending types (rows),
                one glance at the whole matrix instead of three separate badge lists
                per row in the Full Table above. */}
            {showHeatmap && (
                <div style={{ overflowX: 'auto' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '8px', textAlign: 'center' }}>
                        Columns = attacking type · Rows = defending type · hover a cell for details
                    </div>
                    <table style={{ borderCollapse: 'collapse', fontSize: '11px', margin: '0 auto' }}>
                        <thead>
                            <tr>
                                <th style={{ padding: '2px', position: 'sticky', left: 0, background: 'var(--bg-primary)' }}></th>
                                {POKEMON_TYPES.map(atk => (
                                    <th key={atk} title={atk} style={{ padding: '2px', width: '24px', height: '24px', textAlign: 'center' }}>
                                        {getTypeIcon(atk)}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {POKEMON_TYPES.map(def => (
                                <tr key={def}>
                                    <th
                                        title={def}
                                        style={{
                                            padding: '2px 6px', textAlign: 'right', whiteSpace: 'nowrap',
                                            position: 'sticky', left: 0, background: 'var(--bg-primary)'
                                        }}
                                    >
                                        {getTypeIcon(def)} {def}
                                    </th>
                                    {POKEMON_TYPES.map(atk => {
                                        const mult = getSingleTypeMultiplier(atk, def);
                                        const cell = HEATMAP_CELL_STYLE[mult];
                                        return (
                                            <td
                                                key={atk}
                                                title={`${atk} → ${def}: ${mult}×`}
                                                style={{
                                                    width: '24px', height: '24px', textAlign: 'center',
                                                    background: cell.background, color: cell.color,
                                                    fontWeight: 700, border: '1px solid var(--border-light)'
                                                }}
                                            >
                                                {cell.label}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default TypeChartSection;
