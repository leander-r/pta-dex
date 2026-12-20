// ============================================================
// UI Context
// ============================================================
// Core app shell state: navigation, level-up notifications, and Pokemon
// edit view. Theme/compactMode live in ThemeContext and the help topic
// lives in HelpContext (see those files) since both are consumed by
// components that don't need to re-render on navigation/Pokemon-edit
// changes.

import { createContext, useContext, useState, useCallback, useMemo } from 'react';

const UIContext = createContext(null);

export const useUI = () => {
    const context = useContext(UIContext);
    if (!context) {
        throw new Error('useUI must be used within UIProvider');
    }
    return context;
};

export const UIProvider = ({ children }) => {
    // Navigation & UI State
    const [activeTab, setActiveTab] = useState('trainer');
    // One-shot jump signal consumed by ReferenceTab (mirrors pokedexJumpTarget below) —
    // set to a section id ('moves' | 'abilities' | ...) by a "View full entry" link
    // elsewhere in the app, then cleared immediately after ReferenceTab switches to it.
    const [referenceTab, setReferenceTab] = useState(null);

    // Level Up Notification
    const [levelUpNotification, setLevelUpNotification] = useState(null);

    // Pokemon Edit State
    const [selectedPokemon, setSelectedPokemon] = useState(null);
    const [editingPokemon, setEditingPokemon] = useState(null);
    const [pokemonView, setPokemonView] = useState('party');

    // Pokédex deep-link — set to a species name to have the Reference tab's
    // Pokédex section jump to and expand that entry (see PokedexSection.jsx)
    const [pokedexJumpTarget, setPokedexJumpTarget] = useState(null);

    // Show level up notification
    const showLevelUpNotification = useCallback((notification) => {
        setLevelUpNotification(notification);
        setTimeout(() => setLevelUpNotification(null), 5000);
    }, []);

    const value = useMemo(() => ({
        // Navigation
        activeTab,
        setActiveTab,
        referenceTab,
        setReferenceTab,

        // Level Up Notification
        levelUpNotification,
        setLevelUpNotification,
        showLevelUpNotification,

        // Pokemon View State
        selectedPokemon,
        setSelectedPokemon,
        editingPokemon,
        setEditingPokemon,
        pokemonView,
        setPokemonView,

        // Pokédex deep-link
        pokedexJumpTarget,
        setPokedexJumpTarget
    }), [
        activeTab, setActiveTab, referenceTab, setReferenceTab,
        levelUpNotification, setLevelUpNotification, showLevelUpNotification,
        selectedPokemon, setSelectedPokemon, editingPokemon, setEditingPokemon, pokemonView, setPokemonView,
        pokedexJumpTarget, setPokedexJumpTarget
    ]);

    return (
        <UIContext.Provider value={value}>
            {children}
        </UIContext.Provider>
    );
};

export default UIContext;
