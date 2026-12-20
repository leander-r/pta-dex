// ============================================================
// Pokemon Card — Collapsed (Roster Tile) View
// ============================================================
// The non-editing tile shown in party/reserve lists. Split out of
// PokemonCard.jsx, which renders this when `isEditing` is false.

import { useState, useMemo, useEffect, useRef } from 'react';
import { getTypeColor, getContrastTextColor } from '../../utils/typeUtils.js';
import { calculatePokemonHP } from '../../utils/dataUtils.js';
import { getPokemonDisplayImage, SHINY_RING_BOX_SHADOW, shinySparkleStyle } from '../../utils/pokemonSprite.js';
import { STATUS_CONDITIONS } from '../../data/statusConditions.js';
import { useGameData, usePokedex, useDetailModal } from '../../contexts/index.js';
import { LOYALTY_COLORS, LOYALTY_LABELS, tileMenuStyle, tileMenuItemStyle } from './pokemonCardShared.js';

// Collapsed-card avatar sprite with a load-failure fallback — without this, a blocked
// or unreachable sprite host (e.g. Showdown's CDN on a school/work network) rendered
// the browser's native broken-image icon with the Pokémon's name as visible alt text.
// `key={src}` on the caller remounts this when the sprite URL changes, so a species
// change doesn't get stuck showing a stale failure state.
const CollapsedAvatar = ({ src, alt }) => {
    const [failed, setFailed] = useState(false);
    if (!src || failed) {
        return <span style={{ fontSize: '20px', opacity: 0.35 }}>⬤</span>;
    }
    return (
        <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(true)}
            style={{ width: '42px', height: '42px', objectFit: 'cover' }}
        />
    );
};

const PokemonCardCollapsed = ({
    pokemon,
    setEditing,
    setEditTab,
    isInParty,
    canMoveToParty,
    onMoveToParty,
    onMoveToReserve,
    onMoveUp,
    onMoveDown,
    canMoveUp,
    canMoveDown,
    isDragging,
    isDragOver,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    compareMode,
    isCompareSelected,
    onToggleCompare
}) => {
    const { GAME_DATA } = useGameData();
    const { customSpecies } = usePokedex();
    const { showDetail } = useDetailModal();

    // Collapsed tile overflow menu (Move Up/Down/Party/Reserve)
    const [showTileMenu, setShowTileMenu] = useState(false);
    const tileMenuRef = useRef(null);
    // Close the collapsed-tile overflow menu on an outside click
    useEffect(() => {
        if (!showTileMenu) return;
        const handleOutsideClick = (e) => {
            if (tileMenuRef.current && !tileMenuRef.current.contains(e.target)) {
                setShowTileMenu(false);
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, [showTileMenu]);

    const maxHP = useMemo(() => calculatePokemonHP(pokemon), [pokemon]);
    const currentHP = maxHP - (pokemon.currentDamage || 0);
    // Shared between the collapsed tile and the expanded header's HP summary
    const activeStatusConditions = STATUS_CONDITIONS.filter(c => pokemon.statusConditions?.[c.key]);
    const hpRatio = maxHP > 0 ? currentHP / maxHP : 0;
    const hpColor = hpRatio > 0.5 ? 'var(--stat-hp)' : hpRatio > 0.25 ? 'var(--poke-orange)' : 'var(--danger-btn-start)';

    const primaryType = pokemon.types?.[0] || 'Normal';
    const secondaryType = pokemon.types?.[1] || null;
    const primaryColor = getTypeColor(primaryType);
    const secondaryColor = secondaryType ? getTypeColor(secondaryType) : primaryColor;

    const loyaltyLevel = pokemon.loyalty ?? 1;

    return (
        <div
            className="detail-tile pokemon-roster-tile"
            draggable={!compareMode}
            onDragStart={!compareMode ? (e) => { e.dataTransfer.effectAllowed = 'move'; onDragStart?.(pokemon.id); } : undefined}
            onDragOver={!compareMode ? (e) => { e.preventDefault(); onDragOver?.(pokemon.id); } : undefined}
            onDrop={!compareMode ? (e) => { e.preventDefault(); onDrop?.(pokemon.id); } : undefined}
            onDragEnd={!compareMode ? () => onDragEnd?.() : undefined}
            style={{
                borderTop: `4px solid ${primaryColor}`,
                boxShadow: secondaryType ? `inset 0 3px 0 -1px ${secondaryColor}` : undefined,
                opacity: isDragging ? 0.5 : 1,
                transform: isDragging ? 'scale(0.98)' : 'none',
                outline: isDragOver ? '2px dashed var(--color-purple)' : 'none',
                transition: 'opacity 0.2s, outline 0.15s, transform 0.15s',
                '--tile-glow': `${primaryColor}55`
            }}
            onClick={() => { if (!compareMode) setEditing(true); }}
        >
            {/* Top-left overlay: drag grip handle or Compare checkbox */}
            <div style={{ position: 'absolute', top: '6px', left: '6px', zIndex: 2 }}>
                {compareMode ? (
                    <input
                        type="checkbox"
                        checked={!!isCompareSelected}
                        onChange={() => onToggleCompare?.(pokemon.id)}
                        onClick={(e) => e.stopPropagation()}
                        title="Select for comparison"
                        style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                    />
                ) : (
                    // Mouse/touch-drag affordance only — it has no standalone action of its
                    // own, so it must not present as an interactive control (a keyboard/screen
                    // reader user who activated it would hear "button" and have it do nothing).
                    // The real keyboard-accessible equivalent is the Move Up/Down overflow menu.
                    <span
                        aria-hidden="true"
                        title="Drag to reorder (or use the ⋮ menu for Move Up/Down)"
                        style={{ cursor: 'grab', fontSize: '14px', color: 'var(--text-muted)', userSelect: 'none' }}
                    >
                        ⠿
                    </span>
                )}
            </div>

            {/* Top-right overlay: one-tap Move to Party/Reserve + overflow menu (reorder).
                Previously Move-to-Party/Reserve was buried a menu-level deeper than the
                equally-common Evolve/Devolve action, which gets a dedicated tab — promoted
                to its own always-visible icon button so it doesn't need discovery via ⋮ first. */}
            {!compareMode && (
                <>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            if (isInParty) { onMoveToReserve && onMoveToReserve(); }
                            else if (canMoveToParty) { onMoveToParty && onMoveToParty(); }
                        }}
                        disabled={!isInParty && !canMoveToParty}
                        title={isInParty ? 'Move to Reserve' : (canMoveToParty ? 'Move to Party' : 'Party is full (6/6)')}
                        aria-label={isInParty ? 'Move to Reserve' : 'Move to Party'}
                        className="detail-tile-remove"
                        style={{
                            position: 'absolute', top: '6px', right: '34px', zIndex: 2,
                            color: isInParty ? 'var(--poke-orange-dark)' : (canMoveToParty ? 'var(--color-success-text)' : 'var(--collapsed-btn-text)'),
                            opacity: (!isInParty && !canMoveToParty) ? 0.5 : 1,
                            cursor: (!isInParty && !canMoveToParty) ? 'not-allowed' : 'pointer'
                        }}
                    >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            {isInParty ? <path d="M5 12h14M12 5l7 7-7 7"/> : <path d="M19 12H5M12 19l-7-7 7-7"/>}
                        </svg>
                    </button>
                    {(canMoveUp || canMoveDown) && (
                    <div ref={tileMenuRef} style={{ position: 'absolute', top: '6px', right: '6px', zIndex: 2 }}>
                        <button
                            onClick={(e) => { e.stopPropagation(); setShowTileMenu(v => !v); }}
                            title="More actions"
                            className="detail-tile-remove"
                            aria-label="More actions"
                            aria-haspopup="true"
                            aria-expanded={showTileMenu}
                        >
                            ⋮
                        </button>
                        {showTileMenu && (
                            <div style={tileMenuStyle} onClick={(e) => e.stopPropagation()}>
                                {canMoveUp && (
                                    <button onClick={() => { onMoveUp(); setShowTileMenu(false); }} style={tileMenuItemStyle}>
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <polyline points="18 15 12 9 6 15"></polyline>
                                        </svg>
                                        Move Up
                                    </button>
                                )}
                                {canMoveDown && (
                                    <button onClick={() => { onMoveDown(); setShowTileMenu(false); }} style={tileMenuItemStyle}>
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <polyline points="6 9 12 15 18 9"></polyline>
                                        </svg>
                                        Move Down
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                    )}
                </>
            )}

            {/* Avatar — shiny Pokémon get a gold ring + sparkle badge so the collapsed
                tile signals rarity without needing to open the card. */}
            <div style={{ position: 'relative', marginTop: '8px' }}>
                <div className={pokemon.shiny ? 'shiny-shimmer' : ''} style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '50%',
                    background: `radial-gradient(circle at 38% 32%, rgba(255,255,255,0.45) 0%, ${primaryColor}cc 45%, ${secondaryColor}ff 100%)`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    boxShadow: pokemon.shiny
                        ? `${SHINY_RING_BOX_SHADOW}, inset 0 1px 3px rgba(255,255,255,0.3)`
                        : `0 2px 10px ${primaryColor}88, inset 0 1px 3px rgba(255,255,255,0.3)`,
                }}>
                    {(() => {
                        const img = getPokemonDisplayImage(pokemon);
                        return <CollapsedAvatar key={img} src={img} alt={pokemon.name || pokemon.species || 'Pokémon'} />;
                    })()}
                </div>
                {pokemon.shiny && (
                    <span aria-hidden="true" style={shinySparkleStyle()}>✨</span>
                )}
            </div>

            {/* Name + level */}
            <div
                title={pokemon.name || pokemon.species || 'Unknown'}
                style={{ fontWeight: 'bold', fontSize: '13px', marginTop: '6px', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
            >
                {pokemon.name || pokemon.species || 'Unknown'}
            </div>
            <div className="text-muted" style={{ fontSize: '11px' }}>
                Lv.{pokemon.level || 1}
                {customSpecies?.some(cs => cs.species === pokemon.species) && (
                    <span style={{ marginLeft: '4px' }} title="This Pokémon uses a homebrew species">🏠</span>
                )}
            </div>

            {/* Type pills */}
            <div style={{ display: 'flex', gap: '4px', marginTop: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
                {pokemon.types?.map(type => (
                    <span
                        key={type}
                        className={`type-pill-single type-${type.toLowerCase()}`}
                        style={{ color: getContrastTextColor(getTypeColor(type)), fontSize: '10px' }}
                    >
                        {type}
                    </span>
                ))}
            </div>

            {/* Compact badge row: held item / status / loyalty */}
            <div style={{ display: 'flex', gap: '5px', marginTop: '4px', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '100%' }}>
                {pokemon.heldItem && (() => {
                    const itemData = GAME_DATA?.items?.[pokemon.heldItem];
                    return (
                        <span
                            onClick={(e) => { e.stopPropagation(); if (showDetail && itemData) showDetail('item', pokemon.heldItem, itemData); }}
                            title={pokemon.heldItem}
                            style={{ fontSize: '12px', cursor: showDetail && itemData ? 'pointer' : 'default' }}
                        >
                            🎒
                        </span>
                    );
                })()}
                {activeStatusConditions.map(c => (
                    <span key={c.key} title={c.label} style={{ fontSize: '11px', cursor: 'help' }}>
                        {c.icon}
                    </span>
                ))}
                <span
                    title={`Loyalty: ${loyaltyLevel} — ${LOYALTY_LABELS[loyaltyLevel]} (GM Guide pp.10–13)`}
                    style={{ fontSize: '11px', fontWeight: 'bold', color: LOYALTY_COLORS[loyaltyLevel] }}
                >
                    ❤
                </span>
                {/* Pending stat points go un-noticed inside the Stats tab until a card is
                    opened — surface it on the tile itself so a leveled-up Pokémon doesn't
                    sit under-built for several sessions, and jump straight to Stats on tap. */}
                {(pokemon.statPointsAvailable || 0) > 0 && (
                    <span
                        onClick={(e) => { e.stopPropagation(); setEditTab?.('stats'); setEditing(true); }}
                        title={`${pokemon.statPointsAvailable} stat point${pokemon.statPointsAvailable === 1 ? '' : 's'} available — tap to spend`}
                        style={{
                            fontSize: '9px', fontWeight: 'bold', padding: '1px 5px', borderRadius: '6px',
                            background: 'var(--tint-success-bg)', color: 'var(--color-success-text)',
                            border: '1px solid var(--stat-hp)', cursor: 'pointer'
                        }}
                    >
                        +{pokemon.statPointsAvailable} STAT
                    </span>
                )}
                {/* Nature abbreviation — lets a player tell apart multiple same-species
                    Pokémon on the roster at a glance without opening each card */}
                {pokemon.nature && (
                    <span
                        title={`Nature: ${pokemon.nature}`}
                        style={{
                            fontSize: '9px', fontWeight: 'bold', padding: '1px 4px', borderRadius: '6px',
                            background: 'var(--tint-purple-bg)', color: 'var(--color-purple)',
                            border: '1px solid var(--tint-purple-border)', textTransform: 'uppercase'
                        }}
                    >
                        {pokemon.nature.slice(0, 3)}
                    </span>
                )}
            </div>

            {/* HP bar */}
            <div style={{ width: '100%', marginTop: '8px' }}>
                <div
                    role="progressbar"
                    aria-valuenow={currentHP}
                    aria-valuemin={0}
                    aria-valuemax={maxHP}
                    aria-label={`HP: ${currentHP} of ${maxHP}`}
                    style={{ height: '6px', background: 'var(--collapsed-hp-track)', borderRadius: '3px', overflow: 'hidden' }}
                >
                    <div style={{
                        width: `${Math.max(0, Math.min(100, hpRatio * 100))}%`,
                        height: '100%',
                        background: hpColor,
                        transition: 'width 0.3s ease'
                    }} />
                </div>
                <div style={{ fontSize: '10px', fontWeight: 'bold', textAlign: 'center', marginTop: '2px', color: hpColor }}>
                    {currentHP}/{maxHP}
                </div>
            </div>
        </div>
    );
};

export default PokemonCardCollapsed;
