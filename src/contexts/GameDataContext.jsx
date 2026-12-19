// ============================================================
// Game Data Context
// ============================================================
// Provides the static GAME_DATA config (classes, features, skills, moves, etc.) and its
// load state. Pokedex/custom-species data lives in PokedexContext — split out so that the
// many components here that only ever read GAME_DATA don't re-render every time the
// pokedex finishes loading or a custom species is added/edited.

import { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { GAME_DATA } from '../data/configs.js';
import { gameDataLoadPromise } from '../data/gameDataLoader.js';
import toast from '../utils/toast.js';

const GameDataContext = createContext(null);

export const useGameData = () => {
    const context = useContext(GameDataContext);
    if (!context) {
        throw new Error('useGameData must be used within GameDataProvider');
    }
    return context;
};

export const GameDataProvider = ({ children }) => {
    const [gameDataLoaded, setGameDataLoaded] = useState(GAME_DATA._loaded || false);

    // Wait for game data to load; catch network failures so the UI never hangs.
    // loadGameDataFromGitHub() reports total failure (no network + no cache) by
    // resolving to `false`, not by rejecting — so that case must be handled in
    // .then() too, or the UI hangs on the loading screen forever with the
    // .catch() branch below never firing.
    useEffect(() => {
        gameDataLoadPromise
            .then(loaded => {
                if (!loaded) {
                    console.error('Failed to load game data: no network data and no cache available');
                    toast.warning('Game data failed to load — using fallback. Some moves, abilities, or features may be missing.');
                }
                setGameDataLoaded(true); // unblock spinner either way — the app has a safe default GAME_DATA shape
            })
            .catch(err => {
                console.error('Failed to load game data:', err);
                toast.warning('Game data failed to load — using fallback. Some moves, abilities, or features may be missing.');
                setGameDataLoaded(true); // unblock spinner so app is usable
            });
    }, []);

    const value = useMemo(() => ({ GAME_DATA, gameDataLoaded }), [gameDataLoaded]);

    return (
        <GameDataContext.Provider value={value}>
            {children}
        </GameDataContext.Provider>
    );
};

export default GameDataContext;
