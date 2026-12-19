// ============================================================
// DATA CALCULATION UTILITIES
// ============================================================

import { GAME_DATA } from '../data/configs.js';
import {
    POKEMON_HP_MULTIPLIER,
    TRAINER_HP_MULTIPLIER,
    COMBAT_STAGE_POSITIVE_MULTIPLIER,
    COMBAT_STAGE_NEGATIVE_MULTIPLIER
} from '../data/constants.js';

/**
 * Calculate stat modifier (PH2 p.10: +1 per 2 pts above 10, -1 per pt below 10)
 */
export const calcModifier = (stat) => {
    if (stat === 10) return 0;
    if (stat < 10) return -(10 - stat);
    return Math.floor((stat - 10) / 2);
};

/**
 * Calculate a trainer's max HP, including the HP bonuses granted by the
 * Martial Endurance / Improved Martial Endurance / Mystic Veil features.
 * Single source of truth for this — used by the live Battle tab AND every
 * export path (print sheet, card export, clipboard text) so they can't drift.
 */
export const calculateTrainerMaxHP = (trainer) => {
    if (!trainer) return 0;
    let baseHP = ((trainer.stats?.hp || 0) * TRAINER_HP_MULTIPLIER) + ((trainer.level || 0) * TRAINER_HP_MULTIPLIER);
    const features = trainer.features || [];
    const hasFeature = (name) => features.some(f => (typeof f === 'object' ? f.name : f) === name);

    const atkMod = calcModifier(trainer.stats?.atk ?? 10);
    const defMod = calcModifier(trainer.stats?.def ?? 10);

    if (hasFeature('Improved Martial Endurance')) {
        baseHP += Math.max(0, (atkMod + defMod) * 5);
    } else if (hasFeature('Martial Endurance')) {
        baseHP += Math.max(0, (Math.floor(atkMod / 2) + Math.floor(defMod / 2)) * 5);
    }

    if (hasFeature('Mystic Veil')) {
        baseHP += Math.max(0, defMod * 3);
    }

    return baseHP;
};

/**
 * Format number with commas
 */
export const formatNumber = (num) => (num || 0).toLocaleString();

/**
 * Calculate Pokémon level from experience
 */
export const calculatePokemonLevel = (exp) => {
    let level = 1;
    for (let lvl in GAME_DATA.pokemonExpChart) {
        if (exp >= GAME_DATA.pokemonExpChart[lvl]) {
            level = parseInt(lvl);
        } else {
            break;
        }
    }
    return level;
};

/**
 * Calculate exp needed for next level
 */
export const getExpToNextLevel = (currentExp, currentLevel) => {
    const nextLevel = Math.min(currentLevel + 1, 100);
    const expNeeded = GAME_DATA.pokemonExpChart[nextLevel] || 0;
    return expNeeded - currentExp;
};

/**
 * Apply nature to Pokémon stats
 * HP modifications are +1/-1, all other stats are +2/-2
 */
export const applyNature = (baseStats, nature) => {
    const natureData = GAME_DATA.natures[nature];
    if (!natureData) return baseStats;
    
    let modifiedStats = { ...baseStats };
    if (natureData.buff) {
        // HP gets +1, other stats get +2
        const buffAmount = natureData.buff === 'hp' ? 1 : 2;
        modifiedStats[natureData.buff] = baseStats[natureData.buff] + buffAmount;
    }
    if (natureData.nerf) {
        // HP gets -1, other stats get -2
        const nerfAmount = natureData.nerf === 'hp' ? 1 : 2;
        modifiedStats[natureData.nerf] = Math.max(1, baseStats[natureData.nerf] - nerfAmount);
    }
    return modifiedStats;
};

/**
 * Calculate Combat Stage modifier for a stat
 * +25% per positive stage (rounded down), -10% per negative stage (rounded up)
 * At +6: 250% of original, at -6: 40% of original
 */
export const applyCombatStage = (baseStat, stages) => {
    if (stages === 0) return baseStat;
    
    if (stages > 0) {
        // +25% per positive stage, rounded down
        return Math.floor(baseStat * (1 + (stages * COMBAT_STAGE_POSITIVE_MULTIPLIER)));
    } else {
        // -10% per negative stage, rounded up
        // At -6, should be 40% of original (1 - 0.6 = 0.4)
        const reduction = Math.abs(stages) * COMBAT_STAGE_NEGATIVE_MULTIPLIER;
        return Math.ceil(baseStat * (1 - reduction));
    }
};

/**
 * Get combat stage percentage display
 */
export const getCombatStagePercent = (stages) => {
    if (stages === 0) return '100%';
    if (stages > 0) {
        return `${100 + (stages * 25)}%`;
    } else {
        return `${100 - (Math.abs(stages) * 10)}%`;
    }
};

/**
 * Calculate STAB bonus - OFFICIAL P:TA HANDBOOK
 * You get the bonus AT the listed level
 */
export const calculateSTAB = (level) => {
    if (level >= 100) return 20;
    if (level >= 95) return 19;
    if (level >= 90) return 18;
    if (level >= 85) return 17;
    if (level >= 80) return 16;
    if (level >= 75) return 15;
    if (level >= 70) return 14;
    if (level >= 65) return 13;
    if (level >= 60) return 12;
    if (level >= 55) return 11;
    if (level >= 50) return 10;
    if (level >= 45) return 9;
    if (level >= 40) return 8;
    if (level >= 35) return 7;
    if (level >= 30) return 6;
    if (level >= 25) return 5;
    if (level >= 20) return 4;
    if (level >= 15) return 3;
    if (level >= 10) return 2;
    if (level >= 5) return 1;
    return 0;
};

/**
 * Get actual stats including added stats and nature
 */
export const getActualStats = (pokemon) => {
    if (!pokemon) return { hp: 1, atk: 1, def: 1, satk: 1, sdef: 1, spd: 1 };
    
    const base = pokemon.baseStats || { hp: 10, atk: 10, def: 10, satk: 10, sdef: 10, spd: 10 };
    const added = pokemon.addedStats || { hp: 0, atk: 0, def: 0, satk: 0, sdef: 0, spd: 0 };
    
    const combinedStats = {
        hp:   (base.hp   || 0) + (added.hp   || 0),
        atk:  (base.atk  || 0) + (added.atk  || 0),
        def:  (base.def  || 0) + (added.def  || 0),
        satk: (base.satk || 0) + (added.satk || 0),
        sdef: (base.sdef || 0) + (added.sdef || 0),
        spd:  (base.spd  || 0) + (added.spd  || 0),
    };
    
    // Apply nature modifications
    return applyNature(combinedStats, pokemon.nature);
};

/**
 * Calculate Pokemon HP: Level + (HP stat × 3)
 */
export const calculatePokemonHP = (pokemon) => {
    if (!pokemon) return 0;
    const actualStats = getActualStats(pokemon);
    return pokemon.level + (actualStats.hp * POKEMON_HP_MULTIPLIER);
};

/**
 * Parse dice notation string (e.g., "2d6+5", "3d12+14", "1d20")
 */
export const parseDice = (diceStr) => {
    if (!diceStr) return { count: 0, sides: 0, bonus: 0 };
    const match = diceStr.match(/(\d+)d(\d+)(?:\s*([+-])\s*(\d+))?/i);
    if (!match) return { count: 0, sides: 0, bonus: 0 };
    const sign = match[3] === '-' ? -1 : 1;
    return {
        count: parseInt(match[1]) || 0,
        sides: parseInt(match[2]) || 0,
        bonus: match[4] ? sign * (parseInt(match[4]) || 0) : 0
    };
};

/**
 * Parse the Accuracy Check number out of a move's frequency string (e.g. "Battle - 4" -> 4).
 * A "- None" suffix (per PHB2, e.g. Magnet Bomb "cannot miss") means no Accuracy Check applies —
 * returns null so callers can treat the move as an automatic hit instead of defaulting to AC 2.
 */
export const parseACFromFrequency = (freq) => {
    if (!freq) return 2;
    if (/[-–]\s*None\b/i.test(freq)) return null;
    const match = freq.match(/[-–]\s*(\d+)/);
    return match ? parseInt(match[1]) : 2;
};

/**
 * Parse a move description for an extended crit range (e.g. "Critical Hit on 18-20").
 * Returns the lowest roll that counts as a crit (default 20). A few moves (Storm Throw,
 * Frost Breath) are worded as an unconditional "is a Critical Hit" with no roll range —
 * those always crit, so return 1 (every possible 1d20 roll qualifies).
 */
export const parseCritThreshold = (description = '') => {
    const rangeMatch = (description || '').match(/Critical Hit on (\d+)[-–]20/i);
    if (rangeMatch) return parseInt(rangeMatch[1]);
    if (/\bis a Critical Hit\b/i.test(description || '')) return 1;
    return 20;
};

/**
 * Some always-crit moves (Storm Throw, Frost Breath) explicitly forbid doubling their
 * Damage Dice Roll on the crit they always score. Returns false only for those.
 */
export const critDoublesDice = (description = '') =>
    !/Do not double .*Damage Dice Roll for Critical Hits/i.test(description || '');

/**
 * Resolve an attack roll's crit/hit outcome.
 * accModifier is the ATTACKER's own ACC combat stage — the defender's EVA stage must
 * never be folded in here, since it only reduces *incoming* hit rolls against the
 * defender, not the attacker's own roll (see rollPokemonMove in BattleTab.jsx).
 */
export const resolveAccuracyRoll = (accRoll, accModifier, moveAC, critThreshold = 20) => {
    const modifiedAccRoll = accRoll + accModifier;
    const isCrit = accRoll >= critThreshold;
    const isHit = moveAC === null || isCrit || modifiedAccRoll >= moveAC;
    return { modifiedAccRoll, isCrit, isHit };
};

/**
 * Parse an item's effect string for an HP heal formula.
 * Handles dice notation ("2d6+3 HP", "2d6 + 3 HP") and fractions ("1/2 Max HP").
 * Returns { type: 'dice', formula } | { type: 'fraction', num, denom } | { type: 'none' }
 */
export const parseHealFormula = (effectStr = '') => {
    const diceMatch = effectStr.match(/(\d+d\d+(?:\s*[+]\s*\d+)?)\s*HP/i);
    if (diceMatch) return { type: 'dice', formula: diceMatch[1].replace(/\s+/g, '') };
    const fracMatch = effectStr.match(/(\d+)\/(\d+)\s*Max\s*HP/i);
    if (fracMatch) return { type: 'fraction', num: parseInt(fracMatch[1]), denom: parseInt(fracMatch[2]) };
    return { type: 'none' };
};

/**
 * Parse an item's effect string for a Revive-style "set HP to N on a fainted Pokémon" effect
 * (e.g. "Revives fainted Pokémon, sets HP to 20"). Returns the flat HP amount, or null if the
 * item isn't a revive.
 */
export const parseReviveAmount = (effectStr = '') => {
    const match = effectStr.match(/Revives?.*?HP to (\d+)/i);
    return match ? parseInt(match[1], 10) : null;
};

const STATUS_CURE_MAP = {
    poison: ['poisoned', 'badlyPoisoned'],
    paralysis: ['paralyzed'],
    sleep: ['asleep'],
    burn: ['burned'], burns: ['burned'],
    freeze: ['frozen'], freezing: ['frozen'],
    confusion: ['confused'],
    infatuation: ['infatuated'],
};

/**
 * Parse an item's effect string for a status-condition cure (e.g. "Cures Poison", "Heals
 * Paralysis", "Cures all Status Afflictions"). Returns the array of statusConditions keys it
 * cures, the string 'all' for a full cure, or null if the item doesn't cure a status.
 * Only matches the word immediately after "Cures"/"Heals" so it doesn't false-positive on
 * unrelated text later in the same string (e.g. a Berry's "Confuses if dislikes X" side effect).
 */
export const parseStatusCure = (effectStr = '') => {
    const match = effectStr.match(/(?:Cures?|Heals?)\s+((?:all|any)\s+Status\s+Afflictions?|[A-Za-z]+)/i);
    if (!match) return null;
    const phrase = match[1].toLowerCase();
    if (phrase.includes('status')) return 'all';
    return STATUS_CURE_MAP[phrase] || null;
};

const STAT_LABELS = { hp: 'HP', atk: 'ATK', def: 'DEF', satk: 'SATK', sdef: 'SDEF', spd: 'SPD' };
const STATS = ['hp', 'atk', 'def', 'satk', 'sdef', 'spd'];

/**
 * Returns an array of human-readable violation strings for a Pokémon's current
 * stat allocation (addedStats vs baseStats). Empty array = no violations.
 * Base Relation rule (PH2 p.257): if base(A) > base(B), total(A) must be > total(B).
 */
export const getBaseRelationViolations = (pokemon) => {
    const base = applyNature(pokemon?.baseStats || {}, pokemon?.nature);
    const added = pokemon?.addedStats || {};
    const totals = {};
    for (const s of STATS) totals[s] = (base[s] || 0) + (added[s] || 0);
    const seen = new Set();
    for (const sA of STATS) {
        for (const sB of STATS) {
            if (sA === sB) continue;
            if ((base[sA] || 0) > (base[sB] || 0) && totals[sA] <= totals[sB]) {
                const key = `${sA}>${sB}`;
                if (!seen.has(key)) {
                    seen.add(key);
                }
            }
        }
    }
    return [...seen].map(key => {
        const [sA, sB] = key.split('>');
        return `${STAT_LABELS[sA]} (base ${base[sA] || 0}) must exceed ${STAT_LABELS[sB]} (base ${base[sB] || 0})`;
    });
};
