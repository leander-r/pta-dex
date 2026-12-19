// ============================================================
// Pokedex Context
// ============================================================
// Pokedex data, load state, and custom species management — split out of
// GameDataContext (which now only holds the static GAME_DATA config) so that
// GAME_DATA-only consumers don't re-render on pokedex load or custom-species edits.

import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { loadPokedexFromGitHub } from '../data/pokedexLoader.js';
import { getEffectiveLevelUpMoves } from '../utils/speciesFields.js';

const PokedexContext = createContext(null);

export const usePokedex = () => {
    const context = useContext(PokedexContext);
    if (!context) {
        throw new Error('usePokedex must be used within PokedexProvider');
    }
    return context;
};

export const PokedexProvider = ({ children }) => {
    const [pokedex, setPokedex] = useState([]);
    // Custom species owned here; DataProvider populates this after loading saved data
    const [customSpecies, setCustomSpecies] = useState([]);
    const [pokedexLoading, setPokedexLoading] = useState(true);
    const [pokedexError, setPokedexError] = useState(null);

    // Fetch Pokedex (uses shared loader with timeout and caching)
    useEffect(() => {
        loadPokedexFromGitHub(setPokedex, setPokedexLoading, setPokedexError);
    }, []);

    // Get level-up moves for a Pokemon (supports regional forms)
    const getLevelUpMovesForPokemon = useCallback((pokemon) => {
        if (Array.isArray(pokemon?.availableLevelUpMoves) && pokemon.availableLevelUpMoves.length > 0) {
            return pokemon.availableLevelUpMoves;
        }

        const species = pokemon?.species;
        if (!species || !pokedex || pokedex.length === 0) return [];

        let speciesData = customSpecies?.find(p =>
            p.species?.toLowerCase() === species.toLowerCase()
        );
        if (!speciesData) {
            speciesData = pokedex.find(p =>
                p.species?.toLowerCase() === species.toLowerCase()
            );
        }

        if (pokemon?.regionalForm && speciesData?.regionalForms) {
            const regionalFormData = speciesData.regionalForms.find(
                rf => rf.name === pokemon.regionalForm
            );
            if (regionalFormData?.levelUpMoves) {
                return regionalFormData.levelUpMoves;
            }
        }

        return getEffectiveLevelUpMoves(speciesData, [...pokedex, ...(customSpecies || [])]);
    }, [pokedex, customSpecies]);

    // Legacy function for backwards compatibility
    const getLevelUpMovesForSpecies = useCallback((species) => {
        if (!species || !pokedex || pokedex.length === 0) return [];
        let speciesData = customSpecies?.find(p =>
            p.species?.toLowerCase() === species.toLowerCase()
        );
        if (!speciesData) {
            speciesData = pokedex.find(p =>
                p.species?.toLowerCase() === species.toLowerCase()
            );
        }
        return getEffectiveLevelUpMoves(speciesData, [...pokedex, ...(customSpecies || [])]);
    }, [pokedex, customSpecies]);

    // Get moves for level range
    const getMovesForLevelRange = useCallback((pokemon, fromLevel, toLevel) => {
        const levelUpMoves = typeof pokemon === 'object'
            ? getLevelUpMovesForPokemon(pokemon)
            : getLevelUpMovesForSpecies(pokemon);

        if (fromLevel < toLevel) {
            return levelUpMoves.filter(m => m.level > fromLevel && m.level <= toLevel);
        } else {
            return levelUpMoves.filter(m => m.level > toLevel && m.level <= fromLevel);
        }
    }, [getLevelUpMovesForPokemon, getLevelUpMovesForSpecies]);

    const value = useMemo(() => ({
        pokedex,
        pokedexLoading,
        pokedexError,
        customSpecies,
        setCustomSpecies,
        getLevelUpMovesForPokemon,
        getLevelUpMovesForSpecies,
        getMovesForLevelRange
    }), [
        pokedex, pokedexLoading, pokedexError, customSpecies, setCustomSpecies,
        getLevelUpMovesForPokemon, getLevelUpMovesForSpecies, getMovesForLevelRange
    ]);

    return (
        <PokedexContext.Provider value={value}>
            {children}
        </PokedexContext.Provider>
    );
};

export default PokedexContext;
