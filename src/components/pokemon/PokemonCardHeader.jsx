// ============================================================
// Pokemon Card — Expanded Header + Tab Bar
// ============================================================
// Split out of PokemonCard.jsx: the colored header (sprite, nickname, type
// badges, level/HP/status summary, Export/Copy menu, Cancel/OK) plus the
// edit-tab bar immediately below it. Only ever rendered while editing, so
// the Cancel/Discard snapshot can be captured via a plain lazy useState
// initializer — this component mounts exactly once per edit session.

import { useState, useMemo, useEffect, useRef } from 'react';
import { getTypeColor, getContrastTextColor } from '../../utils/typeUtils.js';
import { calculatePokemonHP } from '../../utils/dataUtils.js';
import { exportSinglePokemon, copyPokemonToClipboard } from '../../utils/exportUtils.js';
import { getPokemonSprite, SHINY_SPRITE_FILTER, SHINY_RING_BOX_SHADOW, shinySparkleStyle } from '../../utils/pokemonSprite.js';
import { STATUS_CONDITIONS } from '../../data/statusConditions.js';
import { MAX_TOTAL_MOVES } from '../../data/constants.js';
import { useGameData, useConfirmModal, useDetailModal, usePokemonContext, useUI } from '../../contexts/index.js';
import { tileMenuStyle, tileMenuItemStyle } from './pokemonCardShared.js';
import useTabListKeyboard from '../../hooks/useTabListKeyboard.js';
import useModalKeyboard from '../../hooks/useModalKeyboard.js';

const PokemonCardHeader = ({
    pokemon,
    updatePokemon,
    setEditing,
    restorePokemon,
    editTab,
    setEditTab,
    primaryColor,
    secondaryColor,
    secondaryType
}) => {
    const { GAME_DATA } = useGameData();
    const { showConfirm } = useConfirmModal();
    const { showDetail } = useDetailModal();
    const { getEvolutionOptions } = usePokemonContext();
    const { setActiveTab, setPokedexJumpTarget } = useUI();
    const handleTabKeyDown = useTabListKeyboard();

    // Snapshot taken when editing opens — used to revert on Cancel. This component
    // only mounts while isEditing is true, so a lazy initializer captures it exactly
    // once per edit session (no effect/ref needed to guard against re-capturing).
    const [snapshot] = useState(() => ({ ...pokemon }));

    // Shared by the Cancel button and Escape — the expanded card isn't a true
    // modal (no overlay, no focus trap/auto-focus, which would be wrong for an
    // inline element), so this only opts into Escape-to-close from the hook.
    const handleCancel = () => {
        const hasChanges = snapshot && JSON.stringify(snapshot) !== JSON.stringify(pokemon);
        if (hasChanges) {
            showConfirm({
                title: 'Discard Changes?',
                message: 'You have unsaved changes. Discard them and revert to the previous state?',
                confirmLabel: 'Discard',
                danger: true,
                onConfirm: () => {
                    if (restorePokemon) restorePokemon(snapshot);
                    setEditing(false);
                }
            });
        } else {
            if (snapshot && restorePokemon) restorePokemon(snapshot);
            setEditing(false);
        }
    };
    useModalKeyboard(true, handleCancel, { trapFocus: false, autoFocus: false });

    // Collapsed-tile overflow menu for Export/Copy on the expanded header
    const [showHeaderMenu, setShowHeaderMenu] = useState(false);
    const headerMenuRef = useRef(null);
    useEffect(() => {
        if (!showHeaderMenu) return;
        const handleOutsideClick = (e) => {
            if (headerMenuRef.current && !headerMenuRef.current.contains(e.target)) {
                setShowHeaderMenu(false);
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, [showHeaderMenu]);

    const maxHP = useMemo(() => calculatePokemonHP(pokemon), [pokemon]);
    const currentHP = maxHP - (pokemon.currentDamage || 0);
    const activeStatusConditions = STATUS_CONDITIONS.filter(c => pokemon.statusConditions?.[c.key]);
    const hpRatio = maxHP > 0 ? currentHP / maxHP : 0;
    const hpColor = hpRatio > 0.5 ? 'var(--stat-hp)' : hpRatio > 0.25 ? 'var(--poke-orange)' : 'var(--danger-btn-start)';

    // Expanded-view header text color, based on primary type only (the header gradient
    // starts there). White-on-everything looked uniform but 13 of 18 type colors are too
    // light for white text to clear WCAG contrast even with a text-shadow (Electric 1.49:1,
    // Ice 1.60:1, Ground 1.76:1, etc. — verified against the WCAG relative-luminance formula).
    const headerTextColor = getContrastTextColor(primaryColor);
    const headerMutedColor = headerTextColor === 'white' ? 'rgba(255,255,255,0.75)' : 'rgba(26,26,46,0.7)';

    return (
        <>
            {/* Header — solid primary-type color so text contrast stays computable
                (the old primary→secondary gradient put the header text/buttons over
                an unpredictable blend, which on e.g. Grass/Poison or Electric/Ghost
                dropped Discard's contrast under 3:1). The second type is shown via
                the type badges below and a thin two-tone strip along the bottom
                edge, not by discoloring the whole header. */}
            <div
                className="pokemon-expanded-header-bg"
                style={{
                    position: 'relative',
                    // Scrim darkens specifically where the text sits (right side), so
                    // legibility holds up on light types like Electric/Ice regardless of
                    // the base color's own luminance — the glow/color stay vivid near the
                    // sprite, which doesn't need to carry any text.
                    background: `linear-gradient(to right, transparent 0, transparent 40px, rgba(0,0,0,0.38) 130px, rgba(0,0,0,0.38) 100%), radial-gradient(circle at var(--header-glow-pos, 65px 50%), color-mix(in srgb, ${primaryColor} 55%, white) 0%, transparent 65%), ${primaryColor}`,
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), inset 0 -1px 0 rgba(0,0,0,0.1)',
                    padding: '15px',
                    paddingBottom: secondaryType ? '19px' : '15px',
                    color: headerTextColor,
                    textShadow: headerTextColor === 'white' ? '0 1px 3px rgba(0,0,0,0.5)' : 'none'
                }}
            >
                {secondaryType && (
                    <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '4px', display: 'flex' }}>
                        <div style={{ flex: 1, background: primaryColor }} />
                        <div style={{ flex: 1, background: secondaryColor }} />
                    </div>
                )}
                <div className="pokemon-expanded-header">
                    <div className="pokemon-expanded-header-left">
                        {(() => {
                            const headerSprite = getPokemonSprite(pokemon);
                            return headerSprite ? (
                                <div style={{ position: 'relative', flexShrink: 0 }}>
                                    <div
                                        className={`pokemon-expanded-sprite-backplate${pokemon.shiny ? ' shiny-shimmer' : ''}`}
                                        style={{
                                            borderRadius: '50%',
                                            background: `radial-gradient(circle at 38% 32%, rgba(255,255,255,0.45) 0%, ${primaryColor}cc 45%, ${secondaryColor}ff 100%)`,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            overflow: 'hidden',
                                            boxShadow: pokemon.shiny
                                                ? `${SHINY_RING_BOX_SHADOW}, inset 0 1px 3px rgba(255,255,255,0.3)`
                                                : `0 2px 10px ${primaryColor}88, inset 0 1px 3px rgba(255,255,255,0.3)`,
                                        }}
                                    >
                                        <img
                                            src={headerSprite}
                                            alt=""
                                            aria-hidden="true"
                                            loading="lazy"
                                            className="pokemon-expanded-sprite"
                                            style={{
                                                imageRendering: 'pixelated',
                                                objectFit: 'contain',
                                                flexShrink: 0,
                                                opacity: 1,
                                                ...(pokemon.shiny ? { filter: SHINY_SPRITE_FILTER } : null),
                                            }}
                                            onError={e => { e.target.style.visibility = 'hidden'; }}
                                        />
                                    </div>
                                    {pokemon.shiny && (
                                        <span aria-hidden="true" style={shinySparkleStyle('0', '16px')}>✨</span>
                                    )}
                                </div>
                            ) : null;
                        })()}
                        <div style={{ flex: 1, minWidth: 0 }}>
                            {/* No nickname set: show the species itself as the real field
                                value (full contrast) rather than as placeholder text, which
                                read as greyed-out/disabled against lighter type colors.
                                Styled to blend in as plain text at rest (no visible box/
                                border) — the scrim behind it carries legibility instead,
                                so it doesn't need its own translucent panel to read as an
                                input; the native focus ring still appears on click/tab. */}
                            <input
                                type="text"
                                value={pokemon.name || pokemon.species || ''}
                                onChange={(e) => updatePokemon({ name: e.target.value })}
                                placeholder={pokemon.species ? undefined : 'Nickname'}
                                className="pokemon-expanded-nickname"
                                aria-label="Pokémon nickname"
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    padding: '2px 12px',
                                    color: headerTextColor,
                                    fontSize: '16px',
                                    fontWeight: 'bold',
                                    width: '100%',
                                    boxSizing: 'border-box',
                                }}
                            />
                            {pokemon.species && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: headerMutedColor, paddingLeft: '12px', marginTop: '2px' }}>
                                    {pokemon.name && pokemon.name !== pokemon.species && (
                                        <span>{pokemon.regionalForm ? `${pokemon.regionalForm} ` : ''}{pokemon.species}</span>
                                    )}
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setPokedexJumpTarget(pokemon.species);
                                            setActiveTab('reference');
                                        }}
                                        title={`View ${pokemon.species} in the Pokédex`}
                                        aria-label={`View ${pokemon.species} in the Pokédex`}
                                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '12px', padding: 0, lineHeight: 1, color: 'inherit' }}
                                    >
                                        📖
                                    </button>
                                </div>
                            )}
                            {/* Type badges — the collapsed tile shows these, but the expanded
                                header relied on the background color alone to say "dual-type",
                                which is unreadable on e.g. Ghost/Poison and invisible to
                                colour-blind players. Same type-specific classes as the collapsed
                                tile, so they stay legible regardless of the header color. */}
                            {((pokemon.types || []).length > 0 || pokemon.shiny) && (
                                <div style={{ display: 'flex', gap: '5px', marginTop: '6px', paddingLeft: '12px', flexWrap: 'wrap' }}>
                                    {(pokemon.types || []).map(type => (
                                        <span
                                            key={type}
                                            className={`type-pill-single type-${type.toLowerCase()}`}
                                            style={{ color: getContrastTextColor(getTypeColor(type)), fontSize: '10px' }}
                                        >
                                            {type}
                                        </span>
                                    ))}
                                    {pokemon.shiny && (
                                        <span style={{
                                            fontSize: '10px',
                                            fontWeight: 'bold',
                                            padding: '3px 8px',
                                            borderRadius: '10px',
                                            background: 'linear-gradient(135deg, #ffd54a, #ffb300)',
                                            color: '#4a3200',
                                        }}>
                                            ✨ Shiny
                                        </span>
                                    )}
                                </div>
                            )}
                            {/* Level, HP, and a quick status/held-item/gender/nature summary —
                                the natural place players look first, so it doesn't require
                                opening a tab. Level is plain text now (not a translucent box
                                matching the input above it), since that box read as an editable
                                field it wasn't — editing lives in the Info tab's Set Level field. */}
                            {/* HUD-style instrument strip — a bounded translucent panel instead
                                of this row floating as loose text directly on the header gradient. */}
                            <div style={{
                                display: 'flex', alignItems: 'center', gap: '10px', marginTop: '8px', marginLeft: '12px',
                                flexWrap: 'wrap', padding: '5px 10px', borderRadius: '8px',
                                background: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)'
                            }}>
                                <span style={{ whiteSpace: 'nowrap', fontSize: '13px', fontWeight: 'bold' }}>Lv.{pokemon.level}</span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: '1 1 110px', maxWidth: '220px' }}>
                                    <div
                                        role="progressbar"
                                        aria-valuenow={currentHP}
                                        aria-valuemin={0}
                                        aria-valuemax={maxHP}
                                        aria-label={`HP: ${currentHP} of ${maxHP}`}
                                        style={{ flex: 1, height: '6px', background: 'rgba(127,127,127,0.35)', borderRadius: '3px', overflow: 'hidden' }}
                                    >
                                        <div style={{ width: `${Math.max(0, Math.min(100, hpRatio * 100))}%`, height: '100%', background: hpColor }} />
                                    </div>
                                    <span style={{ fontSize: '11px', fontWeight: 'bold', whiteSpace: 'nowrap' }}>{currentHP}/{maxHP}</span>
                                </div>
                                {pokemon.heldItem && (() => {
                                    const itemData = GAME_DATA?.items?.[pokemon.heldItem];
                                    return (
                                        <span
                                            onClick={(e) => { e.stopPropagation(); if (showDetail && itemData) showDetail('item', pokemon.heldItem, itemData); }}
                                            title={pokemon.heldItem}
                                            style={{ fontSize: '13px', cursor: showDetail && itemData ? 'pointer' : 'default' }}
                                        >
                                            🎒
                                        </span>
                                    );
                                })()}
                                {activeStatusConditions.map(c => (
                                    <span key={c.key} title={c.label} style={{ fontSize: '13px', cursor: 'help' }}>{c.icon}</span>
                                ))}
                                {pokemon.gender && pokemon.gender !== 'unknown' && (
                                    <span title={`Gender: ${pokemon.gender}`} style={{ fontSize: '13px', fontWeight: 'bold' }}>
                                        {pokemon.gender === 'male' ? '♂' : pokemon.gender === 'female' ? '♀' : '⚲'}
                                    </span>
                                )}
                                {pokemon.nature && (
                                    <span title={`Nature: ${pokemon.nature}`} style={{ fontSize: '11px', opacity: 0.85, whiteSpace: 'nowrap' }}>{pokemon.nature}</span>
                                )}
                            </div>
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexShrink: 0, alignItems: 'center' }}>
                        {/* Export & Copy are occasional actions, folded into a menu so the
                            right-hand action row stays down to 3 controls — on phones that
                            was previously wrapping onto two rows with Done alone on the
                            second. */}
                        <div ref={headerMenuRef} style={{ position: 'relative' }}>
                            <button
                                onClick={() => setShowHeaderMenu(v => !v)}
                                title="More actions (Export, Copy)"
                                aria-label="More actions"
                                aria-haspopup="true"
                                aria-expanded={showHeaderMenu}
                                className="pokemon-header-action-btn"
                                style={{ background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.35)', borderRadius: '6px', padding: '8px 12px', color: headerTextColor, cursor: 'pointer', fontSize: '16px', fontWeight: 'bold', lineHeight: 1 }}
                            >
                                ⋯
                            </button>
                            {showHeaderMenu && (
                                <div style={tileMenuStyle} onClick={(e) => e.stopPropagation()}>
                                    <button
                                        onClick={() => { exportSinglePokemon(pokemon); setShowHeaderMenu(false); }}
                                        title="Export this Pokémon as a file"
                                        style={tileMenuItemStyle}
                                    >
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
                                        </svg>
                                        Export
                                    </button>
                                    <button
                                        onClick={() => { copyPokemonToClipboard(pokemon); setShowHeaderMenu(false); }}
                                        title="Copy Pokémon data to clipboard"
                                        style={tileMenuItemStyle}
                                    >
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                                        </svg>
                                        Copy
                                    </button>
                                </div>
                            )}
                        </div>
                        <button
                            onClick={handleCancel}
                            className="pokemon-header-action-btn"
                            style={{
                                // A visible outline, not muted translucent-on-translucent —
                                // the previous styling read as a disabled button even though
                                // Cancel is always active. A faint frost tint (not fully
                                // transparent) so it shares the same glass material as ⋯/OK.
                                background: 'rgba(255,255,255,0.08)',
                                border: `2px solid ${headerTextColor === 'white' ? 'rgba(255,255,255,0.85)' : 'rgba(26,26,46,0.55)'}`,
                                borderRadius: '6px',
                                padding: '7px 13px',
                                color: headerTextColor,
                                cursor: 'pointer',
                                fontWeight: 'bold',
                                fontSize: '13px'
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={() => setEditing(false)}
                            className="pokemon-header-action-btn"
                            style={{
                                background: 'rgba(255,255,255,0.95)',
                                border: '2px solid rgba(255,255,255,0.8)',
                                borderRadius: '6px',
                                padding: '8px 22px',
                                // Fixed dark text, not a theme var — this button's own background
                                // is a fixed near-white pill regardless of page theme, so its text
                                // must contrast against white specifically. var(--bg-primary) is
                                // white in light mode too, which made this invisible.
                                color: '#1a1a1a',
                                cursor: 'pointer',
                                fontWeight: 'bold',
                                fontSize: '14px',
                                boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
                            }}
                        >
                            OK
                        </button>
                    </div>
                </div>
            </div>

            {/* Edit Tabs */}
            <div role="tablist" className="tabs pokemon-card-tabs" onKeyDown={handleTabKeyDown} style={{ padding: '0 15px', overflowX: 'auto', flexShrink: 0 }}>
                {[
                    { id: 'info',      icon: 'ℹ️',  label: 'Info'   },
                    { id: 'stats',     icon: '📊',  label: 'Stats',  badge: (pokemon.statPointsAvailable || 0) > 0 ? String(pokemon.statPointsAvailable) : null },
                    { id: 'moves',     icon: '⚔️',  label: 'Moves',  badge: (pokemon.moves || []).length > 0 ? String((pokemon.moves || []).length) : null },
                    { id: 'skills',    icon: '🎯',  label: 'Skills', badge: (() => { const n = (pokemon.pokemonSkills || []).filter(s => s.value > 0).length; return n > 0 ? String(n) : null; })() },
                    { id: 'evolution', icon: '🧬',  label: 'Evolve', badge: (() => { if (!getEvolutionOptions) return null; const { canEvolve } = getEvolutionOptions(pokemon); return canEvolve?.some(e => e.canEvolveNow) ? '↑' : null; })() },
                ].map(({ id, icon, label, badge }) => (
                    <button
                        key={id}
                        role="tab"
                        aria-selected={editTab === id}
                        tabIndex={editTab === id ? 0 : -1}
                        className={`tab ${editTab === id ? 'active' : ''}`}
                        onClick={() => setEditTab(id)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                    >
                        <span aria-hidden="true">{icon}</span> {label}
                        {badge != null && (
                            <span style={{
                                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                minWidth: '16px', height: '16px', lineHeight: '16px',
                                borderRadius: '8px', fontSize: '11px', fontWeight: 'bold',
                                background: id === 'stats' || id === 'evolution' ? 'var(--color-success-text)' : (id === 'moves' && (pokemon.moves || []).length >= MAX_TOTAL_MOVES) ? 'var(--color-success-text)' : 'var(--text-muted)',
                                color: 'white', textAlign: 'center', padding: '0 2px'
                            }}>{badge}</span>
                        )}
                    </button>
                ))}
            </div>
        </>
    );
};

export default PokemonCardHeader;
