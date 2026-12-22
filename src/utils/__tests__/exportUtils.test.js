import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { importSinglePokemon, sanitizeImportedInventory, sanitizeImportedCustomSpecies, sanitizeImportedTrainer, canShareFiles, shareOrDownloadBlob } from '../exportUtils.js';

const validPokemonData = {
    type: 'pta-pokemon',
    pokemon: {
        name: 'Pikachu',
        species: 'Pikachu',
        level: 25,
        experience: 4750,
        types: ['Electric'],
        nature: 'Jolly',
        ability: 'Static',
        abilities: ['Static'],
        moves: [],
        baseStats: { hp: 10, atk: 10, def: 8, satk: 8, sdef: 8, spd: 12 },
        addedStats: { hp: 0, atk: 0, def: 0, satk: 0, sdef: 0, spd: 0 },
        statPointsAvailable: 0,
        currentDamage: 0,
        gender: 'male',
        avatar: '',
    },
    exportedAt: new Date().toISOString(),
    version: '1.0',
};

describe('importSinglePokemon', () => {
    it('returns a sanitized pokemon object with a new ID for valid data', () => {
        const result = importSinglePokemon(validPokemonData);
        expect(result).not.toBeNull();
        expect(result.name).toBe('Pikachu');
        expect(result.id).toBeDefined();
    });

    it('assigns a new ID that is a number', () => {
        const result = importSinglePokemon(validPokemonData);
        expect(typeof result.id).toBe('number');
    });

    it('strips HTML tags from the name', () => {
        const data = {
            ...validPokemonData,
            pokemon: { ...validPokemonData.pokemon, name: '<b>Pikachu</b>' },
        };
        const result = importSinglePokemon(data);
        expect(result.name).toBe('Pikachu');
        expect(result.name).not.toContain('<b>');
    });

    it('clamps level above 100 to 100', () => {
        const data = {
            ...validPokemonData,
            pokemon: { ...validPokemonData.pokemon, level: 999 },
        };
        const result = importSinglePokemon(data);
        expect(result.level).toBe(100);
    });

    it('clamps base stats above MAX_STAT (50) to 50', () => {
        const data = {
            ...validPokemonData,
            pokemon: {
                ...validPokemonData.pokemon,
                baseStats: { hp: 999, atk: 999, def: 999, satk: 999, sdef: 999, spd: 999 },
            },
        };
        const result = importSinglePokemon(data);
        expect(result.baseStats.hp).toBe(50);
        expect(result.baseStats.atk).toBe(50);
    });

    it('returns null for missing required type field', () => {
        const data = { pokemon: validPokemonData.pokemon };
        const result = importSinglePokemon(data);
        expect(result).toBeNull();
    });

    it('returns null when type is wrong', () => {
        const data = { ...validPokemonData, type: 'wrong-type' };
        const result = importSinglePokemon(data);
        expect(result).toBeNull();
    });

    it('returns null when pokemon field is missing', () => {
        const data = { type: 'pta-pokemon' };
        const result = importSinglePokemon(data);
        expect(result).toBeNull();
    });
});

describe('sanitizeImportedInventory', () => {
    it('returns an empty array for non-array input', () => {
        expect(sanitizeImportedInventory(null)).toEqual([]);
        expect(sanitizeImportedInventory({})).toEqual([]);
        expect(sanitizeImportedInventory(undefined)).toEqual([]);
    });

    it('keeps valid items, sanitizing name and clamping quantity', () => {
        const result = sanitizeImportedInventory([
            { name: '<script>alert(1)</script>Potion', quantity: 3, type: 'healing' }
        ]);
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('alert(1)Potion');
        expect(result[0].quantity).toBe(3);
    });

    it('drops items with no usable name', () => {
        const result = sanitizeImportedInventory([{ quantity: 5 }, { name: '' }, null, 'not-an-object']);
        expect(result).toEqual([]);
    });

    it('clamps out-of-range or missing quantity to a sane default', () => {
        const result = sanitizeImportedInventory([{ name: 'Potion', quantity: -5 }, { name: 'Elixir' }]);
        expect(result[0].quantity).toBe(1);
        expect(result[1].quantity).toBe(1);
    });

    it('caps array length to prevent unbounded localStorage growth', () => {
        const huge = Array.from({ length: 2000 }, (_, i) => ({ name: `Item ${i}`, quantity: 1 }));
        const result = sanitizeImportedInventory(huge);
        expect(result.length).toBeLessThanOrEqual(1000);
    });
});

describe('canShareFiles', () => {
    afterEach(() => {
        delete navigator.share;
        delete navigator.canShare;
    });

    it('returns false when the Web Share API is unavailable (jsdom default / older browsers)', () => {
        expect(canShareFiles(new File(['x'], 'x.json'))).toBe(false);
    });

    it('returns false when navigator.canShare throws for this file shape', () => {
        navigator.share = vi.fn();
        navigator.canShare = vi.fn(() => { throw new Error('unsupported'); });
        expect(canShareFiles(new File(['x'], 'x.json'))).toBe(false);
    });

    it('returns true when the API is available and reports this file as shareable', () => {
        navigator.share = vi.fn();
        navigator.canShare = vi.fn(() => true);
        expect(canShareFiles(new File(['x'], 'x.json'))).toBe(true);
    });
});

describe('shareOrDownloadBlob', () => {
    beforeEach(() => {
        global.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
        global.URL.revokeObjectURL = vi.fn();
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    });

    afterEach(() => {
        delete navigator.share;
        delete navigator.canShare;
        vi.restoreAllMocks();
    });

    it('falls back to the anchor-click download when the Web Share API is unavailable', async () => {
        await shareOrDownloadBlob(new Blob(['data']), 'backup.json');
        expect(global.URL.createObjectURL).toHaveBeenCalled();
        expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
    });

    it('shares via navigator.share with a File when supported, and skips the download fallback', async () => {
        navigator.canShare = vi.fn(() => true);
        navigator.share = vi.fn().mockResolvedValue(undefined);

        await shareOrDownloadBlob(new Blob(['data']), 'backup.json', { title: 'T', text: 'desc' });

        expect(navigator.share).toHaveBeenCalledTimes(1);
        const sharedArgs = navigator.share.mock.calls[0][0];
        expect(sharedArgs.files[0]).toBeInstanceOf(File);
        expect(sharedArgs.files[0].name).toBe('backup.json');
        expect(sharedArgs.title).toBe('T');
        expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled();
    });

    it('silently does nothing (no download fallback) when the user cancels the share sheet', async () => {
        navigator.canShare = vi.fn(() => true);
        navigator.share = vi.fn().mockRejectedValue(Object.assign(new Error('cancelled'), { name: 'AbortError' }));

        await shareOrDownloadBlob(new Blob(['data']), 'backup.json');

        expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled();
    });

    it('falls back to download when navigator.share fails for a reason other than user cancellation', async () => {
        navigator.canShare = vi.fn(() => true);
        navigator.share = vi.fn().mockRejectedValue(new Error('NotAllowedError'));

        await shareOrDownloadBlob(new Blob(['data']), 'backup.json');

        expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
    });
});

describe('sanitizeImportedTrainer', () => {
    it('backfills a default stats object when the imported trainer has none at all — this used to crash TrainerStats downstream', () => {
        const result = sanitizeImportedTrainer({ id: 1, name: 'Ash', party: [], reserve: [] });
        expect(result.stats).toEqual({ hp: 10, atk: 10, def: 10, satk: 10, sdef: 10, spd: 10 });
    });

    it('still validates/clamps stats when present, same as before', () => {
        const result = sanitizeImportedTrainer({
            id: 1, name: 'Ash', party: [], reserve: [],
            stats: { hp: 999, atk: 5, def: 5, satk: 5, sdef: 5, spd: 5 },
        });
        expect(result.stats.hp).toBe(50); // MAX_STAT
        expect(result.stats.atk).toBe(5);
    });
});

describe('sanitizeImportedCustomSpecies', () => {
    it('returns an empty array for non-array input', () => {
        expect(sanitizeImportedCustomSpecies(null)).toEqual([]);
        expect(sanitizeImportedCustomSpecies('nope')).toEqual([]);
    });

    it('keeps valid entries, sanitizing species name and types', () => {
        const result = sanitizeImportedCustomSpecies([
            { species: 'Fakemon<b>', types: ['Fire', 'water', 123], id: 'custom-1' }
        ]);
        expect(result).toHaveLength(1);
        expect(result[0].species).toBe('Fakemon');
        expect(result[0].types).toEqual(['Fire', 'water', 'Normal']);
        expect(result[0].isCustom).toBe(true);
    });

    it('drops entries with no usable species name', () => {
        const result = sanitizeImportedCustomSpecies([{ types: ['Fire'] }, {}, null]);
        expect(result).toEqual([]);
    });

    it('falls back to Normal type when types is missing or empty', () => {
        const result = sanitizeImportedCustomSpecies([{ species: 'Fakemon' }]);
        expect(result[0].types).toEqual(['Normal']);
    });

    it('caps array length', () => {
        const huge = Array.from({ length: 600 }, (_, i) => ({ species: `Fakemon ${i}` }));
        const result = sanitizeImportedCustomSpecies(huge);
        expect(result.length).toBeLessThanOrEqual(500);
    });
});
