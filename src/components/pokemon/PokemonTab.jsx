// ============================================================
// Pokemon Tab Component
// ============================================================
// Main Pokemon management tab

import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import PokemonCard from './PokemonCard.jsx';
import { MAX_PARTY_SIZE } from '../../data/constants.js';
import { importSinglePokemon } from '../../utils/exportUtils.js';
import { POKEMON_TYPES, getCombinedTypeEffectiveness } from '../../data/typeChart.js';
import { getTypeColor, getContrastTextColor } from '../../utils/typeUtils.js';
import toast from '../../utils/toast.js';
import { usePokedex, useUI, useModal, useConfirmModal, useTrainerContext, usePokemonContext } from '../../contexts/index.js';
import { MAX_POKEMON_IMPORT_BYTES } from '../../data/constants.js';
import { safeLocalStorageGet, safeLocalStorageSet } from '../../utils/storageUtils.js';
import useTabListKeyboard from '../../hooks/useTabListKeyboard.js';

/**
 * PokemonTab - Main Pokemon management container
 * Uses contexts directly for all state
 */
const PokemonTab = () => {
    // Get state from contexts
    const { customSpecies, setCustomSpecies } = usePokedex();
    const handleTabKeyDown = useTabListKeyboard();
    const { pokemonView, setPokemonView, editingPokemon: editingPokemonId, setEditingPokemon: setEditingPokemonId } = useUI();
    const { setShowCustomSpeciesModal, setEditingCustomSpeciesId, setShowBulkExpModal, openComparison } = useModal();
    const { showConfirm } = useConfirmModal();
    const { trainer, setTrainer, party, reserve, setParty, setReserve, moveToParty, moveToReserve, movePokemonUp, movePokemonDown, sortPokemonList, reorderPokemon } = useTrainerContext();
    const { addPokemon, updatePokemon, restorePokemon, deletePokemon, importPokemon, evolvePokemon, devolvePokemon } = usePokemonContext();
    const [filter, setFilter] = useState(() => ({
        search: '',
        type: safeLocalStorageGet('pta-pokemon-filter-type', '')
    }));
    const [sortDir, setSortDir] = useState(() => safeLocalStorageGet('pta-pokemon-sort-dir', 'asc'));
    const [lastSortBy, setLastSortBy] = useState(() => safeLocalStorageGet('pta-pokemon-sort-by', ''));
    const [showImportOptions, setShowImportOptions] = useState(false);
    const fileInputRef = useRef(null);
    const importDropdownRef = useRef(null);

    // Drag-and-drop state
    const [dragId, setDragId] = useState(null);
    const [dragOverId, setDragOverId] = useState(null);

    // Compare mode state
    const [compareMode, setCompareMode] = useState(false);
    const [compareSelected, setCompareSelected] = useState([]);

    // Active tool panel: 'search' | 'coverage' | 'presets' | null
    const [activePanel, setActivePanel] = useState(null);

    // Party presets
    const [presetName, setPresetName] = useState('');
    const partyPresets = trainer.partyPresets || [];

    const handleSavePreset = () => {
        const name = presetName.trim();
        if (!name) { toast.warning('Enter a preset name.'); return; }
        if (!party.length) { toast.warning('Party is empty.'); return; }
        const preset = { id: Date.now(), name, pokemonIds: party.map(p => p.id) };
        setTrainer(prev => ({ ...prev, partyPresets: [...(prev.partyPresets || []), preset] }));
        setPresetName('');
        toast.success(`Saved preset "${name}"`);
    };

    const handleLoadPreset = (preset) => {
        const all = [...party, ...reserve];
        const newParty = preset.pokemonIds.map(id => all.find(p => p.id === id)).filter(Boolean).slice(0, MAX_PARTY_SIZE);
        const newReserve = all.filter(p => !newParty.find(np => np.id === p.id));
        setParty(newParty);
        setReserve(newReserve);
        toast.success(`Loaded preset "${preset.name}"`);
    };

    const handleDeletePreset = (preset) => {
        showConfirm({
            title: 'Delete Preset?',
            message: `Delete the party preset "${preset.name}"? This does not affect the Pokémon in it, only the saved list.`,
            confirmLabel: 'Delete',
            danger: true,
            onConfirm: () => {
                setTrainer(prev => ({ ...prev, partyPresets: (prev.partyPresets || []).filter(p => p.id !== preset.id) }));
            }
        });
    };

    // Team type coverage — computed from party types + move types
    const teamCoverage = useMemo(() => {
        if (!party.length) return null;
        const weakCount = {};
        const superWeakSet = new Set();
        const resistCount = {};
        const immuneCount = {};
        party.forEach(p => {
            const eff = getCombinedTypeEffectiveness(p.types || []);
            eff.superWeak.forEach(t => { superWeakSet.add(t); weakCount[t] = (weakCount[t] || 0) + 1; });
            eff.weak.forEach(t => { weakCount[t] = (weakCount[t] || 0) + 1; });
            [...eff.resist, ...eff.superResist].forEach(t => { resistCount[t] = (resistCount[t] || 0) + 1; });
            eff.immune.forEach(t => { immuneCount[t] = (immuneCount[t] || 0) + 1; });
        });
        const offenseTypes = new Set();
        party.forEach(p => {
            (p.types || []).forEach(t => offenseTypes.add(t));
            (p.moves || []).forEach(m => { if (m.type) offenseTypes.add(m.type); });
        });
        return { weakCount, superWeakSet, resistCount, immuneCount, offenseTypes };
    }, [party]);

    // Custom species export/import handlers
    const customSpeciesFileRef = useRef(null);

    const handleExportCustomSpecies = () => {
        if (!customSpecies.length) { toast.warning('No custom species to export.'); return; }
        const data = JSON.stringify({ type: 'pta-custom-species', version: '1.0', customSpecies }, null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pta-custom-species-${new Date().toISOString().slice(0,10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success(`Exported ${customSpecies.length} custom species.`);
    };

    const handleImportCustomSpecies = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        if (file.size > 500_000) { toast.error('File too large (max 500 KB).'); return; }
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const parsed = JSON.parse(ev.target.result);
                if (parsed.type !== 'pta-custom-species' || !Array.isArray(parsed.customSpecies)) {
                    toast.error('Invalid custom species file.'); return;
                }
                const incoming = parsed.customSpecies.filter(s => s && typeof s.species === 'string');
                setCustomSpecies(prev => {
                    const existing = new Set(prev.map(s => s.species?.toLowerCase()));
                    const fresh = incoming.filter(s => !existing.has(s.species?.toLowerCase()));
                    toast.success(`Imported ${fresh.length} new species (${incoming.length - fresh.length} duplicates skipped).`);
                    return [...prev, ...fresh];
                });
            } catch { toast.error('Could not parse file — is it valid JSON?'); }
        };
        reader.readAsText(file);
    };

    // Current pokemon list based on view (declared early so hooks below can reference it)
    const currentList = pokemonView === 'party' ? party : reserve;

    const cardListRef = useRef(null);
    const prevListLengthRef = useRef(null);
    const [justAddedId, setJustAddedId] = useState(null);
    const [hasDragged, setHasDragged] = useState(() => !!safeLocalStorageGet('pta-has-dragged', ''));
    const [expandedWeakType, setExpandedWeakType] = useState(null);

    // Reserve has no size cap (unlike the 6-slot party), so a long campaign can
    // accumulate hundreds of stored Pokémon. Paginate it the same way PokedexSection
    // paginates its 809-species list, so a large reserve doesn't mount every card at
    // once. Party is always <=6, so it's never paginated.
    const ROSTER_PAGE_SIZE = 50;
    const [reservePage, setReservePage] = useState(0);

    // Scroll to newly added Pokémon
    useEffect(() => {
        const len = currentList.length;
        if (prevListLengthRef.current !== null && len > prevListLengthRef.current) {
            const newPokemon = currentList[len - 1];
            if (newPokemon) {
                // New Pokémon are appended to the end of the list, which — once paginated —
                // lands on the last page; jump there so the scroll-into-view below can find it.
                if (pokemonView === 'reserve') {
                    setReservePage(Math.floor((len - 1) / ROSTER_PAGE_SIZE));
                }
                setJustAddedId(newPokemon.id);
                setTimeout(() => {
                    if (cardListRef.current) {
                        const lastCard = cardListRef.current.lastElementChild;
                        lastCard?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }
                }, 80);
                setTimeout(() => setJustAddedId(null), 2000);
            }
        }
        prevListLengthRef.current = len;
    }, [currentList.length]); // eslint-disable-line react-hooks/exhaustive-deps

    // Reset to page 1 when switching between Party/Reserve views — filter changes
    // no longer force this (that previously fired on every search keystroke,
    // discarding the user's page position even when it was still valid for the
    // narrowed results). The clamp effect below already prevents being stranded
    // on a now-invalid page when a filter actually shrinks the list past it.
    useEffect(() => {
        setReservePage(0);
    }, [pokemonView]);

    const handleDragStart = useCallback((id) => {
        setDragId(id);
        if (!hasDragged) {
            setHasDragged(true);
            safeLocalStorageSet('pta-has-dragged', '1');
        }
    }, [hasDragged]);
    const handleDragOver = useCallback((id) => { if (id !== dragId) setDragOverId(id); }, [dragId]);
    const handleDrop = useCallback((id) => {
        if (dragId && id !== dragId) reorderPokemon(dragId, id, pokemonView === 'party');
        setDragId(null);
        setDragOverId(null);
    }, [dragId, reorderPokemon, pokemonView]);
    const handleDragEnd = useCallback(() => { setDragId(null); setDragOverId(null); }, []);

    // PokemonCard is React.memo'd — per-card callbacks must keep a stable identity across
    // renders (one bound to each pokemon.id) or every card would re-render whenever any
    // single card's data changes, since inline arrow props are a new reference every render.
    //
    // moveToParty/moveToReserve close over the current party/reserve contents (so they can
    // enforce the 6-Pokémon cap), so they get a new identity every time party/reserve actually
    // changes — same as updatePokemon, which closes over party/reserve to look up the Pokémon
    // being edited, so IT gets a new identity on every single edit to any card. Caching the
    // callbacks object itself (keyed only on pokemonView, as before) meant a card's cached
    // onMoveToParty could keep calling a stale moveToParty closure that still remembered
    // whatever the party size was back when that cache entry was built — e.g. a reserve card
    // untouched since the party was briefly full would still report "party is full" after the
    // party had since dropped below the cap. Rebuilding the cache on every identity change of
    // these functions would defeat the whole optimization (updatePokemon's identity changes on
    // literally every edit). Instead, each cached callback indirects through a ref that's kept
    // pointed at the latest action functions on every render — the outer callback's identity
    // stays stable (so React.memo still bails out), but it always *calls* the freshest version.
    const latestActionsRef = useRef(null);
    latestActionsRef.current = { updatePokemon, restorePokemon, deletePokemon, moveToParty, moveToReserve, movePokemonUp, movePokemonDown, evolvePokemon, devolvePokemon };

    const cardCallbackCache = useRef(new Map());
    const getCardCallbacks = useCallback((id) => {
        const cached = cardCallbackCache.current.get(id);
        if (cached && cached.pokemonView === pokemonView) return cached.callbacks;
        const callbacks = {
            setEditing: (editing) => setEditingPokemonId(editing ? id : null),
            updatePokemon: (updates) => latestActionsRef.current.updatePokemon(id, updates),
            restorePokemon: (snapshot) => latestActionsRef.current.restorePokemon(id, snapshot),
            deletePokemon: () => latestActionsRef.current.deletePokemon(id),
            onMoveToParty: () => latestActionsRef.current.moveToParty(id),
            onMoveToReserve: () => latestActionsRef.current.moveToReserve(id),
            onMoveUp: () => latestActionsRef.current.movePokemonUp(id, pokemonView === 'party'),
            onMoveDown: () => latestActionsRef.current.movePokemonDown(id, pokemonView === 'party'),
            evolvePokemon: (...args) => latestActionsRef.current.evolvePokemon(id, ...args),
            devolvePokemon: (...args) => latestActionsRef.current.devolvePokemon(id, ...args),
        };
        cardCallbackCache.current.set(id, { pokemonView, callbacks });
        return callbacks;
    }, [pokemonView, setEditingPokemonId]);

    // Prune cache entries for Pokémon no longer in the roster (released/evolved away)
    useEffect(() => {
        const liveIds = new Set([...party, ...reserve].map(p => p.id));
        for (const id of cardCallbackCache.current.keys()) {
            if (!liveIds.has(id)) cardCallbackCache.current.delete(id);
        }
    }, [party, reserve]);

    const toggleCompareSelect = useCallback((id) => {
        setCompareSelected(prev => {
            if (prev.includes(id)) return prev.filter(x => x !== id);
            // Picking a 3rd Pokémon replaces the oldest selection rather than
            // silently doing nothing — same pattern as TypeChartSection's type picker.
            if (prev.length >= 2) return [prev[1], id];
            return [...prev, id];
        });
    }, []);

    const exitCompareMode = useCallback(() => {
        setCompareMode(false);
        setCompareSelected([]);
    }, []);

    // Close coverage/presets panel when switching to reserve view
    useEffect(() => {
        if (pokemonView !== 'party') setActivePanel(p => (p === 'coverage' || p === 'presets') ? null : p);
    }, [pokemonView]);

    // Persist filter and sort preferences across sessions
    useEffect(() => { safeLocalStorageSet('pta-pokemon-filter-type', filter.type); }, [filter.type]);
    useEffect(() => { safeLocalStorageSet('pta-pokemon-sort-dir', sortDir); }, [sortDir]);
    useEffect(() => { safeLocalStorageSet('pta-pokemon-sort-by', lastSortBy); }, [lastSortBy]);

    // Close import dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (importDropdownRef.current && !importDropdownRef.current.contains(event.target)) {
                setShowImportOptions(false);
            }
        };

        if (showImportOptions) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showImportOptions]);

    // Handle file import
    const handleFileImport = (event) => {
        const file = event.target.files[0];
        if (!file) return;

        // Security: Check file size before reading
        if (file.size > MAX_POKEMON_IMPORT_BYTES) {
            toast.error('File too large. Maximum file size is 100KB.');
            event.target.value = '';
            setShowImportOptions(false);
            return;
        }

        // Security: Check file type
        if (!file.name.endsWith('.json') && file.type !== 'application/json') {
            toast.error('Invalid file type. Please select a JSON file.');
            event.target.value = '';
            setShowImportOptions(false);
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const pokemon = importSinglePokemon(e.target.result);
                if (pokemon) {
                    confirmImportPokemon(pokemon);
                }
            } catch (err) {
                toast.error('Error reading file: ' + err.message);
            }
        };
        reader.readAsText(file);
        event.target.value = ''; // Reset input
        setShowImportOptions(false);
    };

    // Handle clipboard import
    const handleClipboardImport = async () => {
        try {
            const text = await navigator.clipboard.readText();
            const pokemon = importSinglePokemon(text);
            if (pokemon) {
                confirmImportPokemon(pokemon);
            } else {
                toast.error('Invalid Pokémon data in clipboard. Make sure you copied a valid PTA Pokémon export.');
            }
        } catch (err) {
            toast.error('Could not read from clipboard. Please use the file import option instead.');
        }
        setShowImportOptions(false);
    };

    // A trade/gift import silently overwrites nothing of the importer's own, but it's
    // still an unreviewed payload from outside the app — show what's about to be added
    // and which list it's landing in before committing, instead of adding on parse alone.
    const confirmImportPokemon = (pokemon) => {
        const destination = pokemonView === 'party' ? 'Party' : 'Reserve';
        showConfirm({
            title: 'Import this Pokémon?',
            message: [
                `Name: ${pokemon.name || pokemon.species}`,
                `Species: ${pokemon.species}`,
                `Level: ${pokemon.level || 1}`,
                `Type: ${(pokemon.types || []).join(' / ') || 'Unknown'}`,
                '',
                `This will be added to your ${destination}.`
            ].join('\n'),
            confirmLabel: 'Add Pokémon',
            onConfirm: () => {
                importPokemon(pokemon, pokemonView === 'party');
                toast.success(`${pokemon.name || pokemon.species} was added to your ${pokemonView}!`);
            }
        });
    };

    // Filtered list (sorting is done via sortPokemonList action, not here)
    const filteredList = useMemo(() => {
        let result = [...currentList];

        // Search filter
        if (filter.search.trim()) {
            const query = filter.search.toLowerCase();
            result = result.filter(p =>
                (p.name || '').toLowerCase().includes(query) ||
                (p.species || '').toLowerCase().includes(query) ||
                p.types?.some(t => t.toLowerCase().includes(query))
            );
        }

        // Type filter
        if (filter.type) {
            result = result.filter(p =>
                p.types?.some(t => t.toLowerCase() === filter.type.toLowerCase())
            );
        }

        return result;
    }, [currentList, filter]);

    const reserveTotalPages = Math.max(1, Math.ceil(filteredList.length / ROSTER_PAGE_SIZE));

    // Deleting/evolving a Pokémon can shrink the list enough that the current page
    // no longer exists (e.g. removing the last item on page 2) — clamp back down
    // instead of showing a blank "page N of fewer-than-N" dead end.
    useEffect(() => {
        setReservePage(p => Math.min(p, reserveTotalPages - 1));
    }, [reserveTotalPages]);

    const pagedList = pokemonView === 'reserve'
        ? filteredList.slice(reservePage * ROSTER_PAGE_SIZE, (reservePage + 1) * ROSTER_PAGE_SIZE)
        : filteredList;

    const handleAddPokemon = () => {
        addPokemon();
    };

    // Handle sort action - sorts the actual data
    const handleSort = (sortBy, direction) => {
        if (sortBy) {
            setLastSortBy(sortBy);
            sortPokemonList(pokemonView === 'party', sortBy, direction || sortDir);
        }
    };

    return (
        <div>
            <h2 className="section-title">Pokémon</h2>
            <p className="section-description">
                Party Pokémon travel with you (max {MAX_PARTY_SIZE}). Reserve stores additional Pokémon for later.
            </p>

            {/* View Toggle */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '15px', flexWrap: 'wrap', alignItems: 'center' }}>
                <div role="tablist" className="tabs" onKeyDown={handleTabKeyDown} style={{ flex: 1 }}>
                    <button
                        role="tab"
                        aria-selected={pokemonView === 'party'}
                        tabIndex={pokemonView === 'party' ? 0 : -1}
                        className={`tab ${pokemonView === 'party' ? 'active' : ''}`}
                        onClick={() => setPokemonView('party')}
                    >
                        Party ({party.length}/{MAX_PARTY_SIZE})
                    </button>
                    <button
                        role="tab"
                        aria-selected={pokemonView === 'reserve'}
                        tabIndex={pokemonView === 'reserve' ? 0 : -1}
                        className={`tab ${pokemonView === 'reserve' ? 'active' : ''}`}
                        onClick={() => setPokemonView('reserve')}
                    >
                        Reserve ({reserve.length})
                    </button>
                </div>

                {/* Add Pokémon — the frequent action, always one tap. Lower-frequency
                    ways to populate the roster (Import, Presets, Custom Species) live
                    in the "⋯ More" overflow menu below instead of competing for space here. */}
                <button
                    onClick={handleAddPokemon}
                    className="pokemon-action-btn import"
                    style={{ padding: '10px 14px', borderRadius: '6px' }}
                    title="Add a new Pokémon"
                >
                    + Add
                </button>

                {/* Hidden file input for Import From File, triggered from the More menu */}
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json"
                    onChange={handleFileImport}
                    style={{ display: 'none' }}
                />

                {/* "More" overflow menu — Import, Presets, Custom Species */}
                <div ref={importDropdownRef} style={{ position: 'relative', display: 'flex' }}>
                    <button
                        onClick={() => setShowImportOptions(!showImportOptions)}
                        className="btn btn-secondary"
                        style={{ padding: '10px 14px' }}
                        aria-haspopup="true"
                        aria-expanded={showImportOptions}
                        title="Import, Presets, and Custom Species"
                    >
                        ⋯ More
                    </button>

                    {showImportOptions && (
                        <div className="pokemon-import-dropdown" style={{
                            position: 'absolute',
                            top: '100%',
                            right: 0,
                            marginTop: '4px',
                            borderRadius: '8px',
                            boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
                            minWidth: '220px',
                            zIndex: 100,
                            overflow: 'hidden'
                        }}>
                            <div style={{
                                padding: '10px 14px',
                                background: 'linear-gradient(135deg, var(--poke-orange), var(--poke-orange-dark))',
                                color: 'white',
                                fontSize: '12px',
                                fontWeight: 700
                            }}>
                                Import Pokémon
                            </div>
                            <button
                                onClick={() => { fileInputRef.current?.click(); setShowImportOptions(false); }}
                                className="pokemon-import-option"
                                style={{
                                    width: '100%',
                                    padding: '12px 14px',
                                    border: 'none',
                                    background: 'transparent',
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '10px',
                                    fontSize: '14px',
                                    transition: 'background 0.15s'
                                }}
                            >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-purple)" strokeWidth="2">
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                    <polyline points="14 2 14 8 20 8"></polyline>
                                </svg>
                                From File (.json)
                            </button>
                            <button
                                onClick={() => { handleClipboardImport(); setShowImportOptions(false); }}
                                className="pokemon-import-option"
                                style={{
                                    width: '100%',
                                    padding: '12px 14px',
                                    border: 'none',
                                    background: 'transparent',
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '10px',
                                    fontSize: '14px',
                                    transition: 'background 0.15s'
                                }}
                            >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-purple)" strokeWidth="2">
                                    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
                                    <rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect>
                                </svg>
                                From Clipboard
                            </button>
                            <div className="pokemon-import-footer" style={{
                                padding: '8px 14px',
                                fontSize: '12px',
                                borderTop: '1px solid var(--border-light)'
                            }}>
                                Receive Pokemon from trades or gifts
                            </div>
                            <div style={{ borderTop: '1px solid var(--border-light)' }}>
                                {pokemonView === 'party' && (
                                    <button
                                        onClick={() => { setActivePanel(p => p === 'presets' ? null : 'presets'); setShowImportOptions(false); }}
                                        className="pokemon-import-option"
                                        style={{
                                            width: '100%', padding: '12px 14px', border: 'none', background: 'transparent',
                                            cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center',
                                            gap: '10px', fontSize: '14px'
                                        }}
                                    >
                                        ⭐ Party Presets
                                        {partyPresets.length > 0 && (
                                            <span style={{ marginLeft: 'auto', background: 'var(--bg-secondary)', color: 'var(--text-muted)', borderRadius: '8px', padding: '0 6px', fontSize: '11px', fontWeight: 'bold' }}>
                                                {partyPresets.length}
                                            </span>
                                        )}
                                    </button>
                                )}
                                <button
                                    onClick={() => { setEditingCustomSpeciesId(null); setShowCustomSpeciesModal(true); setShowImportOptions(false); }}
                                    className="pokemon-import-option"
                                    style={{
                                        width: '100%', padding: '12px 14px', border: 'none', background: 'transparent',
                                        cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center',
                                        gap: '10px', fontSize: '14px'
                                    }}
                                    title="Create or edit homebrew species"
                                >
                                    ✨ Custom Species
                                    {customSpecies.length > 0 && (
                                        <span style={{ marginLeft: 'auto', background: 'var(--tint-purple-bg)', color: 'var(--color-purple-text)', borderRadius: '8px', padding: '0 6px', fontSize: '11px', fontWeight: 'bold', border: '1px solid var(--tint-purple-border)' }}>
                                            {customSpecies.length}
                                        </span>
                                    )}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                <button
                    onClick={() => {
                        if (compareMode) {
                            exitCompareMode();
                        } else {
                            setCompareMode(true);
                            setCompareSelected([]);
                        }
                    }}
                    className={`btn ${compareMode ? 'btn-purple' : 'btn-secondary'}`}
                    style={{ padding: '10px 16px' }}
                    title="Compare two Pokémon side by side"
                >
                    {compareMode ? 'Exit Compare' : 'Compare'}
                </button>

                {compareMode && compareSelected.length === 2 && (
                    <button
                        onClick={() => { openComparison(compareSelected[0], compareSelected[1]); exitCompareMode(); }}
                        className="btn btn-purple"
                        style={{ padding: '10px 16px' }}
                    >
                        View Comparison →
                    </button>
                )}

                {pokemonView === 'party' && (
                    <button
                        onClick={() => setShowBulkExpModal(true)}
                        className="btn btn-secondary"
                        style={{ padding: '10px 16px' }}
                        title="Award EXP to multiple party Pokemon"
                    >
                        Award EXP
                    </button>
                )}
            </div>

            {/* Compare mode guidance — checkboxes appear on every card with no other
                explanation, so spell out what to do and show live progress. */}
            {compareMode && (
                <div style={{
                    display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '12px',
                    padding: '8px 12px', borderRadius: '8px',
                    background: 'var(--tint-purple-bg)', border: '1px solid var(--tint-purple-border)',
                    fontSize: '13px', color: 'var(--color-purple)', fontWeight: 'bold'
                }}>
                    <span aria-hidden="true">☑</span>
                    {compareSelected.length === 0 && 'Tap two Pokémon below to compare them.'}
                    {compareSelected.length === 1 && '1 of 2 selected — tap one more Pokémon (Party or Reserve both work).'}
                    {compareSelected.length === 2 && '2 selected — click "View Comparison →" above.'}
                </div>
            )}

            {/* Tools toolbar — Search / Coverage (Presets and Custom Species moved into the "⋯ More" menu above) */}
            <div style={{ display: 'flex', gap: '6px', marginBottom: '12px', flexWrap: 'wrap' }}>
                <button
                    onClick={() => setActivePanel(p => p === 'search' ? null : 'search')}
                    aria-pressed={activePanel === 'search'}
                    style={{
                        padding: '6px 13px', borderRadius: '20px', cursor: 'pointer',
                        border: `1.5px solid ${activePanel === 'search' ? 'var(--color-purple)' : 'var(--border-medium)'}`,
                        background: activePanel === 'search' ? 'var(--color-purple)' : 'var(--input-bg)',
                        color: activePanel === 'search' ? 'white' : 'var(--text-primary)',
                        fontSize: '12px', fontWeight: 'bold',
                        display: 'flex', alignItems: 'center', gap: '5px'
                    }}
                >
                    🔍 Search
                    {(filter.search || filter.type) && (
                        <span style={{ background: activePanel === 'search' ? 'var(--bg-primary)' : 'var(--poke-orange)', color: 'white', borderRadius: '8px', padding: '0 5px', fontSize: '11px', fontWeight: 'bold', minWidth: '18px', textAlign: 'center' }}>
                            {[filter.search && '✓', filter.type && filter.type].filter(Boolean).join(' ')}
                        </span>
                    )}
                </button>

                {pokemonView === 'party' && party.length > 0 && (
                    <button
                        onClick={() => setActivePanel(p => p === 'coverage' ? null : 'coverage')}
                        aria-pressed={activePanel === 'coverage'}
                        style={{
                            padding: '6px 13px', borderRadius: '20px', cursor: 'pointer',
                            border: `1.5px solid ${activePanel === 'coverage' ? 'var(--color-purple)' : 'var(--border-medium)'}`,
                            background: activePanel === 'coverage' ? 'var(--color-purple)' : 'var(--input-bg)',
                            color: activePanel === 'coverage' ? 'white' : 'var(--text-primary)',
                            fontSize: '12px', fontWeight: 'bold',
                            display: 'flex', alignItems: 'center', gap: '5px'
                        }}
                    >
                        📊 Coverage
                    </button>
                )}

            </div>

            {/* Search panel */}
            {activePanel === 'search' && (
                <div className="section-card" style={{ marginBottom: '15px' }}>
                    <div style={{ marginBottom: '12px' }}>
                        <input
                            type="text"
                            placeholder="Search by name, species, or type..."
                            value={filter.search}
                            onChange={(e) => setFilter(prev => ({ ...prev, search: e.target.value }))}
                            style={{
                                width: '100%',
                                padding: '10px 15px',
                                borderRadius: '8px',
                                border: '2px solid var(--border-medium)',
                                fontSize: '14px',
                                background: 'var(--input-bg)',
                                color: 'var(--text-primary)'
                            }}
                        />
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                        <select
                            value={filter.type}
                            onChange={(e) => setFilter(prev => ({ ...prev, type: e.target.value }))}
                            style={{
                                padding: '8px 12px', borderRadius: '6px',
                                border: '1px solid var(--border-medium)', fontSize: '13px',
                                background: filter.type ? getTypeColor(filter.type) : 'var(--input-bg)',
                                color: filter.type ? getContrastTextColor(getTypeColor(filter.type)) : 'var(--text-primary)'
                            }}
                        >
                            <option value="">All Types</option>
                            {POKEMON_TYPES.map(type => (
                                <option key={type} value={type}>{type}</option>
                            ))}
                        </select>
                        <select
                            value={lastSortBy}
                            onChange={(e) => handleSort(e.target.value)}
                            style={{ padding: '8px 12px', borderRadius: '6px', border: `1px solid ${lastSortBy ? 'var(--color-purple)' : 'var(--border-medium)'}`, fontSize: '13px', background: lastSortBy ? 'var(--tint-purple-bg)' : 'var(--input-bg)', color: 'var(--text-primary)' }}
                        >
                            <option value="">Sort by...</option>
                            <option value="name">Name</option>
                            <option value="level">Level</option>
                            <option value="species">Species</option>
                            <option value="type">Type</option>
                        </select>
                        <button
                            onClick={() => {
                                const newDir = sortDir === 'asc' ? 'desc' : 'asc';
                                setSortDir(newDir);
                                if (lastSortBy) handleSort(lastSortBy, newDir);
                            }}
                            style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', cursor: 'pointer', fontSize: '13px', color: 'var(--text-primary)' }}
                            title={sortDir === 'asc' ? 'Ascending — click to reverse' : 'Descending — click to reverse'}
                        >
                            {sortDir === 'asc' ? '↑ Asc' : '↓ Desc'}
                        </button>
                        {(filter.search || filter.type) && (
                            <>
                                <span style={{ fontSize: '12px', color: 'var(--text-muted)', alignSelf: 'center' }}>
                                    {filteredList.length} result{filteredList.length !== 1 ? 's' : ''}
                                </span>
                                <button
                                    onClick={() => setFilter({ search: '', type: '' })}
                                    style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--tint-fail-border)', background: 'var(--tint-fail-bg)', color: 'var(--color-danger-text)', cursor: 'pointer', fontSize: '13px' }}
                                >
                                    Clear
                                </button>
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* Coverage panel */}
            {activePanel === 'coverage' && pokemonView === 'party' && party.length > 0 && teamCoverage && (
                <div className="section-card" style={{ marginBottom: '15px' }}>
                    {/* Summary line */}
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '12px', padding: '6px 10px', background: 'var(--bg-light)', borderRadius: '6px' }}>
                        <strong style={{ color: 'var(--text-primary)' }}>{teamCoverage.offenseTypes.size}</strong> type{teamCoverage.offenseTypes.size !== 1 ? 's' : ''} covered offensively
                        {' · '}
                        <strong style={{ color: Object.keys(teamCoverage.weakCount).length > 0 ? 'var(--color-danger-text)' : 'var(--color-success-text)' }}>
                            {Object.keys(teamCoverage.weakCount).length}
                        </strong> defensive weakness{Object.keys(teamCoverage.weakCount).length !== 1 ? 'es' : ''}
                        {teamCoverage.superWeakSet.size > 0 && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', marginLeft: '4px', padding: '1px 6px', borderRadius: '8px', background: 'var(--tint-fail-bg)', border: '1px solid var(--tint-fail-border)', color: 'var(--color-danger-text)', fontWeight: 'bold', fontSize: '12px' }}>{teamCoverage.superWeakSet.size} ×4</span>
                        )}
                    </div>
                    {/* Defensive weaknesses */}
                    <div style={{ marginBottom: '14px' }}>
                        <div style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                            🛡 Defensive Weaknesses
                        </div>
                        {(() => {
                            const sorted = POKEMON_TYPES
                                .filter(t => teamCoverage.weakCount[t])
                                .sort((a, b) => (teamCoverage.weakCount[b] || 0) - (teamCoverage.weakCount[a] || 0));
                            if (!sorted.length) return (
                                <span style={{ fontSize: '12px', color: 'var(--color-success-text)' }}>✅ No shared weaknesses!</span>
                            );
                            return (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                    {sorted.map(t => {
                                        const weakPokemon = party.filter(p => {
                                            const eff = getCombinedTypeEffectiveness(p.types || []);
                                            return [...eff.weak, ...eff.superWeak].includes(t);
                                        });
                                        const isExpanded = expandedWeakType === t;
                                        return (
                                            <div key={t} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                                <button
                                                    onClick={() => setExpandedWeakType(isExpanded ? null : t)}
                                                    style={{
                                                        padding: '3px 8px', borderRadius: '10px',
                                                        background: getTypeColor(t), color: 'white',
                                                        fontSize: '12px', fontWeight: 'bold', border: 'none', cursor: 'pointer',
                                                        display: 'flex', alignItems: 'center', gap: '4px',
                                                        outline: isExpanded ? '2px solid white' : teamCoverage.superWeakSet.has(t) ? '2px solid var(--color-danger-text)' : 'none'
                                                    }}
                                                    title={teamCoverage.superWeakSet.has(t) ? '×4 weakness! At least one Pokémon takes quadruple damage' : 'Click to see which Pokémon are weak'}
                                                >
                                                    {teamCoverage.superWeakSet.has(t) && <span style={{ fontSize: '12px' }}>⚠</span>}
                                                    {t}
                                                    <span style={{ background: 'var(--bg-primary)', borderRadius: '8px', padding: '0 4px', fontSize: '12px' }}>
                                                        ×{teamCoverage.weakCount[t]}
                                                    </span>
                                                </button>
                                                {isExpanded && (
                                                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', paddingLeft: '4px', lineHeight: 1.5 }}>
                                                        {weakPokemon.map(p => p.name || p.species).join(', ')}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            );
                        })()}
                    </div>

                    {/* Immunities */}
                    {Object.keys(teamCoverage.immuneCount).length > 0 && (
                        <div style={{ marginBottom: '14px' }}>
                            <div style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                🔰 Immunities
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                {POKEMON_TYPES.filter(t => teamCoverage.immuneCount[t]).map(t => (
                                    <span key={t} style={{
                                        padding: '3px 8px', borderRadius: '10px',
                                        background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                                        border: '1px solid var(--border-medium)',
                                        fontSize: '12px', fontWeight: 'bold',
                                        display: 'flex', alignItems: 'center', gap: '4px'
                                    }}>
                                        {t}
                                        <span style={{ background: 'var(--border-medium)', borderRadius: '8px', padding: '0 4px', fontSize: '12px' }}>
                                            ×{teamCoverage.immuneCount[t]}
                                        </span>
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Offensive coverage */}
                    <div>
                        <div style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                            ⚔️ Offensive Coverage (STAB + Move Types)
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                            {POKEMON_TYPES.map(t => {
                                const covered = teamCoverage.offenseTypes.has(t);
                                return (
                                    <span key={t} style={{
                                        padding: '3px 8px', borderRadius: '10px',
                                        background: covered ? getTypeColor(t) : 'var(--border-medium)',
                                        color: covered ? 'white' : 'var(--text-muted)',
                                        fontSize: '12px', fontWeight: covered ? 'bold' : 'normal',
                                        opacity: covered ? 1 : 0.7
                                    }}>
                                        {t}
                                    </span>
                                );
                            })}
                        </div>
                        {teamCoverage.offenseTypes.size >= POKEMON_TYPES.length ? (
                            <div style={{ fontSize: '12px', color: 'var(--color-success-text)', marginTop: '6px', fontWeight: 'bold' }}>
                                ✓ All types covered
                            </div>
                        ) : (
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>
                                Missing: {POKEMON_TYPES.filter(t => !teamCoverage.offenseTypes.has(t)).join(', ')}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Presets panel */}
            {activePanel === 'presets' && pokemonView === 'party' && (
                <div className="section-card" style={{ marginBottom: '15px' }}>
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                        <input
                            type="text"
                            value={presetName}
                            onChange={(e) => setPresetName(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSavePreset()}
                            placeholder="Preset name (e.g. Cave Team)"
                            style={{
                                flex: 1, padding: '8px 10px', borderRadius: '6px',
                                border: '1px solid var(--border-medium)',
                                background: 'var(--input-bg)', color: 'var(--text-primary)', fontSize: '13px'
                            }}
                        />
                        <button
                            onClick={handleSavePreset}
                            style={{ padding: '8px 14px', background: 'var(--color-purple)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold', whiteSpace: 'nowrap' }}
                        >
                            Save Party
                        </button>
                    </div>
                    {partyPresets.length === 0 ? (
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', padding: '8px' }}>
                            No presets saved yet. Name your current party above and click <strong>Save Party</strong> to store it — then reload it any time with one click.
                        </div>
                    ) : (
                        <div style={{ display: 'grid', gap: '6px' }}>
                            {partyPresets.map(preset => {
                                const allPokemon = [...party, ...reserve];
                                const members = preset.pokemonIds.map(id => allPokemon.find(p => p.id === id)).filter(Boolean);
                                return (
                                    <div key={preset.id} style={{
                                        display: 'flex', alignItems: 'center', gap: '8px',
                                        padding: '8px 10px', borderRadius: '6px',
                                        background: 'var(--input-bg)', border: '1px solid var(--border-medium)'
                                    }}>
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ fontWeight: 'bold', fontSize: '13px' }}>{preset.name}</div>
                                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {members.length ? members.map(p => p.name || p.species).join(', ') : '(Pokémon not found)'}
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => handleLoadPreset(preset)}
                                            style={{ padding: '5px 10px', background: 'var(--color-purple)', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold', whiteSpace: 'nowrap' }}
                                        >
                                            Load
                                        </button>
                                        <button
                                            onClick={() => handleDeletePreset(preset)}
                                            style={{ padding: '5px 8px', background: 'var(--danger-btn-start)', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}
                                            title="Delete preset"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Custom Species — Export / Import */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '15px', alignItems: 'center', flexWrap: 'wrap' }}>
                {customSpecies.length > 0 && (
                    <>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            {customSpecies.length} custom species
                        </span>
                        <button
                            onClick={handleExportCustomSpecies}
                            style={{ padding: '6px 12px', background: 'var(--color-purple)', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                        >
                            ↑ Export Custom Species
                        </button>
                    </>
                )}
                <button
                    onClick={() => customSpeciesFileRef.current?.click()}
                    style={{ padding: '6px 12px', background: 'var(--input-bg)', color: 'var(--text-primary)', border: '1px solid var(--border-medium)', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}
                >
                    ↓ Import Custom Species
                </button>
                <input ref={customSpeciesFileRef} type="file" accept=".json" onChange={handleImportCustomSpecies} style={{ display: 'none' }} />
            </div>

            {/* Pokemon List */}
            {filteredList.length === 0 ? (
                <div className="empty-state" style={{ marginTop: '10px' }}>
                    {currentList.length === 0 ? (
                        <>
                            <span className="empty-state-icon">
                                {pokemonView === 'party' ? '🐾' : '📦'}
                            </span>
                            <p className="empty-state-title">
                                {pokemonView === 'party' ? 'No Pokémon in your party' : 'Reserve is empty'}
                            </p>
                            <p className="empty-state-description">
                                {pokemonView === 'party'
                                    ? trainer.level === 0
                                        ? 'Build your team here. Party holds up to 6 Pokémon; extras go to Reserve.'
                                        : 'Add Pokémon to your party to take them on your adventure!'
                                    : 'Move Pokémon here from your party, or add new ones to store them.'}
                            </p>
                            <button
                                onClick={handleAddPokemon}
                                className="btn btn-purple"
                                style={{ marginTop: '16px' }}
                            >
                                + Add Your First Pokémon
                            </button>
                        </>
                    ) : (
                        <>
                            <span className="empty-state-icon">🔍</span>
                            <p className="empty-state-title">No matches found</p>
                            <p className="empty-state-description">
                                Try a different search term or clear the filters.
                            </p>
                            <button
                                onClick={() => setFilter({ search: '', type: '' })}
                                className="btn btn-secondary"
                                style={{ marginTop: '12px' }}
                            >
                                Clear Filters
                            </button>
                        </>
                    )}
                </div>
            ) : (
                <>
                {!hasDragged && !compareMode && currentList.length > 1 && (
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', marginBottom: '8px', opacity: 0.7 }}>
                        ⠿ Drag the grip handle on any card to reorder
                    </div>
                )}
                {pokemonView === 'reserve' && filteredList.length > ROSTER_PAGE_SIZE && (
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', marginBottom: '8px' }}>
                        {reservePage * ROSTER_PAGE_SIZE + 1}–{Math.min((reservePage + 1) * ROSTER_PAGE_SIZE, filteredList.length)} / {filteredList.length}
                    </div>
                )}
                <div ref={cardListRef} className="pokemon-roster-grid">
                    {pagedList.map((pokemon) => {
                        // Use actual position in unfiltered list for move up/down
                        const actualIndex = currentList.findIndex(p => p.id === pokemon.id);
                        const isEditingThis = editingPokemonId === pokemon.id;
                        const cardCallbacks = getCardCallbacks(pokemon.id);
                        return (
                            <div
                                key={pokemon.id}
                                className={justAddedId === pokemon.id ? 'pokemon-card-just-added' : undefined}
                                style={isEditingThis ? { gridColumn: '1 / -1' } : undefined}
                            >
                            <PokemonCard
                                pokemon={pokemon}
                                isEditing={isEditingThis}
                                setEditing={cardCallbacks.setEditing}
                                updatePokemon={cardCallbacks.updatePokemon}
                                restorePokemon={cardCallbacks.restorePokemon}
                                deletePokemon={cardCallbacks.deletePokemon}
                                isInParty={pokemonView === 'party'}
                                canMoveToParty={pokemonView === 'reserve' && party.length < MAX_PARTY_SIZE}
                                onMoveToParty={cardCallbacks.onMoveToParty}
                                onMoveToReserve={cardCallbacks.onMoveToReserve}
                                onMoveUp={cardCallbacks.onMoveUp}
                                onMoveDown={cardCallbacks.onMoveDown}
                                canMoveUp={actualIndex > 0}
                                canMoveDown={actualIndex < currentList.length - 1}
                                evolvePokemon={cardCallbacks.evolvePokemon}
                                devolvePokemon={cardCallbacks.devolvePokemon}
                                isDragging={dragId === pokemon.id}
                                isDragOver={dragOverId === pokemon.id}
                                onDragStart={handleDragStart}
                                onDragOver={handleDragOver}
                                onDrop={handleDrop}
                                onDragEnd={handleDragEnd}
                                compareMode={compareMode}
                                isCompareSelected={compareSelected.includes(pokemon.id)}
                                onToggleCompare={toggleCompareSelect}
                            />
                            </div>
                        );
                    })}
                    {/* Empty party-slot placeholders — only when the party is shown
                        unfiltered, so capacity (e.g. "4/6") is visually obvious without
                        counting tiles, and filtered-out members don't look like gaps */}
                    {pokemonView === 'party' && !compareMode && !filter.search && !filter.type &&
                        Array.from({ length: Math.max(0, MAX_PARTY_SIZE - party.length) }).map((_, i) => (
                            <div key={`ghost-${i}`} className="party-slot-ghost" aria-hidden="true" title="Open party slot">
                                <span style={{ fontSize: '22px', opacity: 0.4 }}>+</span>
                            </div>
                        ))
                    }
                </div>
                {pokemonView === 'reserve' && filteredList.length > ROSTER_PAGE_SIZE && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
                        <button
                            onClick={() => setReservePage(0)}
                            disabled={reservePage === 0}
                            aria-label="First page"
                            style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', cursor: reservePage === 0 ? 'not-allowed' : 'pointer', opacity: reservePage === 0 ? 0.4 : 1, fontSize: '12px' }}
                        >«</button>
                        <button
                            onClick={() => setReservePage(p => p - 1)}
                            disabled={reservePage === 0}
                            aria-label="Previous page"
                            style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', cursor: reservePage === 0 ? 'not-allowed' : 'pointer', opacity: reservePage === 0 ? 0.4 : 1, fontSize: '12px' }}
                        >‹ Prev</button>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '0 4px' }}>
                            Page {reservePage + 1} of {reserveTotalPages}
                        </span>
                        <button
                            onClick={() => setReservePage(p => p + 1)}
                            disabled={reservePage >= reserveTotalPages - 1}
                            aria-label="Next page"
                            style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', cursor: reservePage >= reserveTotalPages - 1 ? 'not-allowed' : 'pointer', opacity: reservePage >= reserveTotalPages - 1 ? 0.4 : 1, fontSize: '12px' }}
                        >Next ›</button>
                        <button
                            onClick={() => setReservePage(reserveTotalPages - 1)}
                            disabled={reservePage >= reserveTotalPages - 1}
                            aria-label="Last page"
                            style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', cursor: reservePage >= reserveTotalPages - 1 ? 'not-allowed' : 'pointer', opacity: reservePage >= reserveTotalPages - 1 ? 0.4 : 1, fontSize: '12px' }}
                        >»</button>
                    </div>
                )}
                </>
            )}
        </div>
    );
};

export default PokemonTab;
