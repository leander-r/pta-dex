// ============================================================
// Pokemon Card — Moves Tab
// ============================================================
// Split out of PokemonCard.jsx.

import { useState, useMemo } from 'react';
import { getTypeColor, getContrastTextColor } from '../../utils/typeUtils.js';
import toast from '../../utils/toast.js';
import { HELP_BTN_STYLE } from '../common/helpBtnStyle.js';
import { MAX_NATURAL_MOVES, MAX_TAUGHT_MOVES, MAX_TOTAL_MOVES } from '../../data/constants.js';
import { useGameData, useModal, useDetailModal, useHelp } from '../../contexts/index.js';
import { POKEMON_TYPES_LIST } from './pokemonCardShared.js';

// Same icon set the card-export view already uses for category pills — Pokémon
// Showdown's category icons have no baked-in text, so they render identically
// across platforms, unlike OS-dependent emoji.
const CATEGORY_ICONS = {
    Physical: 'https://play.pokemonshowdown.com/sprites/categories/Physical.png',
    Special: 'https://play.pokemonshowdown.com/sprites/categories/Special.png',
    Status: 'https://play.pokemonshowdown.com/sprites/categories/Status.png'
};
const CategoryIcon = ({ category }) => (
    <img
        src={CATEGORY_ICONS[category] || CATEGORY_ICONS.Status}
        alt=""
        onError={e => { e.target.style.visibility = 'hidden'; }}
        style={{ height: '10px', width: 'auto', imageRendering: 'pixelated', borderRadius: '2px', verticalAlign: 'middle' }}
    />
);

const PokemonCardMovesTab = ({ pokemon, updatePokemon, isInParty }) => {
    const { GAME_DATA } = useGameData();
    const { showDetail } = useDetailModal();
    const { showHelp } = useHelp();
    const { setShowMoveLearnModal, setMoveLearnData, setShowCustomMoveModal, setCustomMoveForPokemon } = useModal();

    // Move selection state
    const [moveSearch, setMoveSearch] = useState('');
    const [moveTypeFilter, setMoveTypeFilter] = useState('all');
    const [moveCategoryFilter, setMoveCategoryFilter] = useState('all');
    const [moveSourceFilter, setMoveSourceFilter] = useState('all'); // 'all'|'levelup'|'tutor'|'egg'
    // Collapsed by default once a Pokémon already has moves (Browse is a lookup
    // tool at that point, not the main thing to look at); auto-expanded for a
    // fresh Pokémon with no moves yet, where Browse is the obvious next step.
    const [showMoveDropdown, setShowMoveDropdown] = useState(() => (pokemon.moves || []).length === 0);

    // Filter and sort moves for selection
    const filteredMoves = useMemo(() => {
        if (!GAME_DATA?.moves) return [];

        let moves;
        let levelUpLevels = {}; // track level for level-up moves

        if (moveSourceFilter === 'levelup') {
            const available = pokemon.availableLevelUpMoves || [];
            available.forEach(m => { levelUpLevels[m.move] = m.level; });
            moves = available
                .map(m => [m.move, GAME_DATA.moves[m.move] || { type: m.type, category: 'Physical' }])
                .filter(([name]) => name);
            // Sort by level, then alphabetically
            moves.sort((a, b) => (levelUpLevels[a[0]] ?? 999) - (levelUpLevels[b[0]] ?? 999) || a[0].localeCompare(b[0]));
        } else if (moveSourceFilter === 'tutor') {
            const available = pokemon.availableTutorMoves || [];
            moves = available
                .map(name => [name, GAME_DATA.moves[name] || {}])
                .filter(([name]) => name);
            moves.sort((a, b) => a[0].localeCompare(b[0]));
        } else if (moveSourceFilter === 'egg') {
            const available = pokemon.availableEggMoves || [];
            moves = available
                .map(name => [name, GAME_DATA.moves[name] || {}])
                .filter(([name]) => name);
            moves.sort((a, b) => a[0].localeCompare(b[0]));
        } else {
            moves = Object.entries(GAME_DATA.moves);
            moves.sort((a, b) => a[0].localeCompare(b[0]));
        }

        // Apply type filter
        if (moveTypeFilter !== 'all') {
            moves = moves.filter(([_, data]) =>
                data.type && data.type.toLowerCase() === moveTypeFilter.toLowerCase()
            );
        }

        // Apply category filter
        if (moveCategoryFilter !== 'all') {
            moves = moves.filter(([_, data]) =>
                data.category && data.category.toLowerCase() === moveCategoryFilter.toLowerCase()
            );
        }

        // Apply search filter
        if (moveSearch) {
            const search = moveSearch.toLowerCase();
            moves = moves.filter(([name, data]) =>
                name.toLowerCase().includes(search) ||
                (data.effect || '').toLowerCase().includes(search)
            );
        }

        // Cap 'all' at 100 to avoid rendering thousands of rows; source-filtered lists are already small
        if (moveSourceFilter === 'all') moves = moves.slice(0, 100);

        // Attach level info for level-up moves so the render can display it
        return moves.map(([name, data]) => [name, data, levelUpLevels[name]]);
    }, [moveSearch, moveTypeFilter, moveCategoryFilter, moveSourceFilter, GAME_DATA, pokemon.availableLevelUpMoves, pokemon.availableTutorMoves, pokemon.availableEggMoves]);

    // Helper function to add a move with specified source (natural/taught)
    const addMoveWithSource = (moveName, moveData, source) => {
        // Check if already knows move
        const alreadyKnows = pokemon.moves?.some(m =>
            m.name?.toLowerCase() === moveName?.toLowerCase()
        );
        if (alreadyKnows) {
            toast.warning(`${pokemon.name || pokemon.species} already knows ${moveName}!`);
            return;
        }

        // Check move limits based on source — Homebrew Move Economy relaxes the
        // per-category (4/4) cap but never the 8-move total.
        const naturalCount = pokemon.moves?.filter(m => m.source === 'natural').length || 0;
        const taughtCount = pokemon.moves?.filter(m => m.source === 'taught').length || 0;
        const atTotalCap = (pokemon.moves?.length || 0) >= MAX_TOTAL_MOVES;

        // If trying to add a natural move when at limit, show replacement modal
        if (source === 'natural' && ((!pokemon.homebrewMoves && naturalCount >= MAX_NATURAL_MOVES) || atTotalCap)) {
            if ((pokemon.homebrewMoves ? (pokemon.moves?.length || 0) : naturalCount) === 0) {
                toast.warning('Cannot add natural move - no moves to replace.');
                return;
            }
            // Use the shared MoveLearnModal
            setMoveLearnData({
                pokemonId: pokemon.id,
                pokemonName: pokemon.name || pokemon.species,
                newMove: {
                    move: moveName,
                    type: moveData.type,
                    category: moveData.category,
                    damage: moveData.damage,
                    frequency: moveData.frequency,
                    range: moveData.range,
                    effect: moveData.effect,
                    source: source
                },
                currentMoves: pokemon.moves || [],
                inParty: isInParty,
                source: source,
                homebrewMoves: !!pokemon.homebrewMoves
            });
            setShowMoveLearnModal(true);
            return;
        }

        // If trying to add a taught move when at limit, show replacement modal
        if (source === 'taught' && ((!pokemon.homebrewMoves && taughtCount >= MAX_TAUGHT_MOVES) || atTotalCap)) {
            if ((pokemon.homebrewMoves ? (pokemon.moves?.length || 0) : taughtCount) === 0) {
                toast.warning('Cannot add taught move - no moves to replace.');
                return;
            }
            // Use the shared MoveLearnModal
            setMoveLearnData({
                pokemonId: pokemon.id,
                pokemonName: pokemon.name || pokemon.species,
                newMove: {
                    move: moveName,
                    type: moveData.type,
                    category: moveData.category,
                    damage: moveData.damage,
                    frequency: moveData.frequency,
                    range: moveData.range,
                    effect: moveData.effect,
                    source: source
                },
                currentMoves: pokemon.moves || [],
                inParty: isInParty,
                source: source,
                homebrewMoves: !!pokemon.homebrewMoves
            });
            setShowMoveLearnModal(true);
            return;
        }

        updatePokemon({
            moves: [...(pokemon.moves || []), {
                name: moveName,
                type: moveData.type,
                category: moveData.category,
                damage: moveData.damage,
                frequency: moveData.frequency,
                range: moveData.range,
                effect: moveData.effect,
                source: source
            }]
        });

        setMoveSearch('');
        setMoveTypeFilter('all');
        setMoveCategoryFilter('all');
    };

    // Calculate current move counts for UI
    const naturalMoveCount = pokemon.moves?.filter(m => m.source === 'natural').length || 0;
    const taughtMoveCount = pokemon.moves?.filter(m => m.source === 'taught').length || 0;
    // Homebrew Move Economy: when enabled, the 4/4 natural-vs-taught split is ignored and
    // only the 8-move total is enforced. Looser than the real "Natural Move Economy"
    // Feature, which is asymmetric (a Taught move may only fill a Natural slot if it's
    // also in the Pokémon's own Egg/Level-Up movepool) — this toggle is an explicitly
    // homebrew simplification, not a faithful implementation of that Feature.
    const homebrewMoves = !!pokemon.homebrewMoves;
    const naturalAtCap = !homebrewMoves && naturalMoveCount >= MAX_NATURAL_MOVES;
    const taughtAtCap = !homebrewMoves && taughtMoveCount >= MAX_TAUGHT_MOVES;
    const totalAtCap = (pokemon.moves?.length || 0) >= MAX_TOTAL_MOVES;
    const canReplaceNatural = homebrewMoves ? (pokemon.moves?.length || 0) > 0 : naturalMoveCount > 0;
    const canReplaceTaught = homebrewMoves ? (pokemon.moves?.length || 0) > 0 : taughtMoveCount > 0;

    return (
        <div>
            {/* Known Moves section */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>Known Moves</span>
                <button
                    onClick={() => showHelp('move-slots')}
                    style={HELP_BTN_STYLE}
                    aria-label="Help: Move Slots"
                    title="About move slots"
                >?</button>
                <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px' }}>
                    <span style={{ fontSize: '12px', fontWeight: 'bold', padding: '2px 8px', borderRadius: '5px', background: naturalAtCap ? 'var(--tint-fail-bg)' : 'var(--tint-success-bg)', color: naturalAtCap ? 'var(--color-danger-text)' : 'var(--stat-hp)', border: `1px solid ${naturalAtCap ? 'var(--color-danger-text)' : 'var(--stat-hp)'}` }} title={homebrewMoves ? `Natural moves: ${naturalMoveCount} (no per-category cap while Homebrew Move Economy is on)` : `Natural moves: ${naturalMoveCount} of ${MAX_NATURAL_MOVES}`}>Nat {naturalMoveCount}{!homebrewMoves && `/${MAX_NATURAL_MOVES}`}</span>
                    <span style={{ fontSize: '12px', fontWeight: 'bold', padding: '2px 8px', borderRadius: '5px', background: taughtAtCap ? 'var(--tint-fail-bg)' : 'var(--tint-purple-bg)', color: taughtAtCap ? 'var(--color-danger-text)' : 'var(--color-taught)', border: `1px solid ${taughtAtCap ? 'var(--color-danger-text)' : 'var(--color-taught)'}` }} title={homebrewMoves ? `Taught moves: ${taughtMoveCount} (no per-category cap while Homebrew Move Economy is on)` : `Taught moves: ${taughtMoveCount} of ${MAX_TAUGHT_MOVES}`}>Taught {taughtMoveCount}{!homebrewMoves && `/${MAX_TAUGHT_MOVES}`}</span>
                    <span style={{ fontSize: '12px', fontWeight: 'bold', padding: '2px 8px', borderRadius: '5px', background: totalAtCap ? 'var(--tint-fail-bg)' : 'var(--bg-light)', color: totalAtCap ? 'var(--color-danger-text)' : 'var(--text-muted)', border: `1px solid ${totalAtCap ? 'var(--color-danger-text)' : 'var(--border-medium)'}` }} title={`Total moves: ${pokemon.moves?.length || 0} of ${MAX_TOTAL_MOVES}`}>Total {pokemon.moves?.length || 0}/{MAX_TOTAL_MOVES}</span>
                </div>
            </div>

            {/* Homebrew Move Economy toggle — inspired by the real "Natural Move Economy"
                Feature (Hatcher, 16 SDEF), but looser: lets any mix of moves fill the 8
                slots with no per-category cap, rather than that Feature's actual asymmetric
                rule (Taught moves may only fill a Natural slot if also in the Pokémon's own
                Egg/Level-Up movepool). Labeled "Homebrew" on-screen for exactly this reason. */}
            <label style={{
                display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px',
                cursor: 'pointer', fontSize: '12px', fontWeight: 'bold', color: 'var(--text-secondary)'
            }}>
                <input
                    type="checkbox"
                    checked={homebrewMoves}
                    onChange={(e) => updatePokemon({ homebrewMoves: e.target.checked })}
                    style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
                🛠️ Homebrew (ignore 4 Natural / 4 Taught split — any mix, up to 8 total)
            </label>

            {(pokemon.moves || []).length === 0 && !showMoveDropdown && (
                <div className="empty-state" style={{ padding: '18px 16px', marginBottom: '10px' }}>
                    <span className="empty-state-icon" style={{ fontSize: '28px' }}>⚔️</span>
                    <p className="empty-state-title" style={{ fontSize: '13px' }}>No moves learned yet</p>
                    <p className="empty-state-description">Use the <strong>Browse</strong> panel below to search for moves, or pick a source filter to see species-specific options.</p>
                </div>
            )}

            {(pokemon.moves || []).length > 0 && (
                <div className="detail-tile-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', marginBottom: '10px' }}>
                    {(pokemon.moves || []).map((move, idx) => (
                        <div
                            key={idx}
                            className="detail-tile-filled move-card"
                            title={showDetail ? `Click to view ${move.name} details` : undefined}
                            style={{
                                borderTop: `3px solid ${getTypeColor(move.type)}`,
                                background: `${getTypeColor(move.type)}18`,
                                cursor: showDetail ? 'pointer' : 'default'
                            }}
                            onClick={() => {
                                if (showDetail) {
                                    const moveData = GAME_DATA?.moves?.[move.name] || move;
                                    showDetail('move', move.name, { ...moveData, type: move.type });
                                }
                            }}
                        >
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    const removedMove = move;
                                    const removedIdx = idx;
                                    const newMoves = [...(pokemon.moves || [])];
                                    newMoves.splice(idx, 1);
                                    updatePokemon({ moves: newMoves });
                                    toast.show(`Removed ${removedMove.name}`, 'info', 5000, {
                                        label: 'Undo',
                                        onClick: () => {
                                            const restored = [...(pokemon.moves || [])].filter(m => m.name !== removedMove.name);
                                            restored.splice(removedIdx, 0, removedMove);
                                            updatePokemon({ moves: restored });
                                        }
                                    });
                                }}
                                className="detail-tile-remove"
                                aria-label={`Remove ${move.name}`}
                                title={`Remove ${move.name}`}
                            >
                                ✕
                            </button>
                            <div style={{ fontWeight: 'bold', fontSize: '13px' }}>{move.name}</div>
                            <span style={{ padding: '1px 8px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', background: getTypeColor(move.type), color: getContrastTextColor(getTypeColor(move.type)) }}>{move.type}</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                <span style={{
                                    fontSize: '10px', fontWeight: 'bold', padding: '1px 5px',
                                    borderRadius: '4px',
                                    background: move.source === 'taught' ? 'var(--color-taught)'
                                        : move.source === 'egg' ? 'var(--stat-satk)'
                                        : move.source === 'custom' ? 'var(--stat-spd)'
                                        : 'var(--stat-hp)',
                                    color: 'white'
                                }}>{move.source === 'taught' ? 'Taught' : move.source === 'egg' ? 'Egg' : move.source === 'custom' ? 'Custom' : 'Nat'}</span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '1px 5px', borderRadius: '8px', fontSize: '10px', fontWeight: 'bold', background: move.category === 'Physical' ? 'var(--move-cat-physical)' : move.category === 'Special' ? 'var(--move-cat-special)' : 'var(--move-cat-status)', color: 'white' }}><CategoryIcon category={move.category} /> {move.category || 'Status'}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                {move.damage && (
                                    <span style={{ fontSize: '11px', fontWeight: 'bold', padding: '1px 6px', borderRadius: '4px', background: 'var(--tint-orange-bg)', color: 'var(--poke-orange-text)', border: '1px solid var(--tint-orange-border)' }}>
                                        {move.damage}
                                    </span>
                                )}
                                <span className="text-muted" style={{ fontSize: '11px' }}>
                                    {(() => { const f = GAME_DATA?.moves?.[move.name]?.frequency || move.frequency || 'At-Will'; return f.charAt(0).toUpperCase() + f.slice(1); })()}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {((pokemon.moves || []).length < MAX_TOTAL_MOVES || naturalMoveCount > 0 || taughtMoveCount > 0) && (
                <div style={{ marginTop: '14px' }}>
                {/* Browse toggle — chevron divider style */}
                <button
                    onClick={() => setShowMoveDropdown(!showMoveDropdown)}
                    style={{
                        display: 'flex', alignItems: 'center', gap: '6px', width: '100%',
                        padding: '6px 10px', background: 'var(--bg-light)', border: '1px solid var(--border-light)',
                        borderRadius: showMoveDropdown ? '6px 6px 0 0' : '6px',
                        cursor: 'pointer', fontSize: '12px', fontWeight: 700,
                        color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px',
                        transition: 'border-radius 0.15s'
                    }}
                    aria-expanded={showMoveDropdown}
                >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
                        style={{ transition: 'transform 0.15s ease', transform: showMoveDropdown ? 'rotate(90deg)' : 'rotate(0deg)', flexShrink: 0 }}
                        aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
                    Browse Moves
                </button>
                {showMoveDropdown && (
                <div className="add-move-panel" style={{ padding: '10px 12px', border: '1px solid var(--border-light)', borderTop: 'none', borderRadius: '0 0 6px 6px', background: 'var(--bg-light)' }}>

                    {(pokemon.moves?.length || 0) >= MAX_TOTAL_MOVES && (
                        <div style={{ padding: '6px 10px', background: 'var(--tint-fail-bg)', border: '1px solid var(--tint-fail-border)', borderRadius: '4px', fontSize: '12px', color: 'var(--color-danger-text)', marginBottom: '8px' }}>
                            ⚠ All {MAX_TOTAL_MOVES} move slots full — adding a new move will replace an existing one.
                        </div>
                    )}

                    {/* Search Input */}
                    <div style={{ position: 'relative', marginBottom: '10px' }}>
                        <input
                            type="text"
                            value={moveSearch}
                            aria-label="Search moves by name or effect"
                            onChange={(e) => {
                                setMoveSearch(e.target.value);
                                setShowMoveDropdown(true);
                            }}
                            onFocus={() => setShowMoveDropdown(true)}
                            placeholder="Search moves by name or effect..."
                            style={{
                                width: '100%',
                                padding: '10px',
                                paddingRight: moveSearch ? '32px' : '10px',
                                borderRadius: '6px',
                                border: '1px solid var(--border-medium)',
                                boxSizing: 'border-box',
                                background: 'var(--input-bg)',
                                color: 'var(--text-primary)'
                            }}
                        />
                        {moveSearch && (
                            <button
                                onClick={() => setMoveSearch('')}
                                style={{
                                    position: 'absolute',
                                    right: '8px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'var(--text-muted)',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '50%',
                                    width: '20px',
                                    height: '20px',
                                    cursor: 'pointer',
                                    fontSize: '12px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                }}
                                aria-label="Clear move search"
                            >✕</button>
                        )}
                    </div>

                    {/* Source Filter Pills */}
                    {(() => {
                        const hasLevelUp = (pokemon.availableLevelUpMoves?.length || 0) > 0;
                        const hasTutor   = (pokemon.availableTutorMoves?.length  || 0) > 0;
                        const hasEgg     = (pokemon.availableEggMoves?.length    || 0) > 0;
                        const sources = [
                            { key: 'all',     label: 'All',      count: null },
                            { key: 'levelup', label: 'Level Up', count: pokemon.availableLevelUpMoves?.length || 0, show: hasLevelUp },
                            { key: 'tutor',   label: 'Tutor',    count: pokemon.availableTutorMoves?.length  || 0, show: hasTutor  },
                            { key: 'egg',     label: 'Egg',      count: pokemon.availableEggMoves?.length    || 0, show: hasEgg    },
                        ].filter(s => s.key === 'all' || s.show);
                        if (sources.length <= 1) return (
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px', padding: '5px 8px', background: 'var(--bg-light)', borderRadius: '5px', border: '1px dashed var(--border-medium)' }}>
                                No species-specific moves found. Search below to add any move manually.
                            </div>
                        );
                        return (
                            <div role="group" aria-label="Filter moves by source" style={{ display: 'flex', gap: '4px', marginBottom: '10px', overflowX: 'auto', flexShrink: 0, paddingBottom: '2px' }}>
                                {sources.map(({ key, label, count }) => {
                                    const active = moveSourceFilter === key;
                                    return (
                                        <button
                                            key={key}
                                            onClick={() => { setMoveSourceFilter(key); setShowMoveDropdown(true); }}
                                            style={{
                                                padding: '5px 12px',
                                                borderRadius: '12px',
                                                border: '1px solid',
                                                borderColor: active ? 'var(--color-purple)' : 'var(--border-light)',
                                                background: active ? 'var(--color-purple)' : 'var(--bg-primary)',
                                                color: active ? 'white' : 'var(--text-secondary)',
                                                fontSize: '12px',
                                                fontWeight: active ? 'bold' : 'normal',
                                                cursor: 'pointer',
                                                transition: 'all 0.15s ease',
                                            }}
                                        >
                                            {label}{count != null ? ` (${count})` : ''}
                                        </button>
                                    );
                                })}
                            </div>
                        );
                    })()}

                    {/* Filter Controls — framed together with source pills */}
                    <div style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-light)', borderRadius: '6px', padding: '8px 10px', marginBottom: '10px' }}>
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                            {/* Type Filter */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <span className="text-muted" style={{ fontSize: '12px', fontWeight: 'bold' }}>Type:</span>
                                <select
                                    value={moveTypeFilter}
                                    onChange={(e) => setMoveTypeFilter(e.target.value)}
                                    style={{
                                        padding: '4px 8px',
                                        borderRadius: '4px',
                                        border: '1px solid var(--border-medium)',
                                        fontSize: '12px',
                                        cursor: 'pointer',
                                        background: moveTypeFilter !== 'all' ? getTypeColor(moveTypeFilter) : 'var(--input-bg)',
                                        color: moveTypeFilter !== 'all' ? getContrastTextColor(getTypeColor(moveTypeFilter)) : 'var(--text-primary)'
                                    }}
                                >
                                    <option value="all">All</option>
                                    {POKEMON_TYPES_LIST.map(type => (
                                        <option key={type} value={type}>{type}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Category Filter */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <span className="text-muted" style={{ fontSize: '12px', fontWeight: 'bold' }}>Cat:</span>
                                <select
                                    value={moveCategoryFilter}
                                    onChange={(e) => setMoveCategoryFilter(e.target.value)}
                                    style={{
                                        padding: '4px 8px',
                                        borderRadius: '4px',
                                        border: '1px solid var(--border-medium)',
                                        fontSize: '12px',
                                        cursor: 'pointer',
                                        background: 'var(--input-bg)',
                                        color: 'var(--text-primary)'
                                    }}
                                >
                                    <option value="all">All</option>
                                    <option value="Physical">Physical</option>
                                    <option value="Special">Special</option>
                                    <option value="Status">Status</option>
                                </select>
                            </div>

                            <span className="text-light" style={{ fontSize: '12px', marginLeft: 'auto' }}>
                                {filteredMoves.length}{moveSourceFilter === 'all' && !moveSearch && moveTypeFilter === 'all' && moveCategoryFilter === 'all' ? ' of all' : ''} moves
                            </span>
                        </div>
                        {moveSourceFilter === 'all' && !moveSearch && moveTypeFilter === 'all' && moveCategoryFilter === 'all' && (
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '5px' }}>
                                Showing first 100 — search or filter to narrow
                            </div>
                        )}
                    </div>

                    {/* Legend for the N / T add buttons below — hover tooltips alone miss touch devices */}
                    {filteredMoves.length > 0 && (
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <span aria-hidden="true" style={{ width: '14px', height: '14px', borderRadius: '50%', background: 'var(--stat-hp)', color: 'white', fontSize: '9px', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>N</span>
                                Add as Natural
                            </span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <span aria-hidden="true" style={{ width: '14px', height: '14px', borderRadius: '50%', background: 'var(--color-taught)', color: 'white', fontSize: '9px', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>T</span>
                                Add as Taught
                            </span>
                        </div>
                    )}

                    {/* Homebrew moves aren't in any premade movepool, so they need their own entry point */}
                    <button
                        onClick={() => {
                            setCustomMoveForPokemon(pokemon.id);
                            setShowCustomMoveModal(true);
                        }}
                        style={{
                            width: '100%', padding: '7px 10px', marginBottom: '10px',
                            background: 'var(--bg-primary)', border: '1px dashed var(--color-purple)',
                            borderRadius: '6px', color: 'var(--color-purple)', fontSize: '12px',
                            fontWeight: 'bold', cursor: 'pointer'
                        }}
                    >
                        + Create Custom Move
                    </button>

                    {/* Move List */}
                    {showMoveDropdown && (filteredMoves.length > 0 || moveSearch || moveTypeFilter !== 'all' || moveCategoryFilter !== 'all' || moveSourceFilter !== 'all') && (
                        <div className="move-list-container" style={{
                            maxHeight: '300px',
                            overflowY: 'auto',
                            borderRadius: '6px'
                        }}>
                            {filteredMoves.length > 0 ? (
                                filteredMoves.map(([name, data, moveLevel]) => {
                                const isKnown = (pokemon.moves || []).some(m => m.name?.toLowerCase() === name.toLowerCase());
                                return (
                                    <div
                                        key={name}
                                        className="move-list-item"
                                        style={{
                                            padding: '8px 10px',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'flex-start'
                                        }}
                                    >
                                        <div style={{ flex: 1 }}>
                                            <span
                                                style={{ fontWeight: 'bold', fontSize: '13px', cursor: showDetail ? 'pointer' : 'default', color: showDetail ? 'var(--color-purple)' : 'inherit' }}
                                                onClick={() => { if (showDetail) showDetail('move', name, { ...data, type: data.type }); }}
                                                title={showDetail ? `View ${name} details` : undefined}
                                            >{name}</span>
                                            {isKnown && <span style={{ fontSize: '12px', color: 'var(--stat-hp)', fontWeight: 600, marginLeft: '5px' }}>✓</span>}
                                            {moveLevel != null && (
                                                <span style={{ fontSize: '12px', color: 'var(--text-muted)', marginLeft: '5px' }}>Lv.{moveLevel === 0 ? 'E' : moveLevel}</span>
                                            )}
                                            <div className="text-muted" style={{ fontSize: '12px' }}>
                                                {data.damage
                                                    ? <span style={{ fontWeight: 'bold', color: 'var(--poke-orange-text)' }}>{data.damage}</span>
                                                    : 'Status'} · {(() => { const f = data.frequency || 'At-Will'; return f.charAt(0).toUpperCase() + f.slice(1); })()}
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                            <span style={{
                                                padding: '2px 6px',
                                                background: getTypeColor(data.type),
                                                color: getContrastTextColor(getTypeColor(data.type)),
                                                borderRadius: '8px',
                                                fontSize: '12px',
                                                fontWeight: 'bold'
                                            }}>{data.type}</span>
                                            <span style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '3px',
                                                padding: '2px 5px',
                                                background: data.category === 'Physical' ? 'var(--move-cat-physical)' : data.category === 'Special' ? 'var(--move-cat-special)' : 'var(--move-cat-status)',
                                                color: 'white',
                                                borderRadius: '8px',
                                                fontSize: '12px',
                                                fontWeight: 'bold'
                                            }}><CategoryIcon category={data.category} /> {data.category || 'Status'}</span>
                                            <button
                                                onClick={() => addMoveWithSource(name, data, 'natural')}
                                                disabled={!canReplaceNatural && totalAtCap}
                                                style={{
                                                    width: '28px', height: '28px', flexShrink: 0,
                                                    background: (!canReplaceNatural && totalAtCap) ? 'var(--border-medium)' : ((naturalAtCap || totalAtCap) ? 'var(--poke-orange)' : 'var(--stat-hp)'),
                                                    color: 'white', border: 'none', borderRadius: '50%',
                                                    fontSize: '14px', fontWeight: 'bold',
                                                    cursor: (!canReplaceNatural && totalAtCap) ? 'not-allowed' : 'pointer',
                                                    opacity: (!canReplaceNatural && totalAtCap) ? 0.6 : 1,
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                                                }}
                                                title={(naturalAtCap || totalAtCap) ? "Replace oldest Natural move" : "Add as Natural move"}
                                                aria-label={`Add ${name} as Natural move`}
                                            >
                                                N
                                            </button>
                                            <button
                                                onClick={() => addMoveWithSource(name, data, 'taught')}
                                                disabled={!canReplaceTaught && totalAtCap}
                                                style={{
                                                    width: '28px', height: '28px', flexShrink: 0,
                                                    background: (!canReplaceTaught && totalAtCap) ? 'var(--border-medium)' : ((taughtAtCap || totalAtCap) ? 'var(--poke-orange)' : 'var(--color-taught)'),
                                                    color: 'white', border: 'none', borderRadius: '50%',
                                                    fontSize: '14px', fontWeight: 'bold',
                                                    cursor: (!canReplaceTaught && totalAtCap) ? 'not-allowed' : 'pointer',
                                                    opacity: (!canReplaceTaught && totalAtCap) ? 0.6 : 1,
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                                                }}
                                                title={(taughtAtCap || totalAtCap) ? "Replace oldest Taught move" : "Add as Taught move"}
                                                aria-label={`Add ${name} as Taught move`}
                                            >
                                                T
                                            </button>
                                        </div>
                                    </div>
                                ); })
                            ) : (
                                <div className="text-light" style={{ padding: '20px', textAlign: 'center' }}>
                                    {moveSearch || moveTypeFilter !== 'all' || moveCategoryFilter !== 'all' || moveSourceFilter !== 'all'
                                        ? 'No moves match your filters'
                                        : 'Search or filter to find moves'}
                                </div>
                            )}
                        </div>
                    )}

                </div>
                )}
                </div>
            )}
        </div>
    );
};

export default PokemonCardMovesTab;
