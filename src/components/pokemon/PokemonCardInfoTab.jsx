// ============================================================
// Pokemon Card — Info Tab
// ============================================================
// Split out of PokemonCard.jsx. Species selection, level/EXP, gender/origin,
// loyalty, contest stats & ribbons, abilities, held item, appearance, and
// the danger-zone delete button.

import { useState, useMemo, useEffect } from 'react';
import { getTypeColor, getContrastTextColor, getTypeIcon } from '../../utils/typeUtils.js';
import toast from '../../utils/toast.js';
import { useGameData, usePokedex, useModal, useConfirmModal, useDetailModal, useHelp, useData } from '../../contexts/index.js';
import { buildPokemonSkills, getEffectiveLevelUpMoves } from '../../utils/speciesFields.js';
import { resizeImageFile } from '../../utils/imageUtils.js';
import { MAX_NATURAL_MOVES } from '../../data/constants.js';
import { RIBBON_TYPES } from '../../data/ribbons.js';
import { getPokemonSprite, SHINY_SPRITE_FILTER, shinySparkleStyle } from '../../utils/pokemonSprite.js';
import { HELP_BTN_STYLE } from '../common/helpBtnStyle.js';
import useModalKeyboard from '../../hooks/useModalKeyboard.js';
import { LOYALTY_COLORS, LOYALTY_LABELS, tileMenuStyle, tileMenuItemStyle, POKEMON_TYPES_LIST } from './pokemonCardShared.js';

// Collapsible Info-tab section header: chevron + label, with a one-line
// summary shown only while collapsed (so the value is still glanceable
// without expanding).
const InfoSectionHeader = ({ label, isOpen, onToggle, summary }) => (
    <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        style={{
            display: 'flex', alignItems: 'center', gap: '6px', width: '100%',
            padding: '4px 0', background: 'none', border: 'none', cursor: 'pointer',
            fontSize: '13px', fontWeight: 700, color: 'var(--text-muted)',
            textTransform: 'uppercase', letterSpacing: '0.6px',
            marginBottom: isOpen ? '8px' : '0'
        }}
    >
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
            style={{ transition: 'transform 0.15s ease', transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)', flexShrink: 0 }}
            aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>
        <span>{label}</span>
        {!isOpen && summary && (
            <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 'normal', textTransform: 'none', letterSpacing: 'normal' }}>
                {summary}
            </span>
        )}
    </button>
);

const PokemonCardInfoTab = ({ pokemon, updatePokemon, deletePokemon }) => {
    const { GAME_DATA } = useGameData();
    const { pokedex, pokedexLoading, customSpecies, setCustomSpecies } = usePokedex();
    const { showDetail } = useDetailModal();
    const { showConfirm } = useConfirmModal();
    const { setShowCustomSpeciesModal, setEditingCustomSpeciesId } = useModal();
    const { showHelp } = useHelp();
    const { inventory } = useData();

    const [speciesSearch, setSpeciesSearch] = useState('');
    const [speciesTypeFilter, setSpeciesTypeFilter] = useState('all');
    const [speciesTypeFilter2, setSpeciesTypeFilter2] = useState('all');
    const [speciesSort, setSpeciesSort] = useState('name'); // 'name', 'bst-high', 'bst-low', 'id'
    const [showSpeciesDropdown, setShowSpeciesDropdown] = useState(false);
    // Which species tile's Edit/Delete overflow menu is open (custom species only)
    const [openSpeciesMenuId, setOpenSpeciesMenuId] = useState(null);
    // Held item selection state
    const [heldItemSearch, setHeldItemSearch] = useState('');
    const [showHeldItemDropdown, setShowHeldItemDropdown] = useState(false);
    // Regional form selection state
    const [showRegionalFormSelect, setShowRegionalFormSelect] = useState(false);
    const [pendingSpeciesData, setPendingSpeciesData] = useState(null);
    // Every section collapsed by default so the tab opens compact; each
    // section shows a one-line summary in its header when collapsed.
    const [openInfoSections, setOpenInfoSections] = useState({});
    const toggleInfoSection = (key) => setOpenInfoSections(prev => ({ ...prev, [key]: !prev[key] }));
    // Level & Experience — typed as a local draft and only committed on Confirm.
    // updatePokemon({ exp/level }) triggers the full level-up cascade (stat points,
    // notifications, move-learn prompts) on every call, so wiring these directly to
    // onChange fired that cascade once per keystroke, including for intermediate,
    // not-yet-finished values while typing (e.g. "5" then "50" then "500").
    const [levelDraft, setLevelDraft] = useState(() => String(pokemon.level ?? 1));
    const [expDraft, setExpDraft] = useState(() => String(pokemon.exp ?? 0));
    useEffect(() => { setLevelDraft(String(pokemon.level ?? 1)); }, [pokemon.level]);
    useEffect(() => { setExpDraft(String(pokemon.exp ?? 0)); }, [pokemon.exp]);

    // Species search dropdown and regional-form popover both get focus-trap +
    // Escape-to-close via the same hook every real modal in this app uses — the
    // search input sits outside the dropdown's DOM subtree (so autoFocus would
    // steal focus away from it mid-type), hence autoFocus: false there only.
    const closeSpeciesDropdown = () => {
        setShowSpeciesDropdown(false);
        setSpeciesSearch('');
        setSpeciesTypeFilter('all');
        setSpeciesTypeFilter2('all');
    };
    const { modalRef: speciesDropdownRef } = useModalKeyboard(showSpeciesDropdown, closeSpeciesDropdown, { autoFocus: false });

    const closeRegionalFormSelect = () => {
        setShowRegionalFormSelect(false);
        setPendingSpeciesData(null);
    };
    const { modalRef: regionalFormRef } = useModalKeyboard(showRegionalFormSelect, closeRegionalFormSelect);

    // Close the species-tile Edit/Delete overflow menu on an outside click
    useEffect(() => {
        if (!openSpeciesMenuId) return;
        const handleOutsideClick = (e) => {
            if (!e.target.closest('.species-tile-menu')) {
                setOpenSpeciesMenuId(null);
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, [openSpeciesMenuId]);

    // Calculate base stat total
    const getBaseStatTotal = (pokemon) => {
        if (!pokemon.baseStats) return 0;
        const stats = pokemon.baseStats;
        return (stats.hp || 0) + (stats.atk || 0) + (stats.def || 0) + (stats.satk || 0) + (stats.sdef || 0) + (stats.spd || 0);
    };

    // Filter and sort species for selection (includes custom species)
    const filteredSpecies = useMemo(() => {
        if (!pokedex) return [];

        // Combine pokedex with custom species
        let results = [...pokedex, ...(customSpecies || [])];

        // Apply type filter (check both base form and regional forms)
        if (speciesTypeFilter !== 'all') {
            results = results.filter(p => {
                // Check base form types
                const baseMatch = p.types && p.types.some(t => t.toLowerCase() === speciesTypeFilter.toLowerCase());
                if (baseMatch) return true;

                // Check regional form types
                if (p.regionalForms) {
                    return p.regionalForms.some(form =>
                        form.types && form.types.some(t => t.toLowerCase() === speciesTypeFilter.toLowerCase())
                    );
                }
                return false;
            });
        }

        // Apply optional 2nd type filter (AND with the first — species must match both)
        if (speciesTypeFilter2 !== 'all') {
            results = results.filter(p => {
                const baseMatch = p.types && p.types.some(t => t.toLowerCase() === speciesTypeFilter2.toLowerCase());
                if (baseMatch) return true;
                if (p.regionalForms) {
                    return p.regionalForms.some(form =>
                        form.types && form.types.some(t => t.toLowerCase() === speciesTypeFilter2.toLowerCase())
                    );
                }
                return false;
            });
        }

        // Apply search filter (check species name and regional form names)
        if (speciesSearch) {
            const search = speciesSearch.toLowerCase();
            results = results.filter(p => {
                // Check species name
                if (p.species.toLowerCase().includes(search)) return true;

                // Check regional form names (e.g., "Alolan", "Galarian")
                if (p.regionalForms) {
                    return p.regionalForms.some(form =>
                        form.name && form.name.toLowerCase().includes(search)
                    );
                }
                return false;
            });
        }

        // Apply sorting (custom species first when sorting by name)
        results.sort((a, b) => {
            // Custom species always come first
            if (a.isCustom && !b.isCustom) return -1;
            if (!a.isCustom && b.isCustom) return 1;

            switch (speciesSort) {
                case 'name':
                    return a.species.localeCompare(b.species);
                case 'bst-high':
                    return getBaseStatTotal(b) - getBaseStatTotal(a);
                case 'bst-low':
                    return getBaseStatTotal(a) - getBaseStatTotal(b);
                case 'id':
                    return (a.id || 0) - (b.id || 0);
                default:
                    return a.species.localeCompare(b.species);
            }
        });

        return results;
    }, [pokedex, customSpecies, speciesSearch, speciesTypeFilter, speciesTypeFilter2, speciesSort]);

    // Filter held items from inventory for selection
    const filteredHeldItems = useMemo(() => {
        const holdable = (inventory || []).filter(item =>
            typeof item.type === 'string' && /held|hold/i.test(item.type) && (item.quantity ?? 1) > 0
        );
        if (!heldItemSearch) return holdable;
        const q = heldItemSearch.toLowerCase();
        return holdable.filter(item =>
            item.name.toLowerCase().includes(q) || (item.effect || '').toLowerCase().includes(q)
        );
    }, [heldItemSearch, inventory]);

    // Get all available abilities from species data
    const getAvailableAbilities = (speciesData) => {
        const abilities = [];
        if (speciesData?.abilities) {
            if (speciesData.abilities.basic) {
                speciesData.abilities.basic.forEach(a => abilities.push({ name: a, type: 'Basic' }));
            }
            if (speciesData.abilities.adv) {
                speciesData.abilities.adv.forEach(a => abilities.push({ name: a, type: 'Advanced' }));
            }
            if (speciesData.abilities.high) {
                speciesData.abilities.high.forEach(a => abilities.push({ name: a, type: 'High' }));
            }
        }
        return abilities;
    };

    // Derive available abilities from pokedex if not stored on pokemon
    const derivedAbilities = useMemo(() => {
        if (pokemon.availableAbilities && pokemon.availableAbilities.length > 0) {
            return pokemon.availableAbilities;
        }
        if (pokedex && pokemon.species) {
            const speciesData = pokedex.find(p => p.species === pokemon.species);
            if (speciesData) {
                return getAvailableAbilities(speciesData);
            }
        }
        return [];
    }, [pokemon.availableAbilities, pokemon.species, pokedex]);

    // Level/EXP draft helpers — see the draft state declarations above for why
    // these don't call updatePokemon until the user explicitly confirms.
    const levelDraftNum = Math.min(100, Math.max(1, parseInt(levelDraft, 10) || 1));
    const hasLevelChange = levelDraftNum !== (pokemon.level || 1);
    // The field snaps visibly to the clamped value on confirm (see the pokemon.level
    // useEffect above), which a sighted user notices but a screen-reader user can't —
    // a toast (announced via ToastContainer's role="status"/"alert") covers both.
    const handleConfirmLevel = () => {
        const rawParsed = parseInt(levelDraft, 10);
        if (isNaN(rawParsed)) {
            toast.warning(`"${levelDraft}" isn't a valid number — level set to ${levelDraftNum}.`);
        } else if (rawParsed !== levelDraftNum) {
            toast.warning(`Level must be between 1 and 100 — set to ${levelDraftNum}.`);
        }
        updatePokemon({ level: levelDraftNum });
    };
    const handleCancelLevel = () => setLevelDraft(String(pokemon.level ?? 1));

    const expDraftNum = Math.max(0, parseInt(expDraft, 10) || 0);
    const hasExpChange = expDraftNum !== (pokemon.exp || 0);
    const handleConfirmExp = () => {
        const rawParsed = parseInt(expDraft, 10);
        if (isNaN(rawParsed)) {
            toast.warning(`"${expDraft}" isn't a valid number — EXP set to ${expDraftNum}.`);
        } else if (rawParsed !== expDraftNum) {
            toast.warning(`EXP can't be negative — set to ${expDraftNum}.`);
        }
        updatePokemon({ exp: expDraftNum });
    };
    const handleCancelExp = () => setExpDraft(String(pokemon.exp ?? 0));
    // Preview level so Confirm doesn't surprise the player with a level change
    const previewLevelFromExp = (exp) => {
        const chart = GAME_DATA?.pokemonExpChart || {};
        let level = 1;
        for (const lvl in chart) {
            if (exp >= chart[lvl]) level = parseInt(lvl, 10);
            else break;
        }
        return level;
    };
    const expPreviewLevel = hasExpChange ? previewLevelFromExp(expDraftNum) : null;
    // Progress toward the Pokémon's actual next level (not the staged draft) —
    // turns an abstract EXP number into the same kind of RPG progress bar the
    // HP/stat bars elsewhere on this card already use.
    const expBarInfo = (() => {
        const chart = GAME_DATA?.pokemonExpChart || {};
        const curThreshold = chart[pokemon.level] ?? 0;
        const nextThreshold = chart[(pokemon.level || 1) + 1];
        if (nextThreshold == null) return { pct: 100, isMax: true };
        const span = nextThreshold - curThreshold;
        const into = (pokemon.exp || 0) - curThreshold;
        return { pct: span > 0 ? Math.max(0, Math.min(100, (into / span) * 100)) : 100, isMax: false, into, span };
    })();

    const handleSelectSpecies = (speciesData) => {
        const doApply = () => {
            // Check if species has regional forms - let user choose
            if (speciesData.regionalForms && speciesData.regionalForms.length > 0) {
                setPendingSpeciesData(speciesData);
                setShowRegionalFormSelect(true);
                setShowSpeciesDropdown(false);
                return;
            }
            // No regional forms, apply directly
            applySpeciesForm(speciesData, null);
        };

        // Confirm species change if one is already set (would reset moves/abilities)
        if (pokemon.species && pokemon.species !== speciesData.species) {
            showConfirm({
                title: 'Change Species?',
                message: `Change species from ${pokemon.species} to ${speciesData.species}? This will reset abilities and starting moves.`,
                confirmLabel: 'Change',
                danger: true,
                onConfirm: doApply
            });
        } else {
            doApply();
        }
    };

    const applySpeciesForm = (speciesData, regionalForm) => {
        const isRegional = regionalForm && !regionalForm.isBase;
        const formData = isRegional ? regionalForm : null;

        // Use form-specific data if regional, otherwise use base species data
        const types = formData?.types || speciesData.types || [];
        const baseStats = formData?.baseStats || speciesData.baseStats || { hp: 10, atk: 10, def: 10, satk: 10, sdef: 10, spd: 10 };
        const abilities = formData?.abilities || speciesData.abilities;
        const levelUpMoves = formData?.levelUpMoves || getEffectiveLevelUpMoves(speciesData, [...(pokedex || []), ...(customSpecies || [])]);

        // Build available abilities from the correct form
        const availableAbilities = [];
        if (abilities) {
            if (abilities.basic) abilities.basic.forEach(a => availableAbilities.push({ name: a, tier: 'Basic' }));
            if (abilities.adv) abilities.adv.forEach(a => availableAbilities.push({ name: a, tier: 'Advanced' }));
            if (abilities.high) abilities.high.forEach(a => availableAbilities.push({ name: a, tier: 'High' }));
        }

        const initialAbilities = availableAbilities.length > 0 ? [availableAbilities[0].name] : [];

        // Auto-add starting moves (level 0 and 1) as natural moves
        const startingMoves = levelUpMoves
            .filter(m => m.level <= 1)
            .slice(0, MAX_NATURAL_MOVES)
            .map(m => {
                const moveData = GAME_DATA?.moves?.[m.move];
                return {
                    name: m.move,
                    source: 'natural',
                    learnedAtLevel: m.level,
                    type: moveData?.type || 'Normal'
                };
            });

        updatePokemon({
            species: speciesData.species,
            name: pokemon.name === 'New Pokémon' || !pokemon.name ? speciesData.species : pokemon.name,
            types: types,
            baseStats: baseStats,
            abilities: initialAbilities,
            availableAbilities: availableAbilities,
            availableLevelUpMoves: levelUpMoves,
            moves: startingMoves,
            regionalForm: isRegional ? regionalForm.name : null,
            pokemonSkills: buildPokemonSkills(speciesData.skills)
        });
        setSpeciesSearch('');
        setShowSpeciesDropdown(false);
        setShowRegionalFormSelect(false);
        setPendingSpeciesData(null);
        setSpeciesTypeFilter('all');
        setSpeciesTypeFilter2('all');
    };

    return (
        <div>
            {/* Species Selection */}
            <div style={{ marginBottom: '15px' }}>
                <div style={{ marginBottom: '4px' }}>
                    <label htmlFor="species-search-input" style={{ fontSize: '13px', fontWeight: 'bold', display: 'block' }}>
                        Species
                    </label>
                    {pokemon.species && !showSpeciesDropdown && (
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            Current: <strong style={{ color: 'var(--text-secondary)' }}>{pokemon.regionalForm ? `${pokemon.regionalForm} ` : ''}{pokemon.species}</strong>
                        </div>
                    )}
                </div>
                <div style={{ position: 'relative' }}>
                    {/* Click-outside backdrop for species dropdown */}
                    {showSpeciesDropdown && (
                        <div
                            style={{ position: 'fixed', inset: 0, zIndex: 99 }}
                            onClick={closeSpeciesDropdown}
                            aria-hidden="true"
                        />
                    )}
                    {/* P3: Search input — shows current species as placeholder, doesn't blank on focus */}
                    <div style={{ position: 'relative' }}>
                        <input
                            id="species-search-input"
                            aria-label="Search Pokémon species"
                            type="text"
                            value={speciesSearch}
                            onChange={(e) => {
                                setSpeciesSearch(e.target.value);
                                setShowSpeciesDropdown(true);
                            }}
                            onFocus={() => setShowSpeciesDropdown(true)}
                            placeholder="Search species by name…"
                            style={{
                                width: '100%',
                                padding: '10px',
                                paddingRight: '32px',
                                borderRadius: '6px',
                                border: showSpeciesDropdown ? '2px solid var(--color-purple)' : '1px solid var(--species-input-border)',
                                boxSizing: 'border-box',
                                background: 'var(--species-dropdown-bg)',
                                color: 'var(--text-primary)'
                            }}
                        />
                        {!speciesSearch && (
                            <span style={{ position: 'absolute', right: '10px', top: '50%', transform: `translateY(-50%) ${showSpeciesDropdown ? 'rotate(180deg)' : ''}`, color: 'var(--text-muted)', pointerEvents: 'none', fontSize: '12px', transition: 'transform 0.2s ease' }}>▼</span>
                        )}
                        {speciesSearch && (
                            <button
                                onClick={() => setSpeciesSearch('')}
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
                                aria-label="Clear species search"
                            >✕</button>
                        )}
                    </div>
                    {/* P4: warning moved inside dropdown — see below */}

                    {/* Species Dropdown */}
                    {showSpeciesDropdown && (
                        <div ref={speciesDropdownRef} style={{
                            position: 'absolute',
                            top: '100%',
                            left: 0,
                            right: 0,
                            background: 'var(--species-dropdown-bg)',
                            border: '2px solid var(--color-purple)',
                            borderTop: 'none',
                            borderRadius: '0 0 8px 8px',
                            zIndex: 100,
                            boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
                        }}>
                            {/* Filter & Sort Controls */}
                            <div style={{
                                padding: '10px',
                                background: 'var(--species-filter-bg)',
                                borderBottom: '1px solid var(--species-border)'
                            }}>
                                {/* P4: Warning shown inside dropdown when species is already set */}
                                {pokemon.species && (
                                    <div style={{ marginBottom: '8px', padding: '5px 8px', borderRadius: '5px', background: 'var(--tint-fail-bg)', border: '1px solid var(--tint-fail-border)', fontSize: '12px', color: 'var(--color-danger-text)' }}>
                                        ⚠ Changing species resets types, abilities, learned moves, and the available move pool.
                                    </div>
                                )}
                                {/* Type Filter Chips */}
                                <div style={{ marginBottom: '8px' }}>
                                    <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--species-label-text)', marginBottom: '4px' }}>Filter by Type{speciesTypeFilter !== 'all' ? ' 1' : ''}:</div>
                                    <div role="group" aria-label="Filter by type" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(58px, 1fr))', gap: '4px', paddingBottom: '3px' }}>
                                        <button
                                            onClick={() => { setSpeciesTypeFilter('all'); setSpeciesTypeFilter2('all'); }}
                                            style={{
                                                padding: '4px 8px',
                                                borderRadius: '12px',
                                                border: 'none',
                                                background: speciesTypeFilter === 'all' ? 'var(--color-purple)' : 'var(--species-filter-inactive)',
                                                color: speciesTypeFilter === 'all' ? 'white' : 'var(--species-label-text)',
                                                fontSize: '12px',
                                                fontWeight: 'bold',
                                                cursor: 'pointer'
                                            }}
                                        >All</button>
                                        {POKEMON_TYPES_LIST.map(type => (
                                            <button
                                                key={type}
                                                onClick={() => setSpeciesTypeFilter(type)}
                                                style={{
                                                    padding: '4px 8px',
                                                    borderRadius: '12px',
                                                    border: 'none',
                                                    background: speciesTypeFilter === type ? getTypeColor(type) : 'var(--species-filter-inactive)',
                                                    color: speciesTypeFilter === type ? 'white' : 'var(--species-label-text)',
                                                    fontSize: '12px',
                                                    fontWeight: 'bold',
                                                    cursor: 'pointer'
                                                }}
                                            >{type}</button>
                                        ))}
                                    </div>
                                    {/* Optional 2nd type — AND-combines with Type 1, same "pick Type 1 first" gating as the Reference tab's Pokédex browser */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px' }}>
                                        <span style={{ fontSize: '12px', color: 'var(--species-label-text)' }}>+ Type 2:</span>
                                        <select
                                            value={speciesTypeFilter2}
                                            onChange={(e) => setSpeciesTypeFilter2(e.target.value)}
                                            disabled={speciesTypeFilter === 'all'}
                                            style={{
                                                padding: '3px 6px', borderRadius: '4px', fontSize: '12px',
                                                border: '1px solid var(--species-input-border)',
                                                background: speciesTypeFilter === 'all' ? 'var(--species-filter-inactive)' : 'var(--species-dropdown-bg)',
                                                color: 'var(--text-primary)',
                                                cursor: speciesTypeFilter === 'all' ? 'not-allowed' : 'pointer',
                                                opacity: speciesTypeFilter === 'all' ? 0.6 : 1
                                            }}
                                        >
                                            <option value="all">{speciesTypeFilter === 'all' ? 'Select Type 1 first' : 'Any'}</option>
                                            {POKEMON_TYPES_LIST.filter(t => t !== speciesTypeFilter).map(type => (
                                                <option key={type} value={type}>{type}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                {/* Sort Controls */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'space-between' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--species-label-text)' }}>Sort:</span>
                                        <select
                                            value={speciesSort}
                                            onChange={(e) => setSpeciesSort(e.target.value)}
                                            style={{
                                                padding: '4px 8px',
                                                borderRadius: '4px',
                                                border: '1px solid var(--species-input-border)',
                                                fontSize: '12px',
                                                cursor: 'pointer',
                                                background: 'var(--species-dropdown-bg)',
                                                color: 'var(--text-primary)'
                                            }}
                                        >
                                            <option value="name">Name (A-Z)</option>
                                            <option value="id">Dex Number</option>
                                            <option value="bst-high">BST (High → Low)</option>
                                            <option value="bst-low">BST (Low → High)</option>
                                        </select>
                                    </div>
                                    <span style={{ fontSize: '12px', color: 'var(--species-muted-text)', fontWeight: filteredSpecies.length > 50 ? 'bold' : 'normal' }}>
                                        {filteredSpecies.length > 50
                                            ? `Showing 50 of ${filteredSpecies.length} — refine search`
                                            : `${filteredSpecies.length} result${filteredSpecies.length !== 1 ? 's' : ''}`}
                                    </span>
                                </div>
                            </div>

                            {/* Species List */}
                            <div style={{ maxHeight: '320px', overflowY: 'auto', padding: '6px' }}>
                                {pokedexLoading ? (
                                    <div style={{ padding: '30px', textAlign: 'center', color: 'var(--species-muted-text)' }}>
                                        <div style={{
                                            width: '24px',
                                            height: '24px',
                                            border: '3px solid var(--border-light)',
                                            borderTopColor: 'var(--poke-orange)',
                                            borderRadius: '50%',
                                            animation: 'spin 0.8s linear infinite',
                                            margin: '0 auto 10px'
                                        }} />
                                        <div style={{ fontSize: '12px' }}>Loading Pokédex...</div>
                                    </div>
                                ) : filteredSpecies.length > 0 ? (
                                    <div className="detail-tile-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))' }}>
                                    {filteredSpecies.slice(0, 50).map(sp => {
                                        const hasRegionalForms = sp.regionalForms && sp.regionalForms.length > 0;
                                        const spriteUrl = getPokemonSprite({ species: sp.species });

                                        return (
                                            <div
                                                key={sp.id}
                                                onClick={() => handleSelectSpecies(sp)}
                                                onKeyDown={(e) => {
                                                    // Guard against the nested "⋮" menu button's own Enter/Space
                                                    // activation bubbling up and re-triggering selection.
                                                    if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
                                                        e.preventDefault();
                                                        handleSelectSpecies(sp);
                                                    }
                                                }}
                                                role="button"
                                                tabIndex={0}
                                                aria-label={`Select ${sp.species}`}
                                                className="detail-tile species-list-item"
                                                style={{ borderLeft: `4px solid ${getTypeColor(sp.types?.[0])}` }}
                                            >
                                                {sp.isCustom && setCustomSpecies && (
                                                    <div className="species-tile-menu" style={{ position: 'absolute', top: '4px', right: '4px', zIndex: 2 }}>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setOpenSpeciesMenuId(id => id === sp.id ? null : sp.id);
                                                            }}
                                                            className="detail-tile-remove"
                                                            aria-label={`More actions for ${sp.species}`}
                                                            aria-haspopup="true"
                                                            aria-expanded={openSpeciesMenuId === sp.id}
                                                            title="More actions"
                                                        >⋮</button>
                                                        {openSpeciesMenuId === sp.id && (
                                                            <div style={tileMenuStyle} onClick={(e) => e.stopPropagation()}>
                                                                <button
                                                                    onClick={() => {
                                                                        if (setEditingCustomSpeciesId) setEditingCustomSpeciesId(sp.id);
                                                                        if (setShowCustomSpeciesModal) setShowCustomSpeciesModal(true);
                                                                        setShowSpeciesDropdown(false);
                                                                        setOpenSpeciesMenuId(null);
                                                                    }}
                                                                    style={tileMenuItemStyle}
                                                                >
                                                                    Edit
                                                                </button>
                                                                <button
                                                                    onClick={() => {
                                                                        setOpenSpeciesMenuId(null);
                                                                        showConfirm({
                                                                            title: 'Delete Species',
                                                                            message: `Delete custom species "${sp.species}"?`,
                                                                            danger: true,
                                                                            onConfirm: () => setCustomSpecies(prev => prev.filter(s => s.id !== sp.id))
                                                                        });
                                                                    }}
                                                                    style={{ ...tileMenuItemStyle, color: 'var(--danger-btn-start)' }}
                                                                >
                                                                    Delete
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                                <img
                                                    src={spriteUrl}
                                                    alt=""
                                                    style={{ width: '44px', height: '44px', imageRendering: 'pixelated' }}
                                                    onError={e => { e.target.style.visibility = 'hidden'; }}
                                                />
                                                <span style={{ fontWeight: 'bold', fontSize: '13px', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {sp.species}
                                                </span>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                    {sp.isCustom ? (
                                                        <span style={{ fontSize: '11px', color: 'white', background: 'var(--color-purple)', padding: '1px 5px', borderRadius: '4px', fontWeight: 'bold' }}>
                                                            Custom
                                                        </span>
                                                    ) : (
                                                        <span style={{ fontSize: '11px', color: 'var(--species-muted-text)' }}>
                                                            #{sp.id || '???'}
                                                        </span>
                                                    )}
                                                    {hasRegionalForms && (
                                                        <span style={{ fontSize: '11px', color: 'var(--stat-satk)' }} title="Has regional forms">🌍</span>
                                                    )}
                                                </div>
                                                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                                    {sp.types?.map(t => (
                                                        <span
                                                            key={t}
                                                            style={{
                                                                padding: '1px 6px',
                                                                background: getTypeColor(t),
                                                                color: getContrastTextColor(getTypeColor(t)),
                                                                borderRadius: '8px',
                                                                fontSize: '10px',
                                                                fontWeight: 'bold'
                                                            }}
                                                        >{getTypeIcon(t)} {t}</span>
                                                    ))}
                                                </div>
                                                <span style={{ fontSize: '11px', color: 'var(--species-muted-text)' }}>
                                                    BST: {getBaseStatTotal(sp)}
                                                </span>
                                            </div>
                                        );
                                    })}
                                    </div>
                                ) : (
                                    <div style={{ padding: '20px', textAlign: 'center', color: 'var(--species-muted-text)' }}>
                                        {speciesSearch || speciesTypeFilter !== 'all' || speciesTypeFilter2 !== 'all'
                                            ? 'No Pokémon match your filters — try clearing them'
                                            : 'Try searching by name or filtering by type'}
                                    </div>
                                )}
                            </div>

                            {/* Bottom Buttons */}
                            <div style={{
                                padding: '8px',
                                borderTop: '1px solid var(--species-border)',
                                background: 'var(--species-filter-bg)',
                                display: 'flex',
                                gap: '8px',
                                justifyContent: 'center'
                            }}>
                                <button
                                    onClick={() => {
                                        setShowSpeciesDropdown(false);
                                        setSpeciesSearch('');
                                        setSpeciesTypeFilter('all');
                                        setSpeciesTypeFilter2('all');
                                    }}
                                    style={{
                                        padding: '6px 16px',
                                        background: 'var(--bg-light)',
                                        color: 'var(--text-secondary)',
                                        border: '1px solid var(--border-medium)',
                                        borderRadius: '4px',
                                        fontSize: '12px',
                                        fontWeight: 'bold',
                                        cursor: 'pointer'
                                    }}
                                >Close</button>
                            </div>
                        </div>
                    )}

                    {/* Regional Form Selection Modal */}
                    {showRegionalFormSelect && pendingSpeciesData && (
                        <div ref={regionalFormRef} style={{
                            position: 'absolute',
                            top: '100%',
                            left: 0,
                            right: 0,
                            background: 'var(--species-dropdown-bg)',
                            border: '1px solid var(--species-input-border)',
                            borderRadius: '8px',
                            boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
                            zIndex: 1001,
                            marginTop: '4px'
                        }}>
                            <div style={{
                                padding: '12px',
                                borderBottom: '1px solid var(--species-border)',
                                background: 'var(--gradient-purple)',
                                borderRadius: '8px 8px 0 0',
                                color: 'white'
                            }}>
                                <div style={{ fontWeight: 'bold', fontSize: '14px' }}>
                                    🌍 Choose Form for {pendingSpeciesData.species}
                                </div>
                                <div style={{ fontSize: '12px', opacity: 0.9 }}>
                                    This Pokémon has regional variants
                                </div>
                            </div>

                            <div style={{ maxHeight: '320px', overflowY: 'auto', padding: '10px' }}>
                                <div className="detail-tile-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))' }}>
                                    {/* Normal Form */}
                                    <button
                                        type="button"
                                        onClick={() => applySpeciesForm(pendingSpeciesData, { isBase: true })}
                                        aria-label={`Select Normal Form for ${pendingSpeciesData.species}`}
                                        className="detail-tile"
                                    >
                                        <img
                                            src={getPokemonSprite({ species: pendingSpeciesData.species })}
                                            alt=""
                                            style={{ width: '40px', height: '40px', imageRendering: 'pixelated' }}
                                            onError={e => { e.target.style.visibility = 'hidden'; }}
                                        />
                                        <span style={{ fontWeight: 'bold', fontSize: '12px' }}>Normal Form</span>
                                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                            {pendingSpeciesData.types?.map(t => (
                                                <span
                                                    key={t}
                                                    style={{
                                                        padding: '1px 6px',
                                                        background: getTypeColor(t),
                                                        color: getContrastTextColor(getTypeColor(t)),
                                                        borderRadius: '8px',
                                                        fontSize: '10px',
                                                        fontWeight: 'bold'
                                                    }}
                                                >{getTypeIcon(t)} {t}</span>
                                            ))}
                                        </div>
                                    </button>

                                    {/* Regional Forms */}
                                    {pendingSpeciesData.regionalForms.map((form, idx) => (
                                        <button
                                            type="button"
                                            key={idx}
                                            onClick={() => applySpeciesForm(pendingSpeciesData, form)}
                                            aria-label={`Select ${form.name} Form for ${pendingSpeciesData.species}`}
                                            className="detail-tile"
                                        >
                                            <img
                                                src={getPokemonSprite({ species: pendingSpeciesData.species, regionalForm: form.name })}
                                                alt=""
                                                style={{ width: '40px', height: '40px', imageRendering: 'pixelated' }}
                                                onError={e => { e.target.style.visibility = 'hidden'; }}
                                            />
                                            <span style={{ fontWeight: 'bold', fontSize: '12px' }}>{form.name} Form</span>
                                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                                {form.types?.map(t => (
                                                    <span
                                                        key={t}
                                                        style={{
                                                            padding: '1px 6px',
                                                            background: getTypeColor(t),
                                                            color: getContrastTextColor(getTypeColor(t)),
                                                            borderRadius: '8px',
                                                            fontSize: '10px',
                                                            fontWeight: 'bold'
                                                        }}
                                                    >{getTypeIcon(t)} {t}</span>
                                                ))}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Cancel Button */}
                            <div style={{
                                padding: '8px',
                                borderTop: '1px solid var(--species-border)',
                                background: 'var(--species-filter-bg)',
                                textAlign: 'center',
                                borderRadius: '0 0 8px 8px'
                            }}>
                                <button
                                    onClick={() => {
                                        setShowRegionalFormSelect(false);
                                        setPendingSpeciesData(null);
                                    }}
                                    style={{
                                        padding: '6px 16px',
                                        background: 'var(--bg-light)',
                                        color: 'var(--text-secondary)',
                                        border: '1px solid var(--border-medium)',
                                        borderRadius: '4px',
                                        fontSize: '12px',
                                        fontWeight: 'bold',
                                        cursor: 'pointer'
                                    }}
                                >Cancel</button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Section: Level */}
            <div style={{ paddingTop: '12px', borderTop: '1px solid var(--border-light)' }}>
            <InfoSectionHeader label="Level" isOpen={!!openInfoSections.level} onToggle={() => toggleInfoSection('level')} summary={`Lv.${pokemon.level || 1}`} />
            {openInfoSections.level && (
            <div style={{ marginBottom: '15px' }}>
                <label style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '4px', display: 'block' }}>
                    Set Level
                    <span style={{ fontWeight: 'normal', fontSize: '12px', color: 'var(--text-muted)', marginLeft: '4px' }}>
                        (also updates EXP)
                    </span>
                </label>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                        type="number"
                        value={levelDraft}
                        onChange={(e) => setLevelDraft(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleConfirmLevel();
                            if (e.key === 'Escape') handleCancelLevel();
                        }}
                        min="1"
                        max="100"
                        aria-label="Set Pokémon level"
                        style={{ width: '90px', padding: '10px', borderRadius: '6px', border: hasLevelChange ? '2px solid var(--color-purple)' : '1px solid var(--border-medium)', background: 'var(--input-bg)', color: 'var(--text-primary)', boxSizing: 'border-box' }}
                    />
                    {hasLevelChange && (
                        <>
                            <button
                                onClick={handleConfirmLevel}
                                style={{ padding: '9px 14px', borderRadius: '6px', border: 'none', background: 'var(--stat-hp)', color: 'white', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                            >
                                ✓ Confirm → Lv.{levelDraftNum}
                            </button>
                            <button
                                onClick={handleCancelLevel}
                                style={{ padding: '9px 14px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--bg-light)', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                            >
                                ✕ Cancel
                            </button>
                        </>
                    )}
                </div>
            </div>
            )}
            </div>

            {/* Section: EXP & Nature */}
            <div style={{ paddingTop: '12px', borderTop: '1px solid var(--border-light)' }}>
            <InfoSectionHeader
                label="Experience & Nature"
                isOpen={!!openInfoSections.expNature}
                onToggle={() => toggleInfoSection('expNature')}
                summary={`${pokemon.exp || 0} EXP · ${pokemon.nature || 'Hardy'}`}
            />
            {openInfoSections.expNature && (
            <div className="pokemon-info-grid">
                <div>
                    <label style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '4px', display: 'block' }}>
                        Experience
                        <span style={{ fontWeight: 'normal', fontSize: '12px', color: 'var(--text-muted)', marginLeft: '4px' }}>
                            (auto-levels)
                        </span>
                    </label>
                    <div
                        title={expBarInfo.isMax ? 'Max level reached' : `${expBarInfo.into} / ${expBarInfo.span} EXP to next level`}
                        style={{ height: '5px', background: 'var(--border-light)', borderRadius: '3px', overflow: 'hidden', marginBottom: '6px' }}
                    >
                        <div style={{
                            width: `${expBarInfo.pct}%`, height: '100%',
                            background: expBarInfo.isMax ? 'var(--poke-orange)' : 'var(--color-purple)',
                            transition: 'width 0.3s ease'
                        }} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <input
                            type="number"
                            value={expDraft}
                            onChange={(e) => setExpDraft(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') handleConfirmExp();
                                if (e.key === 'Escape') handleCancelExp();
                            }}
                            min="0"
                            style={{ width: '100%', padding: '10px', borderRadius: '6px', border: `1px solid ${hasExpChange ? 'var(--color-purple)' : 'var(--border-medium)'}`, background: 'var(--input-bg)', color: 'var(--text-primary)', boxSizing: 'border-box' }}
                        />
                        <div style={{ display: 'flex', gap: '4px' }}>
                            <button
                                onClick={() => setExpDraft(String(expDraftNum + 100))}
                                style={{
                                    flex: 1, padding: '5px 0',
                                    borderRadius: '4px',
                                    border: '1px solid var(--stat-hp)',
                                    background: 'var(--stat-hp)',
                                    color: 'white',
                                    cursor: 'pointer',
                                    fontSize: '12px',
                                    fontWeight: 'bold'
                                }}
                                title="Add 100 EXP (staged — confirm below to apply)"
                            >
                                +100
                            </button>
                            <button
                                onClick={() => setExpDraft(String(Math.max(0, expDraftNum - 100)))}
                                disabled={expDraftNum <= 0}
                                style={{
                                    flex: 1, padding: '5px 0',
                                    borderRadius: '4px',
                                    border: '1px solid var(--border-medium)',
                                    background: 'var(--bg-light)',
                                    color: 'var(--text-secondary)',
                                    cursor: expDraftNum <= 0 ? 'not-allowed' : 'pointer',
                                    fontSize: '12px',
                                    fontWeight: 'bold',
                                    opacity: expDraftNum <= 0 ? 0.4 : 1
                                }}
                                title="Remove 100 EXP (staged — confirm below to apply)"
                            >
                                −100
                            </button>
                        </div>
                        {hasExpChange && (
                            <div style={{ display: 'flex', gap: '4px' }}>
                                <button
                                    onClick={handleConfirmExp}
                                    style={{ flex: 1, padding: '7px 0', borderRadius: '4px', border: 'none', background: 'var(--color-purple)', color: 'white', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                                >
                                    ✓ Confirm{expPreviewLevel && expPreviewLevel !== (pokemon.level || 1) ? ` → Lv.${expPreviewLevel}` : ''}
                                </button>
                                <button
                                    onClick={handleCancelExp}
                                    style={{ flex: 1, padding: '7px 0', borderRadius: '4px', border: '1px solid var(--border-medium)', background: 'var(--bg-light)', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                                >
                                    ✕ Cancel
                                </button>
                            </div>
                        )}
                    </div>
                </div>
                <div className="detail-tile" style={{ alignItems: 'stretch', textAlign: 'left', borderTop: '3px solid var(--color-purple)', cursor: 'default' }}>
                    {/* P1: Nature with inline modifier hint */}
                    <label style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '4px', display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px' }}>
                        <span>Nature</span>
                        {(() => {
                            const nd = GAME_DATA?.natures?.[pokemon.nature];
                            if (!nd?.buff || !nd?.nerf) return null;
                            return (
                                <span style={{ fontWeight: 'normal', fontSize: '12px' }}>
                                    <span style={{ color: 'var(--color-success-text)' }}>+{nd.buff.toUpperCase()}</span>
                                    {' / '}
                                    <span style={{ color: 'var(--color-danger-text)' }}>−{nd.nerf.toUpperCase()}</span>
                                </span>
                            );
                        })()}
                    </label>
                    <select
                        value={pokemon.nature || 'Hardy'}
                        onChange={(e) => updatePokemon({ nature: e.target.value })}
                        style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', color: 'var(--text-primary)', cursor: 'pointer' }}
                    >
                        {Object.keys(GAME_DATA.natures || {}).map(nature => (
                            <option key={nature} value={nature}>{nature}</option>
                        ))}
                    </select>
                </div>
            </div>
            )}
            </div>

            {/* Section: Gender & Origin */}
            <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-light)' }}>
            <InfoSectionHeader
                label="Gender & Origin"
                isOpen={!!openInfoSections.genderOrigin}
                onToggle={() => toggleInfoSection('genderOrigin')}
                summary={`${pokemon.gender === 'male' ? '♂ Male' : pokemon.gender === 'female' ? '♀ Female' : pokemon.gender === 'genderless' ? 'Genderless' : 'Unknown'} · ${((pokemon.origin || 'caught')).replace(/^./, c => c.toUpperCase())}`}
            />
            {openInfoSections.genderOrigin && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '15px' }}>
                <div>
                    <label style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '4px', display: 'block' }}>Gender</label>
                    <select
                        value={pokemon.gender || ''}
                        onChange={(e) => updatePokemon({ gender: e.target.value })}
                        style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', color: 'var(--text-primary)' }}
                    >
                        <option value="">Unknown</option>
                        <option value="male">Male ♂</option>
                        <option value="female">Female ♀</option>
                        <option value="genderless">Genderless</option>
                    </select>
                </div>
                <div>
                    <label style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '4px', display: 'block' }}>Origin</label>
                    <select
                        value={pokemon.origin || 'caught'}
                        onChange={(e) => {
                            const origin = e.target.value;
                            const updates = { origin };
                            if (origin === 'hatched') {
                                updates.loyalty = Math.max(pokemon.loyalty ?? 1, 2);
                            }
                            updatePokemon(updates);
                        }}
                        style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', color: 'var(--text-primary)' }}
                    >
                        <option value="caught">Caught</option>
                        <option value="hatched">Hatched</option>
                        <option value="traded">Traded</option>
                        <option value="befriended">Befriended</option>
                    </select>
                    {pokemon.origin === 'hatched' && (
                        <div style={{ marginTop: '4px', display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '2px 7px', borderRadius: '8px', background: 'var(--tint-blue-bg)', border: '1px solid var(--tint-blue-border)', fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 'bold' }}>
                            ⬆ min. Loyalty 2
                        </div>
                    )}
                </div>
            </div>
            )}
            </div>

            {/* Section: Loyalty */}
            {(() => {
                const currentLoyalty = pokemon.loyalty ?? 1;
                return (
                    <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-light)' }}>
                    <InfoSectionHeader
                        label="Loyalty"
                        isOpen={!!openInfoSections.loyalty}
                        onToggle={() => toggleInfoSection('loyalty')}
                        summary={`${currentLoyalty} — ${LOYALTY_LABELS[currentLoyalty]}`}
                    />
                    {openInfoSections.loyalty && (
                    <div style={{ marginBottom: '15px' }}>
                        <div style={{ marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{
                                padding: '2px 10px', borderRadius: '8px', fontSize: '13px', fontWeight: 'bold',
                                background: LOYALTY_COLORS[currentLoyalty], color: currentLoyalty === 2 ? 'black' : 'white'
                            }}>
                                {currentLoyalty} — {LOYALTY_LABELS[currentLoyalty]}
                            </span>
                            <button
                                style={{ ...HELP_BTN_STYLE, marginLeft: 'auto' }}
                                title="About Loyalty"
                                aria-label="Help: Loyalty"
                                onClick={() => showHelp('pokemon-loyalty')}
                            >?</button>
                        </div>
                        <div role="radiogroup" aria-label="Loyalty" style={{ display: 'flex', gap: '6px' }}>
                            {[0, 1, 2, 3, 4].map(rank => {
                                // Left-filled gauge: every rank up to the current one reads as "lit",
                                // not just the exact match — this is an ordered scale (higher = more
                                // loyal), not 5 unrelated categories. The exact current rank still gets
                                // its own ring so it stays distinguishable from the filled-but-lower ranks.
                                const isFilled = rank <= currentLoyalty;
                                const isSelected = currentLoyalty === rank;
                                return (
                                    <button
                                        key={rank}
                                        onClick={() => updatePokemon({ loyalty: rank })}
                                        title={`${rank} — ${LOYALTY_LABELS[rank]}`}
                                        aria-label={`Set loyalty to ${rank} — ${LOYALTY_LABELS[rank]}`}
                                        role="radio"
                                        aria-checked={isSelected}
                                        className="detail-tile-filled"
                                        style={{
                                            flex: 1, padding: '8px 4px', border: '2px solid',
                                            borderColor: isFilled ? LOYALTY_COLORS[rank] : LOYALTY_COLORS[rank] + '55',
                                            background: isFilled ? LOYALTY_COLORS[rank] : LOYALTY_COLORS[rank] + '18',
                                            color: isFilled ? (rank === 2 ? 'black' : 'white') : 'var(--text-secondary)',
                                            boxShadow: isSelected ? `0 0 0 2px ${LOYALTY_COLORS[rank]}66, var(--shadow-sm)` : 'var(--shadow-sm)',
                                            gap: '2px'
                                        }}
                                    >
                                        <span style={{ fontSize: '14px', lineHeight: 1 }}>{rank}</span>
                                        <span style={{ fontSize: '10px', fontWeight: isSelected ? 'bold' : 'normal', opacity: isFilled ? 1 : 0.7, lineHeight: 1 }}>{LOYALTY_LABELS[rank]}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <div style={{ marginTop: '5px', fontSize: '12px', color: 'var(--text-muted)' }}>
                            {currentLoyalty === 0 && '⚠ Can use Frustration. May refuse to evolve.'}
                            {currentLoyalty === 1 && '⚠ May occasionally ignore commands.'}
                            {currentLoyalty === 2 && '✓ Immune to Snagging. Follows commands.'}
                            {currentLoyalty >= 3 && '★ Can use Return. Immune to Snagging.'}
                        </div>
                    </div>
                    )}
                    </div>
                );
            })()}

            {/* Section: Contest Stats & Ribbons */}
            <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-light)' }}>
            <InfoSectionHeader
                label="Contest Stats & Ribbons"
                isOpen={!!openInfoSections.contest}
                onToggle={() => toggleInfoSection('contest')}
                summary={(() => {
                    const contestStats = pokemon.contestStats || {};
                    const ribbons = pokemon.ribbons || {};
                    const customRibbons = pokemon.customRibbons || [];
                    const anyContest = Object.values(contestStats).some(v => v > 0);
                    const totalRibbons = Object.values(ribbons).reduce((s, v) => s + (v || 0), 0)
                        + customRibbons.reduce((s, r) => s + (r.count || 0), 0);
                    if (!anyContest && totalRibbons === 0) return '(none)';
                    return totalRibbons > 0 ? `${totalRibbons} ribbon${totalRibbons !== 1 ? 's' : ''}` : 'stats set';
                })()}
            />
            {openInfoSections.contest && (() => {
                const CONTEST_STATS = [['cool', '😎'], ['beauty', '💎'], ['cute', '🌸'], ['smart', '🔮'], ['tough', '💪']];
                const contestStats = pokemon.contestStats || {};
                return (
                    <div style={{ marginBottom: '8px' }}>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '6px', display: 'block' }}>Contest Stats</label>
                        <div className="detail-tile-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(60px, 1fr))', gap: '4px' }}>
                            {CONTEST_STATS.map(([stat, icon]) => {
                                const val = contestStats[stat] || 0;
                                return (
                                    <div key={stat} className="detail-tile" style={{ cursor: 'default', padding: '6px 4px' }}>
                                        <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'capitalize' }}>{icon}<br/>{stat}</div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '2px', width: '100%' }}>
                                            <button
                                                onClick={() => updatePokemon({ contestStats: { ...contestStats, [stat]: Math.max(0, val - 1) } })}
                                                disabled={val === 0}
                                                style={{ width: '28px', flexShrink: 0, padding: '4px 0', background: 'var(--bg-light)', border: '1px solid var(--border-light)', borderRadius: '4px', cursor: val === 0 ? 'not-allowed' : 'pointer', opacity: val === 0 ? 0.4 : 1, fontSize: '13px', color: 'var(--text-secondary)' }}
                                            >−</button>
                                            <span style={{ flex: 1, textAlign: 'center', fontWeight: 'bold', fontSize: '13px' }}>{val}</span>
                                            <button
                                                onClick={() => updatePokemon({ contestStats: { ...contestStats, [stat]: val + 1 } })}
                                                style={{ width: '28px', flexShrink: 0, padding: '4px 0', background: 'var(--bg-light)', border: '1px solid var(--border-light)', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-secondary)' }}
                                            >+</button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            })()}

            {/* Ribbons */}
            {openInfoSections.contest && (() => {
                const ribbons = pokemon.ribbons || {};
                const customRibbons = pokemon.customRibbons || [];
                const totalRibbons = Object.values(ribbons).reduce((s, v) => s + (v || 0), 0)
                    + customRibbons.reduce((s, r) => s + (r.count || 0), 0);

                const handleAddCustomRibbon = () => {
                    showConfirm({
                        title: 'Add Custom Ribbon',
                        message: 'Enter ribbon name:',
                        confirmLabel: 'Add',
                        inputConfig: { placeholder: 'Ribbon name...', defaultValue: '' },
                        onConfirm: (name) => {
                            const trimmed = name?.trim();
                            if (!trimmed) return;
                            if (customRibbons.some(r => r.name.toLowerCase() === trimmed.toLowerCase())) return;
                            updatePokemon({ customRibbons: [...customRibbons, { id: Date.now(), name: trimmed, count: 0 }] });
                        }
                    });
                };

                const handleRemoveCustomRibbon = (ribbon) => {
                    showConfirm({
                        title: 'Remove Ribbon',
                        message: `Remove "${ribbon.name}" ribbon?`,
                        danger: true,
                        onConfirm: () => {
                            updatePokemon({ customRibbons: customRibbons.filter(r => r.id !== ribbon.id) });
                        }
                    });
                };

                const updateCustomRibbonCount = (id, delta) => {
                    updatePokemon({
                        customRibbons: customRibbons.map(r => r.id === id ? { ...r, count: Math.max(0, (r.count || 0) + delta) } : r)
                    });
                };

                return (
                    <div style={{ marginBottom: '15px' }}>
                        <div style={{ borderTop: '1px solid var(--border-light)', margin: '6px 0 10px' }} />
                        <label style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span>Ribbons</span>
                                {totalRibbons > 0 && <span style={{ fontSize: '12px', fontWeight: 'normal', color: 'var(--text-muted)' }}>{totalRibbons} total</span>}
                            </span>
                            <button
                                type="button"
                                onClick={handleAddCustomRibbon}
                                style={{ padding: '3px 8px', fontSize: '11px', fontWeight: 'bold', background: 'var(--bg-light)', color: 'var(--text-secondary)', border: '1px solid var(--border-light)', borderRadius: '4px', cursor: 'pointer' }}
                            >+ Custom</button>
                        </label>
                        <div className="detail-tile-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(60px, 1fr))', gap: '4px' }}>
                            {RIBBON_TYPES.map(({ key: type, icon }) => {
                                const count = ribbons[type] || 0;
                                return (
                                    <div key={type} className="detail-tile" style={{ cursor: 'default', padding: '6px 4px' }}>
                                        <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'capitalize' }}>{icon}<br/>{type}</div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '2px', width: '100%' }}>
                                            <button
                                                onClick={() => updatePokemon({ ribbons: { ...ribbons, [type]: Math.max(0, count - 1) } })}
                                                disabled={count === 0}
                                                style={{ width: '28px', flexShrink: 0, padding: '4px 0', background: 'var(--bg-light)', border: '1px solid var(--border-light)', borderRadius: '4px', cursor: count === 0 ? 'not-allowed' : 'pointer', opacity: count === 0 ? 0.4 : 1, fontSize: '13px', color: 'var(--text-secondary)' }}
                                            >−</button>
                                            <span style={{ flex: 1, textAlign: 'center', fontWeight: 'bold', fontSize: '13px' }}>{count}</span>
                                            <button
                                                onClick={() => updatePokemon({ ribbons: { ...ribbons, [type]: count + 1 } })}
                                                style={{ width: '28px', flexShrink: 0, padding: '4px 0', background: 'var(--bg-light)', border: '1px solid var(--border-light)', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-secondary)' }}
                                            >+</button>
                                        </div>
                                    </div>
                                );
                            })}
                            {customRibbons.map((ribbon) => {
                                const count = ribbon.count || 0;
                                return (
                                    <div key={ribbon.id} className="detail-tile" style={{ cursor: 'default', padding: '6px 4px' }}>
                                        <button
                                            onClick={() => handleRemoveCustomRibbon(ribbon)}
                                            className="detail-tile-remove"
                                            title="Remove ribbon"
                                            aria-label={`Remove ${ribbon.name} ribbon`}
                                        >✕</button>
                                        <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)', wordBreak: 'break-word' }} title={ribbon.name}>🎀<br/>{ribbon.name}</div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '2px', width: '100%' }}>
                                            <button
                                                onClick={() => updateCustomRibbonCount(ribbon.id, -1)}
                                                disabled={count === 0}
                                                style={{ width: '28px', flexShrink: 0, padding: '4px 0', background: 'var(--bg-light)', border: '1px solid var(--border-light)', borderRadius: '4px', cursor: count === 0 ? 'not-allowed' : 'pointer', opacity: count === 0 ? 0.4 : 1, fontSize: '13px', color: 'var(--text-secondary)' }}
                                            >−</button>
                                            <span style={{ flex: 1, textAlign: 'center', fontWeight: 'bold', fontSize: '13px' }}>{count}</span>
                                            <button
                                                onClick={() => updateCustomRibbonCount(ribbon.id, 1)}
                                                style={{ width: '28px', flexShrink: 0, padding: '4px 0', background: 'var(--bg-light)', border: '1px solid var(--border-light)', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-secondary)' }}
                                            >+</button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            })()}
            </div>

            {/* Abilities Section - Up to 3 */}
            <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-light)' }}>
            <InfoSectionHeader
                label={`Abilities (${(pokemon.abilities || []).length}/3)`}
                isOpen={!!openInfoSections.abilities}
                onToggle={() => toggleInfoSection('abilities')}
                summary={(pokemon.abilities || []).length > 0 ? (pokemon.abilities || []).join(', ') : 'None added'}
            />
            {openInfoSections.abilities && (
            <div style={{ marginBottom: '15px' }}>
                {/* Empty state when no abilities selected */}
                {(pokemon.abilities || []).length === 0 && (
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px', padding: '8px 12px', borderRadius: '6px', background: 'var(--bg-light)', border: '1px dashed var(--border-medium)' }}>
                        None added yet — select from the list below.
                    </div>
                )}

                {/* Selected Abilities */}
                {(pokemon.abilities || []).length > 0 && (
                    <div className="detail-tile-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', marginBottom: '10px' }}>
                        {(pokemon.abilities || []).map((abilityName, idx) => {
                            const abilityData = GAME_DATA.abilities?.[abilityName];
                            return (
                                <div
                                    key={idx}
                                    onClick={() => {
                                        if (showDetail && abilityData) {
                                            showDetail('ability', abilityName, abilityData);
                                        }
                                    }}
                                    className="detail-tile-filled"
                                    style={{
                                        background: 'var(--gradient-purple)',
                                        color: 'white',
                                        fontSize: '12px',
                                        cursor: showDetail && abilityData ? 'pointer' : 'default'
                                    }}
                                >
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            const prevAbilities = [...(pokemon.abilities || [])];
                                            const newAbilities = prevAbilities.filter(a => a !== abilityName);
                                            updatePokemon({ abilities: newAbilities });
                                            toast.show(
                                                `Removed ${abilityName}`,
                                                'success',
                                                4000,
                                                { label: 'Undo', onClick: () => updatePokemon({ abilities: prevAbilities }) }
                                            );
                                        }}
                                        className="detail-tile-remove"
                                        title={`Remove ${abilityName}`}
                                        aria-label={`Remove ${abilityName}`}
                                    >
                                        ×
                                    </button>
                                    <span>{abilityName}</span>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Available Abilities to Add */}
                {derivedAbilities.length > 0 ? (
                    <div className="abilities-available-box" style={{ padding: '10px', borderRadius: '8px' }}>
                        <div style={{ marginBottom: '8px' }}>
                            <span className="text-muted" style={{ fontSize: '12px' }}>Select to add · click name for details</span>
                            <div className="text-muted" style={{ fontSize: '12px', marginTop: '2px' }}>● Basic · ★ Adv. · ◆ High</div>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                            {derivedAbilities.map((ab, idx) => {
                                const isSelected = (pokemon.abilities || []).includes(ab.name);
                                const canAdd = (pokemon.abilities || []).length < 3;
                                const abilityData = GAME_DATA.abilities?.[ab.name];
                                return (
                                    <div
                                        key={idx}
                                        className={`ability-option ${isSelected ? 'selected' : ''}`}
                                        title={abilityData?.effect || abilityData?.description || ab.name}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            padding: '4px 10px',
                                            borderRadius: '12px',
                                            fontSize: '12px',
                                            opacity: isSelected || canAdd ? 1 : 0.5
                                        }}
                                    >
                                        <span
                                            onClick={() => {
                                                if (showDetail && abilityData) {
                                                    showDetail('ability', ab.name, abilityData);
                                                }
                                            }}
                                            style={{ cursor: showDetail ? 'pointer' : 'default' }}
                                        >
                                            {ab.name}
                                        </span>
                                        <span style={{ marginLeft: '4px', marginRight: '6px', opacity: 0.7, fontSize: '12px' }}>
                                            {ab.type === 'Basic' ? '●' : ab.type === 'Advanced' ? '★' : '◆'}
                                        </span>
                                        {!isSelected && canAdd && (
                                            <button
                                                onClick={() => {
                                                    const newAbilities = [...(pokemon.abilities || []), ab.name];
                                                    updatePokemon({ abilities: newAbilities });
                                                }}
                                                style={{
                                                    background: 'var(--stat-hp)',
                                                    border: 'none',
                                                    borderRadius: '50%',
                                                    width: '22px',
                                                    height: '22px',
                                                    color: 'white',
                                                    cursor: 'pointer',
                                                    fontSize: '14px',
                                                    flexShrink: 0,
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}
                                            >
                                                +
                                            </button>
                                        )}
                                        {isSelected && (
                                            <span style={{ color: 'var(--stat-hp)', fontSize: '12px' }}>✓</span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                    <div>
                        <div className="text-muted" style={{ fontSize: '12px', marginBottom: '6px' }}>
                            No species data — type an ability name and press Enter to add ({(pokemon.abilities || []).length}/3 used).
                        </div>
                        <input
                            type="text"
                            placeholder="Ability name..."
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && e.target.value.trim()) {
                                    const newAbilities = [...(pokemon.abilities || [])];
                                    if (newAbilities.length < 3 && !newAbilities.includes(e.target.value.trim())) {
                                        newAbilities.push(e.target.value.trim());
                                        updatePokemon({ abilities: newAbilities });
                                    }
                                    e.target.value = '';
                                }
                            }}
                            style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', color: 'var(--text-primary)', boxSizing: 'border-box' }}
                        />
                    </div>
                )}
            </div>
            )}
            </div>

            {/* Held Item */}
            <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-light)' }}>
            <InfoSectionHeader
                label="Held Item"
                isOpen={!!openInfoSections.heldItem}
                onToggle={() => toggleInfoSection('heldItem')}
                summary={pokemon.heldItem || 'None'}
            />
            {openInfoSections.heldItem && (
            <div style={{ marginBottom: '15px' }}>
                <div style={{ position: 'relative' }}>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <div style={{ position: 'relative', flex: 1 }}>
                        <input
                            type="text"
                            placeholder={pokemon.heldItem ? `Current: ${pokemon.heldItem} — search to change…` : 'Search or type item name…'}
                            value={heldItemSearch}
                            onChange={(e) => {
                                setHeldItemSearch(e.target.value);
                                setShowHeldItemDropdown(true);
                            }}
                            onFocus={() => { if (!showHeldItemDropdown) setHeldItemSearch(''); setShowHeldItemDropdown(true); }}
                            onBlur={() => setTimeout(() => setShowHeldItemDropdown(false), 150)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && heldItemSearch.trim()) {
                                    updatePokemon({ heldItem: heldItemSearch.trim() });
                                    setHeldItemSearch('');
                                    setShowHeldItemDropdown(false);
                                }
                            }}
                            style={{ width: '100%', padding: '10px', paddingRight: '28px', borderRadius: '6px', border: showHeldItemDropdown ? '2px solid var(--color-purple)' : '1px solid var(--border-medium)', fontSize: '13px', background: 'var(--input-bg)', color: 'var(--text-primary)', boxSizing: 'border-box' }}
                        />
                        <span style={{ position: 'absolute', right: '10px', top: '50%', transform: `translateY(-50%) ${showHeldItemDropdown ? 'rotate(180deg)' : ''}`, color: 'var(--text-muted)', pointerEvents: 'none', fontSize: '12px', transition: 'transform 0.2s ease' }}>▼</span>
                        </div>
                        {pokemon.heldItem && (
                            <button
                                onClick={() => { updatePokemon({ heldItem: '' }); setHeldItemSearch(''); }}
                                style={{ padding: '6px 8px', background: 'var(--danger-btn-start)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '16px', lineHeight: 1, flexShrink: 0 }}
                                title="Clear held item"
                            >
                                ×
                            </button>
                        )}
                    </div>
                    {/* P6: badge removed — input already shows the held item value */}
                    {showHeldItemDropdown && (filteredHeldItems.length > 0 || heldItemSearch) && (
                        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100, background: 'var(--input-bg)', border: '1px solid var(--border-medium)', borderRadius: '8px', boxShadow: '0 4px 20px rgba(0,0,0,0.15)', maxHeight: '200px', overflowY: 'auto', marginTop: '4px' }}>
                            {filteredHeldItems.map(item => (
                                <div
                                    key={item.name}
                                    onMouseDown={() => {
                                        updatePokemon({ heldItem: item.name });
                                        setHeldItemSearch('');
                                        setShowHeldItemDropdown(false);
                                    }}
                                    style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid var(--border-light)', fontSize: '13px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}
                                    className="pokemon-import-option"
                                >
                                    <div>
                                        <div style={{ fontWeight: 'bold' }}>{item.name}</div>
                                        {item.effect && <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>{item.effect}</div>}
                                    </div>
                                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'nowrap', marginLeft: '8px', marginTop: '2px' }}>×{item.quantity ?? 1}</span>
                                </div>
                            ))}
                            {filteredHeldItems.length === 0 && !heldItemSearch && (
                                <div style={{ padding: '12px 14px', fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center' }}>
                                    No held items in inventory
                                </div>
                            )}
                            {heldItemSearch && !filteredHeldItems.some(i => i.name.toLowerCase() === heldItemSearch.toLowerCase()) && (
                                <div
                                    onMouseDown={() => {
                                        updatePokemon({ heldItem: heldItemSearch.trim() });
                                        setHeldItemSearch('');
                                        setShowHeldItemDropdown(false);
                                    }}
                                    style={{ padding: '10px 14px', cursor: 'pointer', fontSize: '13px', color: 'var(--color-purple)', fontWeight: 'bold', background: 'var(--tint-purple-bg)', borderTop: filteredHeldItems.length > 0 ? '1px solid var(--border-light)' : 'none' }}
                                >
                                    + Use "{heldItemSearch.trim()}" as custom item
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
            )}
            </div>

            {/* Pokémon Image */}
            <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-light)' }}>
            <InfoSectionHeader
                label="Appearance"
                isOpen={!!openInfoSections.appearance}
                onToggle={() => toggleInfoSection('appearance')}
                summary={`${pokemon.avatar ? 'Custom image set' : 'Default sprite'}${pokemon.shiny ? ' · Shiny ✨' : ''} (optional)`}
            />
            {openInfoSections.appearance && (
            <div style={{ marginBottom: '15px' }}>
                <label style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '12px',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: 'bold',
                    color: 'var(--text-secondary)'
                }}>
                    <input
                        type="checkbox"
                        checked={!!pokemon.shiny}
                        onChange={(e) => updatePokemon({ shiny: e.target.checked })}
                        style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                    />
                    ✨ Shiny
                </label>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    {(() => {
                        const autoSprite = getPokemonSprite(pokemon);
                        const displayImg = pokemon.avatar || autoSprite;
                        if (displayImg) {
                            return (
                                <div style={{ position: 'relative' }}>
                                    <img
                                        src={displayImg}
                                        alt={pokemon.name || pokemon.species}
                                        style={{
                                            width: '80px',
                                            height: '80px',
                                            borderRadius: '8px',
                                            objectFit: 'cover',
                                            border: pokemon.avatar ? '2px solid var(--border-medium)' : '2px solid transparent',
                                            imageRendering: !pokemon.avatar ? 'pixelated' : 'auto',
                                            ...(pokemon.shiny ? { filter: SHINY_SPRITE_FILTER } : null),
                                        }}
                                    />
                                    {pokemon.shiny && (
                                        <span aria-hidden="true" style={shinySparkleStyle('-2px', '16px')}>✨</span>
                                    )}
                                    {pokemon.avatar && (
                                        <button
                                            onClick={() => updatePokemon({ avatar: '' })}
                                            aria-label="Remove custom image"
                                            title="Remove custom image"
                                            style={{
                                                position: 'absolute',
                                                top: '4px',
                                                right: '4px',
                                                width: '22px',
                                                height: '22px',
                                                borderRadius: '50%',
                                                background: 'rgba(0,0,0,0.55)',
                                                color: 'white',
                                                border: 'none',
                                                cursor: 'pointer',
                                                fontSize: '13px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                lineHeight: 1
                                            }}
                                        >
                                            ×
                                        </button>
                                    )}
                                </div>
                            );
                        }
                        return (
                            <div style={{
                                width: '80px',
                                height: '80px',
                                borderRadius: '8px',
                                background: 'var(--bg-light)',
                                border: '2px dashed var(--border-medium)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'var(--text-muted)'
                            }}>
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                                    <circle cx="8.5" cy="8.5" r="1.5"></circle>
                                    <polyline points="21 15 16 10 5 21"></polyline>
                                </svg>
                            </div>
                        );
                    })()}
                    <div style={{ flex: 1, alignSelf: 'flex-start' }}>
                        <label
                            style={{
                                display: 'inline-block',
                                padding: '10px 20px',
                                background: 'var(--gradient-purple)',
                                color: 'white',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '13px',
                                fontWeight: 'bold'
                            }}
                        >
                            Choose Image
                            <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                        resizeImageFile(file).then(dataUrl => {
                                            updatePokemon({ avatar: dataUrl });
                                        }).catch(() => {
                                            toast.error('Could not use that image — try a different file.');
                                        });
                                    }
                                }}
                                style={{ display: 'none' }}
                            />
                        </label>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>
                            Upload an image file (PNG, JPG, etc.)
                        </div>
                    </div>
                </div>
            </div>
            )}
            </div>

            {/* Danger zone */}
            <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-light)', marginTop: '12px' }}>
                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '8px' }}>Danger Zone</div>
                <button
                    onClick={() => deletePokemon()}
                    className="pokemon-action-btn"
                    style={{ background: 'linear-gradient(135deg, var(--danger-btn-start), var(--danger-btn-end))' }}
                    title="Delete this Pokémon"
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                        <path d="M10 11v6M14 11v6"></path>
                        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                    </svg>
                    Delete Pokémon
                </button>
            </div>
        </div>
    );
};

export default PokemonCardInfoTab;
