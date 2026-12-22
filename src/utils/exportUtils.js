// ============================================================
// EXPORT UTILITIES
// ============================================================

import toast from './toast.js';
import { calculatePokemonHP, calculateTrainerMaxHP } from './dataUtils.js';
import { RIBBON_KEYS } from '../data/ribbons.js';


/**
 * Copy text to clipboard
 */
export const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => {
        toast.success('Copied to clipboard!');
    }).catch(() => {
        // Fallback for browsers/contexts without the async Clipboard API
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        let copied = false;
        try {
            copied = document.execCommand('copy');
        } catch {}
        document.body.removeChild(textArea);
        if (copied) {
            toast.success('Copied to clipboard!');
        } else {
            toast.error('Could not copy to clipboard');
        }
    });
};

/**
 * Feature-detect whether the Web Share API can share a file of this shape.
 * navigator.canShare is spec-permitted to throw for unsupported file types,
 * so this is wrapped defensively rather than assumed safe to call directly.
 */
export const canShareFiles = (file) => {
    try {
        return typeof navigator.share === 'function'
            && typeof navigator.canShare === 'function'
            && navigator.canShare({ files: [file] });
    } catch {
        return false;
    }
};

/**
 * Share a Blob via the native Share Sheet when supported (lets the user hand
 * an export straight to their own Drive/iCloud/email/etc. without needing
 * both devices present at once); otherwise falls back to the classic
 * <a download> click. Never throws — any share failure other than a
 * deliberate user cancel falls back to the download, so callers can treat
 * this as "always succeeds" exactly like the old download-only behavior.
 */
export const shareOrDownloadBlob = async (blob, filename, { title, text } = {}) => {
    const file = new File([blob], filename, { type: blob.type });

    if (canShareFiles(file)) {
        try {
            await navigator.share({ files: [file], title, text });
            return;
        } catch (err) {
            if (err?.name === 'AbortError') return; // user cancelled the share sheet
            // any other failure falls through to the download path below
        }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
};

/**
 * Download card as image using html2canvas
 * Throws an error with card text attached if export fails, so callers can handle the fallback UX.
 */
export const downloadCardAsImage = async (cardId, filename) => {
    const card = document.getElementById(cardId);
    if (!card) {
        toast.error('Card element not found. Please try again.');
        return;
    }

    try {
        // Dynamic import of the installed package — keeps html2canvas out of the main
        // bundle (only loaded when a card export is actually triggered) without fetching
        // an unpinned copy from a CDN with no integrity check.
        const { default: html2canvas } = await import('html2canvas');
        await captureCard(card, filename, html2canvas);
    } catch (err) {
        console.error('Error loading html2canvas:', err);
        const exportErr = new Error('Image export failed.');
        exportErr.cardText = card.innerText;
        throw exportErr;
    }
};

/**
 * Fetch a cross-origin image as a data URL using the Fetch API.
 * fetch() with cache:'no-store' bypasses any cached non-CORS response.
 * Resolves to null if the request fails (e.g. server blocks CORS).
 */
const imgToDataURL = async (src) => {
    try {
        const resp = await fetch(src, { mode: 'cors', cache: 'no-store' });
        if (!resp.ok) return null;
        const blob = await resp.blob();
        return await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload  = (e) => resolve(e.target.result);
            reader.onerror = ()  => resolve(null);
            reader.readAsDataURL(blob);
        });
    } catch {
        return null; // CORS blocked or network error
    }
};

/**
 * Helper function to capture card as image
 */
const captureCard = async (card, filename, html2canvas) => {
    // Pre-convert any external <img> srcs to data URLs before html2canvas runs.
    // html2canvas cannot read cross-origin images (e.g. Pokémon Showdown sprites)
    // due to browser CORS restrictions, so we do the fetch ourselves first.
    const externalImgs = Array.from(card.querySelectorAll('img[src]'))
        .filter(img => img.src && !img.src.startsWith('data:'));

    const swapped = [];
    await Promise.all(externalImgs.map(async (img) => {
        let dataUrl = await imgToDataURL(img.src);
        if (!dataUrl) {
            // Pokémon Showdown CDN has no CORS headers.
            // Extract the species slug (and whether it's the shiny directory) from the
            // Showdown URL and look up the matching sprite via the PokeAPI REST endpoint
            // (by name, so IDs never mismatch).
            const match = img.src.match(/play\.pokemonshowdown\.com\/sprites\/(gen5-shiny|gen5)\/([^.]+)\.png/);
            if (match) {
                const [, dir, slug] = match;
                try {
                    const apiResp = await fetch(`https://pokeapi.co/api/v2/pokemon/${slug}`, { cache: 'no-store' });
                    if (apiResp.ok) {
                        const apiData = await apiResp.json();
                        const spriteSrc = dir === 'gen5-shiny' ? apiData.sprites?.front_shiny : apiData.sprites?.front_default;
                        if (spriteSrc) dataUrl = await imgToDataURL(spriteSrc);
                    }
                } catch { /* ignore — custom/homebrew species won't be in PokeAPI */ }
            }
        }
        if (dataUrl) {
            swapped.push({ img, original: img.src });
            img.src = dataUrl;
        }
    }));

    // Yield two animation frames so the browser repaints with the swapped data-URL srcs
    // before html2canvas clones the DOM for capture.
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

    try {
        const canvas = await html2canvas(card, {
            backgroundColor: null,
            scale: 2,
            useCORS: false,   // not needed — all imgs are now data URLs
            allowTaint: false,
            logging: false,
            onclone: (clonedDoc) => {
                const clonedCard = clonedDoc.getElementById(card.id);
                if (clonedCard) {
                    clonedCard.style.fontFamily = 'Segoe UI, Arial, sans-serif';
                }
            }
        });

        const link = document.createElement('a');
        link.download = `${filename}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    } catch (err) {
        console.error('Error capturing card:', err);
        toast.error('Error creating image. Try right-clicking the card and using "Save image as..." or take a screenshot.');
    } finally {
        // Restore original srcs so the modal preview still shows sprites
        for (const { img, original } of swapped) {
            img.src = original;
        }
    }
};

/**
 * Export all data as JSON file
 */
export const exportAllData = (trainers, activeTrainerId, inventory) => {
    const exportData = {
        trainers,
        activeTrainerId,
        inventory,
        exportedAt: new Date().toISOString(),
        version: '2.1',
        _m: { c: 'leander_rsr', h: '6c65616e6465725f727372' },
        // Include summary for user reference
        _summary: {
            trainerCount: trainers.length,
            trainerNames: trainers.map(t => t.name || 'Unnamed').join(', '),
            totalMoney: trainers.reduce((sum, t) => sum + (t.money || 0), 0),
            inventoryItemCount: inventory.length,
            totalPokemon: trainers.reduce((sum, t) => sum + (t.party?.length || 0) + (t.reserve?.length || 0), 0)
        }
    };
    const dataStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pta-all-trainers-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
};

/**
 * Export single trainer
 */
export const exportSingleTrainer = (trainerToExport, inventory) => {
    const exportData = {
        trainer: {
            ...trainerToExport,
            // Ensure money is explicitly included
            money: trainerToExport.money || 0,
            // Ensure party and reserve are included
            party: trainerToExport.party || [],
            reserve: trainerToExport.reserve || []
        },
        pokemon: [...(trainerToExport.party || []), ...(trainerToExport.reserve || [])], // Legacy compatibility
        inventory: inventory, // Include shared inventory
        exportedAt: new Date().toISOString(),
        version: '1.1',
        _m: { c: 'leander_rsr', h: '6c65616e6465725f727372' },
        // Include summary for user reference
        _summary: {
            trainerName: trainerToExport.name || 'Unnamed',
            trainerLevel: trainerToExport.level || 0,
            money: trainerToExport.money || 0,
            partyCount: (trainerToExport.party || []).length,
            reserveCount: (trainerToExport.reserve || []).length,
            inventoryItemCount: inventory.length
        }
    };
    const dataStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${trainerToExport.name || 'trainer'}-pta-data.json`;
    a.click();
    URL.revokeObjectURL(url);
};

/**
 * Export single Pokemon as JSON for trading/sharing
 */
export const exportSinglePokemon = (pokemon) => {
    // Create a clean export without the id (will be regenerated on import)
    const { id: _id, ...pokemonData } = pokemon;

    const exportData = {
        type: 'pta-pokemon',
        pokemon: {
            ...pokemonData,
            // Ensure all important fields are included
            name: pokemon.name || pokemon.species || 'Unknown',
            species: pokemon.species || 'Unknown',
            level: pokemon.level || 1,
            types: pokemon.types || ['Normal'],
            nature: pokemon.nature || 'Hardy',
            abilities: pokemon.abilities || [],
            moves: pokemon.moves || [],
            baseStats: pokemon.baseStats || { hp: 10, atk: 10, def: 10, satk: 10, sdef: 10, spd: 10 },
            addedStats: pokemon.addedStats || { hp: 0, atk: 0, def: 0, satk: 0, sdef: 0, spd: 0 },
            statPointsAvailable: pokemon.statPointsAvailable || 0,
            currentDamage: pokemon.currentDamage || 0,
            gender: pokemon.gender || '',
            avatar: pokemon.avatar || '',
            shiny: !!pokemon.shiny,
            homebrew: !!pokemon.homebrew
        },
        exportedAt: new Date().toISOString(),
        version: '1.0',
        _m: { c: 'leander_rsr', h: '6c65616e6465725f727372' }
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const pokeName = (pokemon.name || pokemon.species || 'pokemon').replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
    a.download = `pokemon-${pokeName}-lv${pokemon.level || 1}.json`;
    a.click();
    URL.revokeObjectURL(url);
};

// ============================================================
// SECURITY UTILITIES FOR IMPORT
// ============================================================

/**
 * Maximum allowed sizes for import security
 */
const IMPORT_LIMITS = {
    MAX_FILE_SIZE: 100 * 1024, // 100KB max file size
    MAX_STRING_LENGTH: 200, // Max length for name, species, etc.
    MAX_NOTES_LENGTH: 2000, // Max length for notes field
    MAX_AVATAR_LENGTH: 50 * 1024, // 50KB max for avatar data URL
    MAX_MOVES: 8, // Max moves a Pokemon can have
    MAX_ABILITIES: 5, // Max abilities
    MAX_SKILLS: 20, // Max Pokemon skills
    MAX_LEVEL: 100, // Max Pokemon level
    MAX_STAT: 50, // Max base stat value
    MAX_ADDED_STAT: 100, // Max added stat points per stat
};

/**
 * Valid genders (strict - no homebrew needed for genders)
 */
const VALID_GENDERS = ['', 'male', 'female', 'genderless'];

/**
 * Sanitize a string by removing HTML tags and limiting length
 */
const sanitizeString = (str, maxLength = IMPORT_LIMITS.MAX_STRING_LENGTH) => {
    if (typeof str !== 'string') return '';
    // Remove HTML tags
    let clean = str.replace(/<[^>]*>/g, '');
    // Remove potential script injection patterns
    clean = clean.replace(/javascript:/gi, '');
    clean = clean.replace(/on\w+=/gi, '');
    // Trim and limit length
    return clean.trim().substring(0, maxLength);
};

/**
 * Sanitize a type string - allows homebrew types but sanitizes them
 */
const sanitizeType = (type) => {
    if (typeof type !== 'string') return 'Normal';
    const sanitized = sanitizeString(type, 30);
    return sanitized || 'Normal';
};

/**
 * Sanitize a nature string - allows homebrew natures but sanitizes them
 */
const sanitizeNature = (nature) => {
    if (typeof nature !== 'string') return 'Hardy';
    const sanitized = sanitizeString(nature, 30);
    return sanitized || 'Hardy';
};

/**
 * Validate and clamp a number within a range
 */
const clampNumber = (value, min, max, defaultValue = min) => {
    if (typeof value !== 'number' || isNaN(value)) return defaultValue;
    return Math.max(min, Math.min(max, Math.floor(value)));
};

/**
 * Validate a stats object
 */
const validateStats = (stats, maxValue) => {
    const defaultStats = { hp: 10, atk: 10, def: 10, satk: 10, sdef: 10, spd: 10 };
    if (!stats || typeof stats !== 'object') return defaultStats;

    return {
        hp: clampNumber(stats.hp, 1, maxValue, 10),
        atk: clampNumber(stats.atk, 1, maxValue, 10),
        def: clampNumber(stats.def, 1, maxValue, 10),
        satk: clampNumber(stats.satk, 1, maxValue, 10),
        sdef: clampNumber(stats.sdef, 1, maxValue, 10),
        spd: clampNumber(stats.spd, 1, maxValue, 10)
    };
};

/**
 * Validate and sanitize a move object
 * Allows homebrew moves with custom types/categories while sanitizing all text
 */
const validateMove = (move) => {
    if (!move || typeof move !== 'object') return null;

    // For category, prefer standard values but allow homebrew
    let category = sanitizeString(move.category || '', 30);
    if (!category || !['Physical', 'Special', 'Status'].includes(category)) {
        // If it's a non-standard category, keep it (homebrew) but sanitize
        category = category || 'Physical';
    }

    // For source, prefer standard values but allow homebrew
    let source = sanitizeString(move.source || '', 20);
    if (!['natural', 'taught', 'tm', 'egg'].includes(source)) {
        source = source || 'taught';
    }

    return {
        name: sanitizeString(move.name || 'Unknown Move', 50),
        type: sanitizeType(move.type), // Allows homebrew types
        category,
        damage: sanitizeString(move.damage || '', 30),
        frequency: sanitizeString(move.frequency || '', 30),
        range: sanitizeString(move.range || '', 50),
        effect: sanitizeString(move.effect || '', 500),
        description: sanitizeString(move.description || '', 1000), // Allow move descriptions
        source
    };
};

/**
 * Validate and sanitize a Pokemon skill object
 */
const validatePokemonSkill = (skill) => {
    if (!skill || typeof skill !== 'object') return null;

    return {
        name: sanitizeString(skill.name || 'Unknown', 50),
        value: clampNumber(skill.value, 1, 10, 2)
    };
};

/**
 * Validate avatar - only allow valid image data URLs or empty
 */
const validateAvatar = (avatar) => {
    if (!avatar || typeof avatar !== 'string') return '';

    // Check length limit
    if (avatar.length > IMPORT_LIMITS.MAX_AVATAR_LENGTH) return '';

    // Only allow data URLs that are images
    if (avatar.startsWith('data:image/')) {
        // Validate it's a proper data URL format
        const validImageTypes = ['data:image/png;', 'data:image/jpeg;', 'data:image/gif;', 'data:image/webp;'];
        if (validImageTypes.some(type => avatar.startsWith(type))) {
            return avatar;
        }
    }

    // Also allow HTTPS URLs to images (external sprites)
    if (avatar.startsWith('https://') && avatar.length < 500) {
        return sanitizeString(avatar, 500);
    }

    return '';
};

/**
 * Import single Pokemon from JSON data with full validation
 * Returns the Pokemon object if valid, null otherwise
 */
export const importSinglePokemon = (jsonData) => {
    try {
        // Check raw data size before parsing
        if (typeof jsonData === 'string') {
            if (jsonData.length > IMPORT_LIMITS.MAX_FILE_SIZE) {
                throw new Error('File too large. Maximum size is 100KB.');
            }
        }

        let data;
        if (typeof jsonData === 'string') {
            data = JSON.parse(jsonData);
        } else {
            data = jsonData;
        }

        // Validate that this is a Pokemon export
        if (!data || typeof data !== 'object') {
            throw new Error('Invalid data format');
        }

        if (data.type !== 'pta-pokemon') {
            throw new Error('Invalid Pokemon file format. Expected type "pta-pokemon".');
        }

        if (!data.pokemon || typeof data.pokemon !== 'object') {
            throw new Error('Missing or invalid Pokemon data');
        }

        const pokemon = data.pokemon;

        // Validate and sanitize types array (allows homebrew types)
        let types = ['Normal'];
        if (Array.isArray(pokemon.types)) {
            types = pokemon.types
                .map(t => sanitizeType(t))
                .filter(t => t && t.length > 0)
                .slice(0, 3); // Allow up to 3 types for homebrew
            if (types.length === 0) types = ['Normal'];
        }

        // Validate and sanitize abilities array
        let abilities = [];
        if (Array.isArray(pokemon.abilities)) {
            abilities = pokemon.abilities
                .filter(a => typeof a === 'string')
                .map(a => sanitizeString(a, 50))
                .filter(a => a.length > 0)
                .slice(0, IMPORT_LIMITS.MAX_ABILITIES);
        }

        // Validate and sanitize moves array
        let moves = [];
        if (Array.isArray(pokemon.moves)) {
            moves = pokemon.moves
                .map(validateMove)
                .filter(m => m !== null)
                .slice(0, IMPORT_LIMITS.MAX_MOVES);
        }

        // Validate and sanitize Pokemon skills
        let pokemonSkills = [];
        if (Array.isArray(pokemon.pokemonSkills)) {
            pokemonSkills = pokemon.pokemonSkills
                .map(validatePokemonSkill)
                .filter(s => s !== null)
                .slice(0, IMPORT_LIMITS.MAX_SKILLS);
        }

        // Validate gender
        const gender = VALID_GENDERS.includes(pokemon.gender) ? pokemon.gender : '';

        // Validate nature (allows homebrew natures)
        const nature = sanitizeNature(pokemon.nature);

        // Create a new Pokemon with sanitized data and a fresh ID
        const importedPokemon = {
            id: Date.now() + Math.random(),
            name: sanitizeString(pokemon.name || pokemon.species || 'Unknown'),
            species: sanitizeString(pokemon.species || 'Unknown'),
            level: clampNumber(pokemon.level, 1, IMPORT_LIMITS.MAX_LEVEL, 1),
            experience: clampNumber(pokemon.experience, 0, 1000000, 0),
            types,
            nature,
            abilities,
            ability: sanitizeString(pokemon.ability || '', 50),
            ability2: sanitizeString(pokemon.ability2 || '', 50),
            ability3: sanitizeString(pokemon.ability3 || '', 50),
            moves,
            baseStats: validateStats(pokemon.baseStats, IMPORT_LIMITS.MAX_STAT),
            addedStats: validateStats(pokemon.addedStats, IMPORT_LIMITS.MAX_ADDED_STAT),
            statPointsAvailable: clampNumber(pokemon.statPointsAvailable, 0, 500, 0),
            currentDamage: clampNumber(pokemon.currentDamage, 0, 9999, 0),
            gender,
            avatar: validateAvatar(pokemon.avatar),
            shiny: !!pokemon.shiny,
            homebrew: !!pokemon.homebrew,
            pokemonSkills,
            regionalForm: pokemon.regionalForm ? sanitizeString(String(pokemon.regionalForm), 30) : null,
            heldItem: sanitizeString(pokemon.heldItem || '', 50),
            notes: sanitizeString(pokemon.notes || '', IMPORT_LIMITS.MAX_NOTES_LENGTH),
            // These will be regenerated based on species data
            availableAbilities: [],
            availableLevelUpMoves: [],
            statAllocationHistory: []
        };

        return importedPokemon;
    } catch (error) {
        console.error('Error importing Pokemon:', error);
        // Raw JSON.parse SyntaxErrors ("Unexpected token < in JSON at position 0")
        // aren't actionable for a non-technical user — give them something they
        // can act on instead. Deliberately-thrown errors already have clear text.
        const message = error instanceof SyntaxError
            ? "This file doesn't look like valid JSON. Make sure you selected a Pokémon export (.json) file."
            : error.message;
        toast.error(`Import failed: ${message}`);
        return null;
    }
};

/**
 * Lightly sanitize a trainer object coming from a full-backup import (data.trainers /
 * data.trainer in DataContext's importData). That path intentionally skips
 * importSinglePokemon's strict per-field schema validation so a backup round-trips
 * losslessly, but name/notes/avatar on both the trainer and its Pokémon still flow into
 * unescaped render sinks (TrainerProfile's <img src>, CardExportModal's CSS url(...)) or can
 * bloat localStorage — so those three fields get the same treatment regardless of import path.
 */
const sanitizeImportedPokemonFields = (poke) => {
    if (!poke || typeof poke !== 'object') return poke;
    return {
        ...poke,
        name: poke.name ? sanitizeString(poke.name, IMPORT_LIMITS.MAX_STRING_LENGTH) : poke.name,
        notes: poke.notes ? sanitizeString(poke.notes, IMPORT_LIMITS.MAX_NOTES_LENGTH) : poke.notes,
        avatar: validateAvatar(poke.avatar),
        level: poke.level != null ? clampNumber(poke.level, 1, IMPORT_LIMITS.MAX_LEVEL, 1) : poke.level,
        baseStats: poke.baseStats != null ? validateStats(poke.baseStats, IMPORT_LIMITS.MAX_STAT) : poke.baseStats
    };
};

const sanitizeImportedQuest = (quest) => {
    if (!quest || typeof quest !== 'object') return quest;
    return {
        ...quest,
        title: quest.title ? sanitizeString(quest.title, IMPORT_LIMITS.MAX_STRING_LENGTH) : quest.title,
        notes: quest.notes ? sanitizeString(quest.notes, IMPORT_LIMITS.MAX_NOTES_LENGTH) : quest.notes,
    };
};

export const sanitizeImportedTrainer = (trainerData) => {
    if (!trainerData || typeof trainerData !== 'object') return trainerData;
    return {
        ...trainerData,
        name: trainerData.name ? sanitizeString(trainerData.name, IMPORT_LIMITS.MAX_STRING_LENGTH) : trainerData.name,
        notes: trainerData.notes ? sanitizeString(trainerData.notes, IMPORT_LIMITS.MAX_NOTES_LENGTH) : trainerData.notes,
        sessionNotes: trainerData.sessionNotes ? sanitizeString(trainerData.sessionNotes, IMPORT_LIMITS.MAX_NOTES_LENGTH) : trainerData.sessionNotes,
        quests: Array.isArray(trainerData.quests) ? trainerData.quests.map(sanitizeImportedQuest) : trainerData.quests,
        avatar: validateAvatar(trainerData.avatar),
        level: trainerData.level != null ? clampNumber(trainerData.level, 1, 100, 1) : trainerData.level,
        money: trainerData.money != null ? clampNumber(trainerData.money, 0, 999999999, 0) : trainerData.money,
        // Unlike level/money/party/reserve above, stats isn't optional downstream —
        // TrainerContext's HP calc and TrainerStats both assume trainer.stats.hp etc.
        // exist unconditionally, so a trainer missing stats entirely (hand-edited or
        // malformed import) must still get a safe default, not pass through as undefined.
        stats: validateStats(trainerData.stats, IMPORT_LIMITS.MAX_STAT),
        party: Array.isArray(trainerData.party) ? trainerData.party.map(sanitizeImportedPokemonFields) : trainerData.party,
        reserve: Array.isArray(trainerData.reserve) ? trainerData.reserve.map(sanitizeImportedPokemonFields) : trainerData.reserve
    };
};

// Full-backup import caps — same spirit as sanitizeImportedTrainer (light-touch, lossless for
// legitimate backups) but these two collections bypassed sanitization entirely before, so a
// hand-edited/corrupted backup could inject an unbounded array (localStorage-quota DoS) or an
// item/species missing its `name`/`species` string, which crashes call sites that assume one
// (e.g. InventoryTab's `item.name.toLowerCase()`).
const MAX_IMPORTED_INVENTORY_ITEMS = 1000;
const MAX_IMPORTED_CUSTOM_SPECIES = 500;

const sanitizeImportedInventoryItem = (item) => {
    if (!item || typeof item !== 'object') return null;
    const name = sanitizeString(item.name, IMPORT_LIMITS.MAX_STRING_LENGTH);
    if (!name) return null;
    return {
        ...item,
        name,
        quantity: clampNumber(item.quantity, 1, 9999, 1),
        type: item.type ? sanitizeString(item.type, 30) : item.type,
        effect: item.effect ? sanitizeString(item.effect, 500) : item.effect
    };
};

export const sanitizeImportedInventory = (inventory) => {
    if (!Array.isArray(inventory)) return [];
    return inventory
        .map(sanitizeImportedInventoryItem)
        .filter(Boolean)
        .slice(0, MAX_IMPORTED_INVENTORY_ITEMS);
};

const sanitizeImportedCustomSpeciesEntry = (sp) => {
    if (!sp || typeof sp !== 'object') return null;
    const species = sanitizeString(sp.species, IMPORT_LIMITS.MAX_STRING_LENGTH);
    if (!species) return null;
    let types = ['Normal'];
    if (Array.isArray(sp.types)) {
        types = sp.types.map(sanitizeType).filter(Boolean).slice(0, 3);
        if (types.length === 0) types = ['Normal'];
    }
    return {
        ...sp,
        id: typeof sp.id === 'string' && sp.id ? sanitizeString(sp.id, 100) : `custom-${Date.now()}-${Math.random()}`,
        species,
        types,
        baseStats: validateStats(sp.baseStats, IMPORT_LIMITS.MAX_STAT),
        isCustom: true
    };
};

export const sanitizeImportedCustomSpecies = (customSpecies) => {
    if (!Array.isArray(customSpecies)) return [];
    return customSpecies
        .map(sanitizeImportedCustomSpeciesEntry)
        .filter(Boolean)
        .slice(0, MAX_IMPORTED_CUSTOM_SPECIES);
};

/**
 * Generate a printable character sheet as a standalone HTML string.
 * Open in a new tab — the page auto-triggers window.print().
 */
// Escapes free-text fields before they're interpolated into the print sheet's HTML string
// (built via document.write, not React) — unescaped "<"/">" in a name or note would be parsed
// as a stray tag and silently swallow the rest of the sheet.
const escapeHtml = (str) => String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Numeric fields (level/stats/money) are interpolated unquoted — sanitizeImportedTrainer only
// cleans free-text fields, so a hand-edited backup could still smuggle a non-numeric value here.
// Coercing to a finite number (not just escapeHtml) is what actually closes that hole.
const safeNum = (value, fallback = 0) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
};

export const generatePrintSheetHTML = (trainer, party) => {
    const genderSymbol = trainer.gender === 'male' ? '♂' : trainer.gender === 'female' ? '♀' : '';
    const classesDisplay = trainer.classes?.length > 0 ? escapeHtml(trainer.classes.join(' / ')) : 'Trainer';
    const maxHP = calculateTrainerMaxHP(trainer);
    const trainerName = escapeHtml(trainer.name || 'Unnamed');

    const statTable = (stats) => `
        <table class="stat-table">
            <thead><tr><th>HP</th><th>ATK</th><th>DEF</th><th>SATK</th><th>SDEF</th><th>SPD</th></tr></thead>
            <tbody><tr>
                <td>${safeNum(stats?.hp)}</td><td>${safeNum(stats?.atk)}</td><td>${safeNum(stats?.def)}</td>
                <td>${safeNum(stats?.satk)}</td><td>${safeNum(stats?.sdef)}</td><td>${safeNum(stats?.spd)}</td>
            </tr></tbody>
        </table>`;

    const skillsList = (() => {
        if (!trainer.skills) return '';
        if (Array.isArray(trainer.skills)) return escapeHtml(trainer.skills.join(', ')) || '—';
        return escapeHtml(Object.entries(trainer.skills)
            .filter(([, rank]) => rank > 0)
            .map(([name, rank]) => rank === 2 ? `${name} (★★)` : name)
            .join(', ')) || '—';
    })();

    const featuresList = escapeHtml((trainer.features || [])
        .map(f => (typeof f === 'object' ? f.name || 'Unknown' : f))
        .filter(Boolean).join(', ')) || '—';

    const badgeCount = trainer.badges?.length || 0;

    const ribbonsSummary = (entity) => {
        const parts = RIBBON_KEYS.filter(k => (entity?.ribbons?.[k] || 0) > 0)
            .map(k => `${k[0].toUpperCase()}${k.slice(1)} x${entity.ribbons[k]}`);
        (entity?.customRibbons || []).filter(r => (r.count || 0) > 0)
            .forEach(r => parts.push(`${r.name} x${r.count}`));
        return escapeHtml(parts.join(', ')) || '—';
    };
    const trainerRibbons = ribbonsSummary(trainer);

    const notesSummary = (() => {
        const parts = [];
        if (trainer.notes?.trim()) parts.push(`<h2>Campaign Notes</h2><p style="white-space:pre-wrap;font-size:12px;">${escapeHtml(trainer.notes.trim())}</p>`);
        if (trainer.sessionNotes?.trim()) parts.push(`<h2>Session Notes</h2><p style="white-space:pre-wrap;font-size:12px;">${escapeHtml(trainer.sessionNotes.trim())}</p>`);
        const activeQuests = (trainer.quests || []).filter(q => q.status !== 'abandoned');
        if (activeQuests.length > 0) {
            const rows = activeQuests.map(q =>
                `<tr><td>${escapeHtml(q.title)}</td><td style="text-transform:capitalize;">${escapeHtml(q.status)}</td><td style="font-size:11px;white-space:pre-wrap;">${escapeHtml(q.notes || '')}</td></tr>`
            ).join('');
            parts.push(`<h2>Quest Log</h2><table class="move-table"><thead><tr><th>Quest</th><th>Status</th><th>Notes</th></tr></thead><tbody>${rows}</tbody></table>`);
        }
        return parts.join('');
    })();

    const partyCards = (party || []).map(poke => {
        const sp = poke.species && poke.species !== poke.name ? ` (${escapeHtml(poke.species)})` : '';
        const types = escapeHtml((poke.types || []).join(' / ')) || '—';
        const pokeMaxHP = calculatePokemonHP(poke);
        // abilities[] is the live source of truth the in-app picker reads/writes — the
        // legacy ability/ability2/ability3 fields are only ever set by evolution, never by
        // the picker, so they're blank for most Pokémon and can go stale after evolving.
        const abilityList = poke.abilities && poke.abilities.length > 0
            ? poke.abilities
            : [poke.ability, poke.ability2, poke.ability3].filter(Boolean);
        const abilities = escapeHtml(abilityList.join(', ')) || '—';
        const pokeRibbons = ribbonsSummary(poke);
        const movesRows = (poke.moves || []).map(m =>
            `<tr><td>${escapeHtml(m.name) || '?'}</td><td>${escapeHtml(m.type) || '?'}</td><td>${escapeHtml(m.category) || '?'}</td><td>${escapeHtml(m.damage) || '—'}</td><td>${escapeHtml(m.frequency) || '—'}</td></tr>`
        ).join('') || '<tr><td colspan="5" style="color:#999;">No moves</td></tr>';
        const skillsStr = (() => {
            if (!poke.skills) return '—';
            return escapeHtml(Object.entries(poke.skills)
                .filter(([, v]) => v > 0)
                .map(([k, v]) => `${k} ${v}`)
                .join(' · ')) || '—';
        })();

        return `
        <div class="poke-card">
            <div class="poke-header">
                <strong>${escapeHtml(poke.name || poke.species || 'Unknown')}${sp}</strong>
                <span>Lv. ${safeNum(poke.level, 1)} · ${types} · Max HP: ${pokeMaxHP}</span>
            </div>
            <p style="margin:4px 0;font-size:12px;"><strong>Nature:</strong> ${escapeHtml(poke.nature || 'Hardy')} &nbsp; <strong>Abilities:</strong> ${abilities}</p>
            ${statTable(poke.baseStats)}
            <p style="margin:4px 0 6px;font-size:11px;color:#555;"><strong>Skills:</strong> ${skillsStr}</p>
            <p style="margin:4px 0 6px;font-size:11px;color:#555;"><strong>Ribbons:</strong> ${pokeRibbons}</p>
            <table class="move-table">
                <thead><tr><th>Move</th><th>Type</th><th>Cat.</th><th>Damage</th><th>Frequency</th></tr></thead>
                <tbody>${movesRows}</tbody>
            </table>
        </div>`;
    }).join('');

    /* eslint-disable no-useless-escape -- deliberate: a literal </script> inside this JS
       source would prematurely close an outer <script> tag if this file were ever parsed
       as inline HTML (bundlers/minifiers sometimes do); escaping the slash below prevents
       that. Disabled for this template literal only, re-enabled right after it. */
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${trainerName} — PTA Character Sheet</title>
<style>
    *, *::before, *::after { box-sizing: border-box; }
    body {
        font-family: 'Segoe UI', Arial, sans-serif;
        font-size: 13px;
        line-height: 1.4;
        color: #1a1a2e;
        background: #fff;
        margin: 0;
        padding: 0;
        /* Without this, most browsers default to NOT printing background colors —
           the orange table headers and badge pill below would print as invisible
           white-on-white text with no visual indication anything's missing. */
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
    }
    .page {
        max-width: 800px;
        margin: 0 auto;
        padding: 15mm;
    }
    h1 { font-size: 22px; margin: 0 0 4px; }
    h2 { font-size: 16px; margin: 14px 0 6px; border-bottom: 2px solid #f5a623; padding-bottom: 3px; color: #333; }
    h3 { font-size: 14px; margin: 0 0 4px; }
    p { margin: 4px 0; }
    .trainer-header { margin-bottom: 12px; }
    .trainer-meta { color: #555; font-size: 12px; margin-top: 2px; }
    .stat-table, .move-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 12px;
        margin: 6px 0;
    }
    .stat-table th, .stat-table td,
    .move-table th, .move-table td {
        border: 1px solid #ccc;
        padding: 4px 7px;
        text-align: center;
    }
    .stat-table th, .move-table th {
        background: #f5a623;
        color: #fff;
        font-weight: 700;
    }
    .move-table td:first-child { text-align: left; }
    .info-row { display: flex; gap: 20px; flex-wrap: wrap; margin: 6px 0; font-size: 12px; }
    .info-row span { white-space: nowrap; }
    .poke-card {
        border: 1px solid #ddd;
        border-radius: 8px;
        padding: 12px 14px;
        margin-bottom: 12px;
        page-break-inside: avoid;
    }
    .poke-header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 6px;
    }
    .poke-header strong { font-size: 15px; }
    .poke-header span { font-size: 12px; color: #555; }
    .badge-count { display: inline-block; background: #f5a623; color: #fff; border-radius: 12px; padding: 1px 10px; font-weight: 700; font-size: 12px; }
    @media print {
        body { font-size: 12px; }
        .page { padding: 10mm; max-width: 100%; }
        .poke-card { page-break-inside: avoid; }
        /* Border color isn't covered by print-color-adjust (only backgrounds are
           suppressed by default) — it would otherwise print the orange rule on every
           section heading, 10+ times on a multi-Pokémon sheet, just wasting ink. */
        h2 { color: #000; border-bottom-color: #ccc; }
    }
</style>
</head>
<body>
<div class="page">

    <div class="trainer-header">
        <h1>${trainerName} ${genderSymbol}</h1>
        <div class="trainer-meta">Level ${safeNum(trainer.level)} ${classesDisplay}</div>
    </div>

    <h2>Trainer Stats</h2>
    <p style="font-size:12px;margin-bottom:6px;">Max HP: <strong>${maxHP}</strong></p>
    ${statTable(trainer.stats)}

    <div class="info-row">
        <span><strong>Money:</strong> ₽${safeNum(trainer.money).toLocaleString()}</span>
        <span><strong>Badges:</strong> <span class="badge-count">${badgeCount}</span></span>
        ${trainer.age ? `<span><strong>Age:</strong> ${escapeHtml(trainer.age)}</span>` : ''}
    </div>

    <p style="font-size:12px;"><strong>Ribbons:</strong> ${trainerRibbons}</p>

    <h2>Features</h2>
    <p>${featuresList}</p>

    <h2>Skills</h2>
    <p>${skillsList}</p>

    ${notesSummary}

    <h2>Party (${(party || []).length}/6)</h2>
    ${partyCards || '<p style="color:#999;">No Pokémon in party.</p>'}

    <p style="text-align:center;font-size:11px;color:#aaa;margin-top:20px;">
        Generated by PTA Dex · ${new Date().toLocaleDateString()}
    </p>
</div>
<script>window.onload = function() { window.print(); };<\/script>
</body>
</html>`;
    /* eslint-enable no-useless-escape */
};

/**
 * Copy Pokemon data to clipboard for easy sharing
 */
export const copyPokemonToClipboard = (pokemon) => {
    // Create a clean export without the id
    const { id: _id, ...pokemonData } = pokemon;

    const exportData = {
        type: 'pta-pokemon',
        pokemon: pokemonData,
        exportedAt: new Date().toISOString(),
        version: '1.0'
    };

    const dataStr = JSON.stringify(exportData);

    const label = pokemon.name || pokemon.species || 'Pokemon';
    navigator.clipboard.writeText(dataStr).then(() => {
        toast.success(`${label} copied to clipboard!`);
    }).catch(() => {
        // Fallback for browsers/contexts without the async Clipboard API
        const textArea = document.createElement('textarea');
        textArea.value = dataStr;
        document.body.appendChild(textArea);
        textArea.select();
        let copied = false;
        try {
            copied = document.execCommand('copy');
        } catch {}
        document.body.removeChild(textArea);
        if (copied) {
            toast.success(`${label} copied to clipboard!`);
        } else {
            toast.error('Could not copy to clipboard');
        }
    });
};

/**
 * Copy a single trainer (same shape as exportSingleTrainer) to the clipboard as JSON —
 * lets the user paste it somewhere that already syncs across their own devices
 * (a notes app, a message to themselves) without needing a file at all.
 */
export const copyTrainerToClipboard = (trainerToExport, inventory) => {
    const exportData = {
        trainer: {
            ...trainerToExport,
            money: trainerToExport.money || 0,
            party: trainerToExport.party || [],
            reserve: trainerToExport.reserve || []
        },
        pokemon: [...(trainerToExport.party || []), ...(trainerToExport.reserve || [])],
        inventory,
        exportedAt: new Date().toISOString(),
        version: '1.1',
        _m: { c: 'leander_rsr', h: '6c65616e6465725f727372' }
    };
    copyToClipboard(JSON.stringify(exportData));
};

/**
 * Copy the full backup (same shape as DataContext's exportAllData) to the clipboard as JSON.
 */
export const copyAllDataToClipboard = (trainers, activeTrainerId, inventory, customSpecies) => {
    const exportData = {
        trainers,
        activeTrainerId,
        inventory,
        customSpecies,
        exportedAt: new Date().toISOString(),
        version: '2.1',
        _m: { c: 'leander_rsr', h: '6c65616e6465725f727372' }
    };
    copyToClipboard(JSON.stringify(exportData));
};
