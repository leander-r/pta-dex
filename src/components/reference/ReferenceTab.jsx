// ============================================================
// Reference Tab Component
// ============================================================
// Quick reference section with type chart, moves, abilities, etc.

import { useState, useRef, useEffect, useMemo } from 'react';
import { useUI, usePokedex, useFilter } from '../../contexts/index.js';
import { GAME_DATA } from '../../data/configs.js';

// Sub-components for each reference section
import TypeChartSection from './TypeChartSection.jsx';
import NaturesSection from './NaturesSection.jsx';
import MovesSection from './MovesSection.jsx';
import AbilitiesSection from './AbilitiesSection.jsx';
import ExpChartSection from './ExpChartSection.jsx';
import GameRulesSection from './GameRulesSection.jsx';
import PokedexSection from './PokedexSection.jsx';
import TrainerClassesSection from './TrainerClassesSection.jsx';
import TrainerFeaturesSection from './TrainerFeaturesSection.jsx';
import useTabListKeyboard from '../../hooks/useTabListKeyboard.js';

/**
 * ReferenceTab - Quick reference database browser
 * Sub-components use context for showDetail directly
 */
const ReferenceTab = () => {
    const [activeSection, setActiveSection] = useState('pokedex');
    const visitedRef = useRef(new Set(['pokedex']));
    const { pokedexJumpTarget, referenceTab, setReferenceTab, setPokedexJumpTarget } = useUI();
    const { pokedex, customSpecies } = usePokedex();
    const { setMovesFilter, setAbilitiesFilter } = useFilter();
    const handleTabKeyDown = useTabListKeyboard();

    // Always-visible cross-section search — a player hunting for a specific move,
    // ability, or species shouldn't have to guess which of the 9 sub-tabs to open
    // first just to start typing a name.
    const [globalQuery, setGlobalQuery] = useState('');
    const [showResults, setShowResults] = useState(false);
    const searchBoxRef = useRef(null);

    useEffect(() => {
        if (!showResults) return;
        const handleOutsideClick = (e) => {
            if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) setShowResults(false);
        };
        document.addEventListener('mousedown', handleOutsideClick);
        return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, [showResults]);

    const globalMatches = useMemo(() => {
        const q = globalQuery.trim().toLowerCase();
        if (!q) return { species: [], moves: [], abilities: [] };
        const allSpecies = [...pokedex, ...(customSpecies || [])];
        const species = [...new Set(allSpecies.map(s => s.species))]
            .filter(name => name.toLowerCase().includes(q)).sort().slice(0, 6);
        const moves = Object.keys(GAME_DATA.moves || {})
            .filter(name => name.toLowerCase().includes(q)).sort().slice(0, 6);
        const abilities = Object.keys(GAME_DATA.abilities || {})
            .filter(name => name.toLowerCase().includes(q)).sort().slice(0, 6);
        return { species, moves, abilities };
    }, [globalQuery, pokedex, customSpecies]);

    const hasGlobalMatches = globalMatches.species.length > 0 || globalMatches.moves.length > 0 || globalMatches.abilities.length > 0;

    const jumpTo = (section, name) => {
        if (section === 'pokedex') setPokedexJumpTarget(name);
        else if (section === 'moves') setMovesFilter(prev => ({ ...prev, search: name }));
        else setAbilitiesFilter(prev => ({ ...prev, search: name }));
        visitedRef.current.add(section);
        setActiveSection(section);
        setGlobalQuery('');
        setShowResults(false);
    };

    // A "View in Pokédex" link elsewhere in the app sets pokedexJumpTarget —
    // switch to the Pokédex sub-section so PokedexSection can pick it up.
    useEffect(() => {
        if (pokedexJumpTarget) {
            visitedRef.current.add('pokedex');
            setActiveSection('pokedex');
        }
    }, [pokedexJumpTarget]);

    // A "View full entry" link from the DetailModal (move/ability) sets referenceTab —
    // switch to that sub-section, then clear it so it doesn't fire again on a later
    // unrelated re-render (the search itself is prefilled directly into FilterContext
    // by the caller, since that state already lives outside this component).
    useEffect(() => {
        if (referenceTab) {
            visitedRef.current.add(referenceTab);
            setActiveSection(referenceTab);
            setReferenceTab(null);
        }
    }, [referenceTab, setReferenceTab]);

    const resultButtonStyle = {
        display: 'block', width: '100%', padding: '8px 14px', border: 'none', background: 'transparent',
        textAlign: 'left', cursor: 'pointer', fontSize: '14px', color: 'var(--text-primary)'
    };

    const sections = [
        { id: 'pokedex', label: 'Pokédex' },
        { id: 'types', label: 'Type Chart' },
        { id: 'natures', label: 'Natures' },
        { id: 'moves', label: 'Moves Database' },
        { id: 'abilities', label: 'Abilities' },
        { id: 'classes', label: 'Trainer Classes' },
        { id: 'trainerFeatures', label: 'Trainer Features' },
        { id: 'rules', label: 'Game Rules' },
        { id: 'exp', label: 'EXP Chart' }
    ];

    return (
        <div>
            <h2 className="section-title">Quick Reference</h2>
            <p className="section-description">
                Browse the Pokédex, type chart, moves, abilities, natures, trainer classes/features, and game rules.
            </p>

            {/* Cross-section search — jumps straight to the matching Pokédex/Moves/Abilities
                entry instead of requiring the right sub-tab to already be open. */}
            <div ref={searchBoxRef} style={{ position: 'relative', marginBottom: '16px' }}>
                <input
                    type="text"
                    value={globalQuery}
                    onChange={(e) => { setGlobalQuery(e.target.value); setShowResults(true); }}
                    onFocus={() => globalQuery && setShowResults(true)}
                    placeholder="🔍 Search any species, move, or ability..."
                    aria-label="Search all Reference sections"
                    style={{
                        width: '100%', padding: '10px 15px', borderRadius: '8px',
                        border: '2px solid var(--border-medium)', fontSize: '14px',
                        background: 'var(--input-bg)', color: 'var(--text-primary)', boxSizing: 'border-box'
                    }}
                />
                {showResults && globalQuery.trim() && (
                    <div style={{
                        position: 'absolute', top: '100%', left: 0, right: 0, marginTop: '4px',
                        background: 'var(--surface-bg)', border: '1px solid var(--border-light)',
                        borderRadius: '8px', boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
                        zIndex: 50, maxHeight: '320px', overflowY: 'auto'
                    }}>
                        {!hasGlobalMatches ? (
                            <div style={{ padding: '14px', fontSize: '13px', color: 'var(--text-muted)' }}>
                                No species, moves, or abilities match "{globalQuery}".
                            </div>
                        ) : (
                            <>
                                {globalMatches.species.length > 0 && (
                                    <div>
                                        <div style={{ padding: '8px 14px 4px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Species</div>
                                        {globalMatches.species.map(name => (
                                            <button key={`sp-${name}`} onClick={() => jumpTo('pokedex', name)} style={resultButtonStyle}>
                                                🐾 {name}
                                            </button>
                                        ))}
                                    </div>
                                )}
                                {globalMatches.moves.length > 0 && (
                                    <div>
                                        <div style={{ padding: '8px 14px 4px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Moves</div>
                                        {globalMatches.moves.map(name => (
                                            <button key={`mv-${name}`} onClick={() => jumpTo('moves', name)} style={resultButtonStyle}>
                                                ⚔️ {name}
                                            </button>
                                        ))}
                                    </div>
                                )}
                                {globalMatches.abilities.length > 0 && (
                                    <div>
                                        <div style={{ padding: '8px 14px 4px', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Abilities</div>
                                        {globalMatches.abilities.map(name => (
                                            <button key={`ab-${name}`} onClick={() => jumpTo('abilities', name)} style={resultButtonStyle}>
                                                ✨ {name}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Tab Navigation — wraps into as many rows as needed, never scrolls or overflows.
                Flex-wrap (not CSS Grid) deliberately: a grid with equal-width columns forces every
                chip as wide as the widest, over-packing short labels into unreadable fixed columns
                on wide screens — flex lets each chip size to its own label and simply wrap. */}
            <div role="tablist" className="tabs" onKeyDown={handleTabKeyDown} style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '16px' }}>
                {sections.map(section => (
                    <button
                        key={section.id}
                        role="tab"
                        aria-selected={activeSection === section.id}
                        tabIndex={activeSection === section.id ? 0 : -1}
                        className={`tab ${activeSection === section.id ? 'active' : ''}`}
                        onClick={() => { visitedRef.current.add(section.id); setActiveSection(section.id); }}
                        title={section.label}
                        style={{
                            // Overrides the shared .tab class's `flex:1; min-width:80px` (set at
                            // ≤1024px for other tab bars that want equal-width columns) — these
                            // chips need to size to their own label instead, or they all get
                            // stretched to an identical width too narrow for the longer labels.
                            flexGrow: 0,
                            flexShrink: 0,
                            flexBasis: 'auto',
                            minWidth: 0,
                            maxWidth: '100%',
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                            // Inline styles here override the shared .tab/.tab.active CSS (which
                            // is darkened for contrast) — var(--poke-orange) alone only gives
                            // white text ~2:1, and as text on transparent/cream ~1.9:1. Using
                            // the same darkened values directly since this component sets its
                            // own background/color explicitly.
                            background: activeSection === section.id ? '#a65d00' : 'transparent',
                            color: activeSection === section.id ? 'white' : 'var(--poke-orange-text)',
                            border: activeSection === section.id ? 'none' : '1px solid var(--poke-orange)',
                            fontWeight: activeSection === section.id ? 700 : 500
                        }}
                    >
                        {section.label}
                    </button>
                ))}
            </div>

            {/* Content Sections — kept mounted after first visit to preserve filter/scroll state */}
            {visitedRef.current.has('pokedex')    && <div style={{ display: activeSection === 'pokedex'    ? undefined : 'none' }}><PokedexSection /></div>}
            {visitedRef.current.has('types')      && <div style={{ display: activeSection === 'types'      ? undefined : 'none' }}><TypeChartSection /></div>}
            {visitedRef.current.has('natures')    && <div style={{ display: activeSection === 'natures'    ? undefined : 'none' }}><NaturesSection /></div>}
            {visitedRef.current.has('moves')      && <div style={{ display: activeSection === 'moves'      ? undefined : 'none' }}><MovesSection /></div>}
            {visitedRef.current.has('abilities')  && <div style={{ display: activeSection === 'abilities'  ? undefined : 'none' }}><AbilitiesSection /></div>}
            {visitedRef.current.has('classes')    && <div style={{ display: activeSection === 'classes'    ? undefined : 'none' }}><TrainerClassesSection /></div>}
            {visitedRef.current.has('trainerFeatures') && <div style={{ display: activeSection === 'trainerFeatures' ? undefined : 'none' }}><TrainerFeaturesSection /></div>}
            {visitedRef.current.has('rules')      && <div style={{ display: activeSection === 'rules'      ? undefined : 'none' }}><GameRulesSection /></div>}
            {visitedRef.current.has('exp')        && <div style={{ display: activeSection === 'exp'        ? undefined : 'none' }}><ExpChartSection /></div>}
        </div>
    );
};

export default ReferenceTab;
