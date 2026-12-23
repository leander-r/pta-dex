import { describe, it, expect } from 'vitest';
import { getCombinedTypeEffectiveness } from '../typeChart.js';

// Regression coverage for a bug where `multipliers[t] || 1` treated an
// already-immune (0) multiplier as unset — `0 || 1` is `1` in JS — so a
// second type's weak/resist pass silently erased an immunity set by the
// first type. This made results depend on which type was listed first,
// which is exactly what real Pokédex data does differently per species.
describe('getCombinedTypeEffectiveness — immunity order-independence', () => {
    it('Mimikyu (Ghost/Fairy) is immune to Fighting regardless of type order', () => {
        expect(getCombinedTypeEffectiveness(['Ghost', 'Fairy']).immune).toContain('Fighting');
        expect(getCombinedTypeEffectiveness(['Fairy', 'Ghost']).immune).toContain('Fighting');
    });

    it('Gengar (Ghost/Poison) is immune to Fighting', () => {
        expect(getCombinedTypeEffectiveness(['Ghost', 'Poison']).immune).toContain('Fighting');
    });

    it('Spiritomb (Ghost/Dark) is immune to Fighting, not weak to it', () => {
        const eff = getCombinedTypeEffectiveness(['Ghost', 'Dark']);
        expect(eff.immune).toContain('Fighting');
        expect(eff.weak).not.toContain('Fighting');
    });

    it('Klefki (Steel/Fairy) is immune to Poison, not weak to it', () => {
        const eff = getCombinedTypeEffectiveness(['Steel', 'Fairy']);
        expect(eff.immune).toContain('Poison');
        expect(eff.weak).not.toContain('Poison');
    });

    it('Flygon (Ground/Dragon) is immune to Electric regardless of type order', () => {
        expect(getCombinedTypeEffectiveness(['Ground', 'Dragon']).immune).toContain('Electric');
        expect(getCombinedTypeEffectiveness(['Dragon', 'Ground']).immune).toContain('Electric');
    });

    it('a type resisted (not immune) by both halves stays a super-resist, not immune', () => {
        // Sanity check the fix didn't make everything immune — Venomoth (Bug/Poison) resists
        // Fighting from both halves (0.5 * 0.5), which should land as a super-resist, not 0.
        const eff = getCombinedTypeEffectiveness(['Bug', 'Poison']);
        expect(eff.superResist).toContain('Fighting');
        expect(eff.immune).not.toContain('Fighting');
    });
});
