// ============================================================
// GameDataContext Tests
// ============================================================
// GameDataContext now only exposes the static GAME_DATA config and its load flag —
// pokedex/custom-species moved to PokedexContext.test.jsx.

import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { GameDataProvider, useGameData } from '../GameDataContext.jsx';
import { GAME_DATA } from '../../data/configs.js';

vi.mock('../../data/gameDataLoader.js', () => ({
    gameDataLoadPromise: Promise.resolve(true),
}));

const wrapper = ({ children }) => <GameDataProvider>{children}</GameDataProvider>;
const renderGameData = () => renderHook(() => useGameData(), { wrapper });

describe('GameDataContext', () => {
    it('exposes the static GAME_DATA config and flips gameDataLoaded once loaded', async () => {
        const { result } = renderGameData();
        expect(result.current.GAME_DATA).toBe(GAME_DATA);
        await waitFor(() => expect(result.current.gameDataLoaded).toBe(true));
    });
});
