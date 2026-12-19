// ============================================================
// PokedexContext Tests
// ============================================================
// Network-backed pokedex loader is mocked so these tests are deterministic and
// don't hit the network or IndexedDB.

import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { PokedexProvider, usePokedex } from '../PokedexContext.jsx';

const MOCK_POKEDEX = [
    { species: 'Bulbasaur', id: 1, types: ['Grass', 'Poison'], levelUpMoves: [{ move: 'Tackle', level: 1 }, { move: 'Vine Whip', level: 5 }, { move: 'Razor Leaf', level: 10 }] },
    { species: 'Charmander', id: 4, types: ['Fire'], levelUpMoves: [{ move: 'Scratch', level: 1 }] },
];

vi.mock('../../data/pokedexLoader.js', () => ({
    loadPokedexFromGitHub: vi.fn((setPokedex, setPokedexLoading) => {
        setPokedex(MOCK_POKEDEX);
        setPokedexLoading(false);
        return Promise.resolve();
    }),
}));

const wrapper = ({ children }) => <PokedexProvider>{children}</PokedexProvider>;
const renderPokedex = () => renderHook(() => usePokedex(), { wrapper });

describe('PokedexContext', () => {
    it('loads the mocked pokedex and clears the loading flag', async () => {
        const { result } = renderPokedex();
        await waitFor(() => expect(result.current.pokedexLoading).toBe(false));
        expect(result.current.pokedex).toHaveLength(2);
    });

    describe('getLevelUpMovesForSpecies', () => {
        it('prefers a custom species entry over the pokedex when both exist', async () => {
            const { result } = renderPokedex();
            await waitFor(() => expect(result.current.pokedexLoading).toBe(false));

            act(() => result.current.setCustomSpecies([
                { species: 'Bulbasaur', levelUpMoves: [{ move: 'Custom Move', level: 1 }] },
            ]));

            expect(result.current.getLevelUpMovesForSpecies('Bulbasaur')).toEqual([{ move: 'Custom Move', level: 1 }]);
        });

        it('falls back to the pokedex when there is no matching custom species', async () => {
            const { result } = renderPokedex();
            await waitFor(() => expect(result.current.pokedexLoading).toBe(false));
            expect(result.current.getLevelUpMovesForSpecies('Charmander')).toEqual([{ move: 'Scratch', level: 1 }]);
        });
    });

    describe('getMovesForLevelRange', () => {
        it('returns moves learned leveling up between two levels (exclusive/inclusive)', async () => {
            const { result } = renderPokedex();
            await waitFor(() => expect(result.current.pokedexLoading).toBe(false));

            const moves = result.current.getMovesForLevelRange('Bulbasaur', 1, 10);
            expect(moves.map(m => m.move)).toEqual(['Vine Whip', 'Razor Leaf']);
        });

        it('returns the same set of moves when leveling down across that range', async () => {
            const { result } = renderPokedex();
            await waitFor(() => expect(result.current.pokedexLoading).toBe(false));

            const moves = result.current.getMovesForLevelRange('Bulbasaur', 10, 1);
            expect(moves.map(m => m.move)).toEqual(['Vine Whip', 'Razor Leaf']);
        });
    });
});
