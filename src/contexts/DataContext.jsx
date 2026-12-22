// ============================================================
// Data Context
// ============================================================
// Manages data persistence: save, load, import, export

import { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { safeLocalStorageGet, safeLocalStorageSet } from '../utils/storageUtils.js';
import { getActualStats, calculatePokemonHP, getBaseRelationViolations, calculateTrainerMaxHP } from '../utils/dataUtils.js';
import { sanitizeImportedTrainer, sanitizeImportedInventory, sanitizeImportedCustomSpecies, shareOrDownloadBlob } from '../utils/exportUtils.js';
import { buildSpeciesUpdateFields } from '../utils/speciesFields.js';
import { buildEmbed } from '../utils/discordEmbeds.js';
import toast from '../utils/toast.js';
import { useConfirmModal } from './ConfirmModalContext.jsx';
import { useTrainerContext } from './TrainerContext.jsx';
import { usePokedex } from './PokedexContext.jsx';
import {
    MAX_TRAINER_IMPORT_BYTES,
    MS_PER_DAY,
    BACKUP_REMINDER_DAYS,
    AUTOSAVE_DEBOUNCE_MS,
    AUTOSAVE_INTERVAL_MS,
    AUTO_BACKUP_GENERATIONS
} from '../data/constants.js';
import { createDemoTrainer } from '../data/demoTrainer.js';
import { RIBBON_KEYS } from '../data/ribbons.js';

// Save format version. Bump this and add a step to SAVE_MIGRATIONS below whenever the
// save shape changes — migrateOldData dispatches off `loadedData.version`, not shape-sniffing.
const CURRENT_SAVE_VERSION = 3;

// Rolling auto-backup history: an array of { savedAt, data } entries, newest first,
// capped at AUTO_BACKUP_GENERATIONS. `data` is the raw JSON string of a past
// 'pta-enhanced-save-data' value, so restoring just re-parses + migrates it like any
// other loaded save. Falls back to the old single-generation 'pta-auto-backup' key
// (pre-rolling-window) so an existing backup isn't silently lost on first load after
// this change ships.
const readBackupHistory = () => {
    try {
        const raw = localStorage.getItem('pta-auto-backup-history');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed;
        }
    } catch {}
    try {
        const legacy = localStorage.getItem('pta-auto-backup');
        if (legacy) return [{ savedAt: null, data: legacy }];
    } catch {}
    return [];
};

// One-line "what is this trainer" summary for import confirm dialogs — lets the user
// sanity-check what they're about to bring in (or lose) before confirming an overwrite,
// instead of just a bare trainer count.
const summarizeTrainerForConfirm = (t) => {
    const bits = [`Lv. ${t?.level ?? '?'}`, `${t?.party?.length || 0}/6 party`];
    if (t?.quests?.length) bits.push(`${t.quests.length} quest${t.quests.length === 1 ? '' : 's'}`);
    return `${t?.name || 'Unnamed'} (${bits.join(', ')})`;
};

const formatExportedAt = (iso) => {
    if (!iso) return null;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};

const DataContext = createContext(null);

export const useData = () => {
    const context = useContext(DataContext);
    if (!context) {
        throw new Error('useData must be used within DataProvider');
    }
    return context;
};

export const DataProvider = ({ children }) => {
    const { showConfirm } = useConfirmModal();
    const { trainers, setTrainers, activeTrainerId, setActiveTrainerId } = useTrainerContext();
    const { customSpecies, setCustomSpecies, pokedex } = usePokedex();

    // Inventory owned here; shared with PokemonProvider via useData()
    const [inventory, setInventory] = useState([]);

    // Save slots — 3 named snapshot slots persisted to localStorage
    const [saveSlots, setSaveSlots] = useState(() => {
        try {
            const raw = localStorage.getItem('pta-save-slots');
            if (raw) return JSON.parse(raw);
        } catch {}
        return [null, null, null];
    });

    // Discord webhook state
    const [discordWebhook, setDiscordWebhook] = useState(() => {
        try {
            const saved = localStorage.getItem('pta-discord-webhook');
            return saved ? JSON.parse(saved) : { url: '', enabled: false, showSettings: false };
        } catch {
            return { url: '', enabled: false, showSettings: false };
        }
    });

    // Auto-save refs
    const dataLoadedRef = useRef(false);
    const saveDataRef = useRef(null);
    const isImportingRef = useRef(false);

    // Save Discord webhook settings
    useEffect(() => {
        try {
            localStorage.setItem('pta-discord-webhook', JSON.stringify({
                url: discordWebhook.url,
                enabled: discordWebhook.enabled,
                showSettings: false
            }));
        } catch (e) {
            console.warn('Could not save Discord webhook settings');
        }
    }, [discordWebhook.url, discordWebhook.enabled]);

    // Note: dataLoadedRef is now set in loadData after data is actually loaded

    // Save data to storage
    const saveData = useCallback(async () => {
        try {
            // Auto-backup: snapshot the previous save before overwriting, keeping a
            // rolling window of generations so a bad save doesn't erase the only way back.
            try {
                const prev = localStorage.getItem('pta-enhanced-save-data');
                if (prev) {
                    const history = readBackupHistory();
                    history.unshift({ savedAt: new Date().toISOString(), data: prev });
                    localStorage.setItem('pta-auto-backup-history', JSON.stringify(history.slice(0, AUTO_BACKUP_GENERATIONS)));
                }
            } catch (backupError) {
                // Don't fail the main save over this, but don't let it fail silently either —
                // the user should know their safety net didn't update.
                console.warn('Auto-backup snapshot failed:', backupError);
            }

            const savePayload = {
                trainers,
                activeTrainerId,
                inventory,
                customSpecies,
                lastSaved: new Date().toISOString(),
                version: CURRENT_SAVE_VERSION
            };

            if (window.storage) {
                await window.storage.set('pta-enhanced-save-data', JSON.stringify(savePayload));
            } else {
                safeLocalStorageSet('pta-enhanced-save-data', savePayload);
            }
        } catch (error) {
            console.error('Error saving data:', error);
            toast.error('Failed to save. Check your browser storage settings.');
        }
    }, [trainers, activeTrainerId, inventory, customSpecies]);

    // Keep ref current so auto-save effects always call the latest version
    useEffect(() => { saveDataRef.current = saveData; });

    // Migrate old data format
    const migrateOldData = useCallback((loadedData) => {
        const migrateSkillsToObject = (skills) => {
            if (!skills) return {};
            if (Array.isArray(skills)) {
                return skills.reduce((acc, skill) => {
                    acc[skill] = 1;
                    return acc;
                }, {});
            }
            return skills;
        };

        const migratePokemonToPartyReserve = (trainerData) => {
            if (trainerData.party !== undefined || trainerData.reserve !== undefined) {
                return {
                    ...trainerData,
                    party: trainerData.party || [],
                    reserve: trainerData.reserve || []
                };
            }

            const allPokemon = trainerData.pokemon || [];
            return {
                ...trainerData,
                party: allPokemon.slice(0, 6),
                reserve: allPokemon.slice(6),
                pokemon: undefined
            };
        };

        // Ordered migration steps, each taking data from `to - 1` up to `to`. Dispatched by
        // the loaded save's version — a save already at `to` or later skips that step.
        const SAVE_MIGRATIONS = [
            {
                to: 2,
                // Pre-multi-trainer format: { trainer, pokemon, inventory } -> { trainers: [...], activeTrainerId, inventory }
                migrate: (data) => {
                    if (!data.trainer || data.trainers) return data;
                    let trainerData = data.trainer;

                    if (!trainerData.classes) {
                        const migratedClasses = [];
                        if (trainerData.class) migratedClasses.push(trainerData.class);
                        if (trainerData.advancedClass) migratedClasses.push(trainerData.advancedClass);
                        trainerData = { ...trainerData, classes: migratedClasses };
                    }

                    trainerData = {
                        ...trainerData,
                        id: trainerData.id || Date.now(),
                        pokemon: data.pokemon || trainerData.pokemon || []
                    };

                    return {
                        trainers: [trainerData],
                        activeTrainerId: trainerData.id,
                        inventory: data.inventory || []
                    };
                }
            },
            {
                to: 3,
                // Per-trainer: pokemon[] -> party[]/reserve[] split; skills array -> {name: rank} object
                migrate: (data) => {
                    if (!data.trainers) return data;
                    return {
                        ...data,
                        trainers: data.trainers.map(t => ({
                            ...migratePokemonToPartyReserve(t),
                            skills: migrateSkillsToObject(t.skills)
                        }))
                    };
                }
            }
        ];

        let data = loadedData;
        const parsedVersion = parseFloat(data.version);
        let version = Number.isFinite(parsedVersion) ? Math.floor(parsedVersion) : 1;

        for (const step of SAVE_MIGRATIONS) {
            if (version < step.to) {
                data = step.migrate(data);
                version = step.to;
            }
        }

        return { ...data, version: CURRENT_SAVE_VERSION };
    }, []);

    // Load data from storage
    const loadData = useCallback(async () => {
        try {
            let loadedData = null;

            if (window.storage) {
                try {
                    const result = await window.storage.get('pta-enhanced-save-data');
                    if (result && result.value) {
                        loadedData = JSON.parse(result.value);
                    }
                } catch (storageErr) {
                    console.warn('Cloud storage not available, falling back to localStorage');
                }
            }

            if (!loadedData) {
                loadedData = safeLocalStorageGet('pta-enhanced-save-data', null);
            }

            if (loadedData) {
                if (typeof loadedData !== 'object') {
                    console.error('Invalid data format loaded');
                    toast.error('Save data appears corrupt. Starting with a fresh trainer.');
                    return;
                }

                const migratedData = migrateOldData(loadedData);

                if (migratedData.trainers && Array.isArray(migratedData.trainers) && migratedData.trainers.length > 0) {
                    // Validate activeTrainerId exists in trainers array, otherwise use first trainer
                    const validActiveId = migratedData.trainers.some(t => t.id === migratedData.activeTrainerId)
                        ? migratedData.activeTrainerId
                        : migratedData.trainers[0].id;
                    setTrainers(migratedData.trainers);
                    setActiveTrainerId(validActiveId);

                    // Warn about any pre-existing Base Relation violations in loaded data.
                    // Delayed so GAME_DATA (natures) has fully loaded before the check runs —
                    // the synchronous check would use only the 5 fallback natures and produce
                    // false positives for any nature not in that fallback set.
                    const allPokemon = migratedData.trainers.flatMap(t =>
                        [...(t.party || []), ...(t.reserve || [])]
                    );
                    setTimeout(() => {
                        const violators = allPokemon.filter(p => !p.homebrew && getBaseRelationViolations(p).length > 0);
                        if (violators.length > 0) {
                            const names = violators.map(p => p.name || p.species || 'Unknown').join(', ');
                            toast.warning(
                                `${violators.length} Pokémon have Base Relation stat violations: ${names}. Open their stats tab to review.`
                            );
                        }
                    }, 2000);
                }
                setInventory(Array.isArray(migratedData.inventory) ? migratedData.inventory : []);
                setCustomSpecies(Array.isArray(migratedData.customSpecies) ? migratedData.customSpecies : []);
            }
            // Mark data as loaded AFTER loading completes
            dataLoadedRef.current = true;

            // Backup reminder — nudge after 7 days without export
            try {
                const lastBackup = parseInt(localStorage.getItem('pta-last-backup') || '0');
                const daysSince = lastBackup ? Math.floor((Date.now() - lastBackup) / MS_PER_DAY) : -1;
                const reminderDismissed = localStorage.getItem('pta-backup-reminder-dismissed') === '1';
                if (daysSince > BACKUP_REMINDER_DAYS && !reminderDismissed) {
                    setTimeout(() => toast.show(
                        `It's been ${daysSince} days since your last backup. Consider exporting your data!`,
                        'info', 4000,
                        { label: "Don't remind me", onClick: () => localStorage.setItem('pta-backup-reminder-dismissed', '1') }
                    ), 3000);
                }
            } catch {}
        } catch (error) {
            console.error('Error loading data:', error);
            toast.error('Could not load saved data. Starting fresh.');
            // Still enable auto-save on error so user can save their work
            dataLoadedRef.current = true;
        }
    }, [migrateOldData, setTrainers, setActiveTrainerId, setInventory, setCustomSpecies]);

    // Restore from a generation of the rolling auto-backup history, identified by its
    // savedAt timestamp (not array position) — the modal that lists these can sit open
    // across an auto-save tick, which would unshift a new generation and shift every
    // later entry's index, so a positional index captured at render time can point at the
    // wrong snapshot by the time the user clicks Restore. `fallbackIndex` only matters for
    // the legacy pre-rolling-window entry, which has no savedAt and is always alone.
    const restoreAutoBackup = useCallback((savedAt, fallbackIndex = 0) => {
        const findEntry = (history) => savedAt != null
            ? history.find(e => e.savedAt === savedAt)
            : history[fallbackIndex];

        const displayIndex = (() => {
            const liveIndex = savedAt != null ? readBackupHistory().findIndex(e => e.savedAt === savedAt) : -1;
            return liveIndex >= 0 ? liveIndex : fallbackIndex;
        })();

        showConfirm({
            title: 'Restore Auto-Backup',
            message: displayIndex === 0
                ? 'This will replace your current data with the snapshot taken before your last save. Any changes since then will be lost. Continue?'
                : `This will replace your current data with the snapshot from ${displayIndex + 1} saves ago. Any changes since then will be lost. Continue?`,
            danger: true,
            confirmLabel: 'Restore',
            onConfirm: async () => {
                try {
                    const entry = findEntry(readBackupHistory());
                    if (!entry) {
                        toast.warning('No auto-backup found at that generation. Save at least once to create a backup snapshot.');
                        return;
                    }
                    const parsed = JSON.parse(entry.data);
                    const migrated = migrateOldData(parsed);
                    if (migrated.trainers && Array.isArray(migrated.trainers) && migrated.trainers.length > 0) {
                        const validActiveId = migrated.trainers.some(t => t.id === migrated.activeTrainerId)
                            ? migrated.activeTrainerId
                            : migrated.trainers[0].id;
                        setTrainers(migrated.trainers);
                        setActiveTrainerId(validActiveId);
                    }
                    setInventory(Array.isArray(migrated.inventory) ? migrated.inventory : []);
                    setCustomSpecies(Array.isArray(migrated.customSpecies) ? migrated.customSpecies : []);
                    toast.success('Auto-backup restored successfully!');
                } catch (err) {
                    console.error('Restore auto-backup error:', err);
                    toast.error('Could not restore auto-backup. The snapshot may be corrupt.');
                }
            }
        });
    }, [showConfirm, migrateOldData, setTrainers, setActiveTrainerId, setInventory, setCustomSpecies]);

    const loadDemoTrainer = useCallback(() => {
        showConfirm({
            title: 'Load Example Trainer?',
            message: 'This will add "Red" as a new trainer with two Pokémon so you can explore the app. Your existing trainers will not be replaced.',
            confirmLabel: 'Load Example',
            onConfirm: () => {
                const demo = createDemoTrainer();
                // Link each demo Pokémon to its real Pokédex entry so the Moves/Skills
                // tabs show actual data instead of "no species data" messages — the demo
                // Pokémon are hand-authored and never go through the species picker,
                // which is what normally populates these fields.
                if (pokedex?.length > 0) {
                    demo.party = demo.party.map(p => {
                        const speciesData = pokedex.find(s => s.species?.toLowerCase() === p.species?.toLowerCase());
                        if (!speciesData) return p;
                        const { updates } = buildSpeciesUpdateFields(speciesData, null, pokedex);
                        return {
                            ...p,
                            types: updates.types,
                            baseStats: updates.baseStats,
                            pokedexId: updates.pokedexId,
                            availableAbilities: updates.availableAbilities,
                            availableLevelUpMoves: updates.availableLevelUpMoves,
                            availableEggMoves: updates.availableEggMoves,
                            availableTutorMoves: updates.availableTutorMoves,
                            pokemonSkills: updates.pokemonSkills,
                        };
                    });
                }
                setTrainers(prev => [...prev, demo]);
                setActiveTrainerId(demo.id);
                toast.success('Example trainer "Red" loaded! Explore the Trainer and Pokémon tabs.');
            }
        });
    }, [showConfirm, setTrainers, setActiveTrainerId, pokedex]);

    // ── Save Slot helpers ──────────────────────────────────────

    const persistSlots = useCallback((slots) => {
        setSaveSlots(slots);
        try {
            localStorage.setItem('pta-save-slots', JSON.stringify(slots));
        } catch {
            toast.error('Could not save slot data. Check your browser storage.');
        }
    }, []);

    const buildPreview = useCallback(() => {
        const active = trainers.find(t => t.id === activeTrainerId) || trainers[0];
        return {
            trainerName: active?.name || 'Trainer',
            trainerLevel: active?.level || 1,
            money: active?.money || 0,
            partyCount: active?.party?.length || 0,
            partyNames: (active?.party || []).slice(0, 3).map(p => p.name || p.species || 'Unknown'),
            trainerCount: trainers.length
        };
    }, [trainers, activeTrainerId]);

    const saveToSlot = useCallback((index, slotName) => {
        const doSave = (name) => {
            const slots = saveSlots ? [...saveSlots] : [null, null, null];
            slots[index] = {
                savedAt: new Date().toISOString(),
                slotName: name || `Save ${index + 1}`,
                trainers,
                activeTrainerId,
                inventory,
                customSpecies,
                version: CURRENT_SAVE_VERSION,
                _preview: buildPreview()
            };
            persistSlots(slots);
            toast.success(`Slot ${index + 1} saved!`);
        };

        if (saveSlots[index]) {
            showConfirm({
                title: `Overwrite Slot ${index + 1}?`,
                message: `This will replace the existing save "${saveSlots[index].slotName}". Continue?`,
                confirmLabel: 'Overwrite',
                danger: true,
                onConfirm: () => doSave(slotName || saveSlots[index].slotName)
            });
        } else {
            doSave(slotName);
        }
    }, [saveSlots, trainers, activeTrainerId, inventory, customSpecies, buildPreview, persistSlots, showConfirm]);

    const loadFromSlot = useCallback((index) => {
        const slot = saveSlots[index];
        if (!slot) return;
        showConfirm({
            title: `Load Slot ${index + 1}?`,
            message: `"${slot.slotName}" — Current progress will be replaced. Continue?`,
            confirmLabel: 'Load',
            danger: true,
            onConfirm: () => {
                try {
                    // A slot saved before a schema change (e.g. the old `pokemon` array ->
                    // party/reserve split) needs the same migration loadData/restoreAutoBackup
                    // already apply — otherwise an old slot loads with a stale/broken shape.
                    const migrated = migrateOldData(slot);
                    if (migrated.trainers && Array.isArray(migrated.trainers) && migrated.trainers.length > 0) {
                        const validActiveId = migrated.trainers.some(t => t.id === migrated.activeTrainerId)
                            ? migrated.activeTrainerId
                            : migrated.trainers[0].id;
                        setTrainers(migrated.trainers);
                        setActiveTrainerId(validActiveId);
                    }
                    setInventory(Array.isArray(migrated.inventory) ? migrated.inventory : []);
                    setCustomSpecies(Array.isArray(migrated.customSpecies) ? migrated.customSpecies : []);
                    toast.success(`Slot ${index + 1} loaded!`);
                } catch (err) {
                    console.error('Load slot error:', err);
                    toast.error('Could not load slot. The save may be corrupt.');
                }
            }
        });
    }, [saveSlots, showConfirm, migrateOldData, setTrainers, setActiveTrainerId, setInventory, setCustomSpecies]);

    const deleteSlot = useCallback((index) => {
        const slot = saveSlots[index];
        if (!slot) return;
        showConfirm({
            title: `Delete Slot ${index + 1}?`,
            message: `This will permanently delete "${slot.slotName}".`,
            confirmLabel: 'Delete',
            danger: true,
            onConfirm: () => {
                const slots = [...saveSlots];
                slots[index] = null;
                persistSlots(slots);
                toast.success(`Slot ${index + 1} deleted.`);
            }
        });
    }, [saveSlots, showConfirm, persistSlots]);

    const renameSlot = useCallback((index, name) => {
        if (!saveSlots[index] || !name.trim()) return;
        const slots = [...saveSlots];
        slots[index] = { ...slots[index], slotName: name.trim() };
        persistSlots(slots);
    }, [saveSlots, persistSlots]);

    // ── End Save Slot helpers ──────────────────────────────────

    // Export all data as JSON file — shared via the native Share Sheet when
    // supported (lets a mobile user hand it straight to their own Drive/iCloud/
    // etc.), falling back to a plain download everywhere else.
    const exportAllData = useCallback(async () => {
        const exportData = {
            trainers,
            activeTrainerId,
            inventory,
            customSpecies,
            exportedAt: new Date().toISOString(),
            version: CURRENT_SAVE_VERSION,
            _m: { c: 'leander_rsr', h: '6c65616e6465725f727372' },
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
        const filename = `pta-all-trainers-${new Date().toISOString().split('T')[0]}.json`;
        await shareOrDownloadBlob(blob, filename, { title: 'PTA Dex Backup', text: 'Full PTA Dex data backup' });
        try { localStorage.setItem('pta-last-backup', Date.now().toString()); } catch {}
    }, [trainers, activeTrainerId, inventory, customSpecies]);

    // Export single trainer (no global inventory — use exportAllData for that)
    const exportSingleTrainer = useCallback(async (trainerToExport) => {
        const exportData = {
            trainer: {
                ...trainerToExport,
                money: trainerToExport.money || 0,
                party: trainerToExport.party || [],
                reserve: trainerToExport.reserve || []
            },
            pokemon: [...(trainerToExport.party || []), ...(trainerToExport.reserve || [])],
            exportedAt: new Date().toISOString(),
            version: '1.1',
            _m: { c: 'leander_rsr', h: '6c65616e6465725f727372' },
            _summary: {
                trainerName: trainerToExport.name || 'Unnamed',
                trainerLevel: trainerToExport.level || 0,
                money: trainerToExport.money || 0,
                partyCount: (trainerToExport.party || []).length,
                reserveCount: (trainerToExport.reserve || []).length
            }
        };
        const dataStr = JSON.stringify(exportData, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const filename = `${trainerToExport.name || 'trainer'}-pta-data.json`;
        await shareOrDownloadBlob(blob, filename, { title: `${trainerToExport.name || 'Trainer'} — PTA Dex`, text: 'PTA Dex trainer export' });
    }, []);

    // Parse → migrate → sanitize → showConfirm-gated apply for an already-parsed
    // import payload. Shared by importData(file) and importDataFromText(text) so
    // both entry points funnel through identical sanitization — no new/duplicated
    // validation logic per import source.
    const applyImportedData = useCallback((data) => {
        const migrateSkills = (skills) => {
            if (!skills) return {};
            if (Array.isArray(skills)) {
                return skills.reduce((acc, s) => ({ ...acc, [s]: 1 }), {});
            }
            return skills;
        };

        // Whether there's anything meaningful to lose if we overwrite current data.
        // Deliberately NOT gated on trainer name — naming a trainer is optional, so an
        // unnamed trainer can still have a full party, spent stat points, and inventory.
        const hasExistingProgress = trainers.some(t =>
            (t.party?.length || 0) > 0 ||
            (t.reserve?.length || 0) > 0 ||
            (t.level || 0) > 0 ||
            (t.statPoints ?? 30) < 30 ||
            (t.classes?.length || 0) > 0 ||
            (t.money || 0) > 0
        ) || inventory.length > 0;

        if (data.trainers) {
            const migratedTrainers = data.trainers.map(t => sanitizeImportedTrainer({
                ...t,
                money: t.money || 0,
                party: t.party || t.pokemon?.slice(0, 6) || [],
                reserve: t.reserve || t.pokemon?.slice(6) || [],
                skills: migrateSkills(t.skills)
            }));

            const applyFullImport = () => {
                setTrainers(migratedTrainers);
                // Don't trust the imported activeTrainerId blindly — a hand-edited or
                // malformed backup file could reference an id that isn't actually in
                // this file's own trainers array.
                const validActiveId = migratedTrainers.some(t => t.id === data.activeTrainerId)
                    ? data.activeTrainerId
                    : migratedTrainers[0]?.id;
                setActiveTrainerId(validActiveId);
                if (data.inventory) setInventory(sanitizeImportedInventory(data.inventory));
                if (data.customSpecies) setCustomSpecies(sanitizeImportedCustomSpecies(data.customSpecies));

                const totalPokemon = migratedTrainers.reduce((sum, t) => sum + (t.party?.length || 0) + (t.reserve?.length || 0), 0);
                const inventoryCount = data.inventory?.length || 0;

                toast.success(`Data imported successfully!\n${migratedTrainers.length} trainer(s), ${totalPokemon} Pokemon, ${inventoryCount} item(s)`);
            };

            if (hasExistingProgress) {
                // Cap the listed names so a backup/current roster with many trainers
                // doesn't turn the confirm dialog into a wall of text.
                const describeTrainers = (list) => {
                    const named = list.slice(0, 4).map(summarizeTrainerForConfirm).join('; ');
                    return list.length > 4 ? `${named}; +${list.length - 4} more` : named;
                };
                const exportedAtStr = formatExportedAt(data.exportedAt);

                showConfirm({
                    title: 'Replace All Data?',
                    message: `Incoming (${migratedTrainers.length}): ${describeTrainers(migratedTrainers)}`
                        + (exportedAtStr ? ` — exported ${exportedAtStr}` : '')
                        + `\n\nThis will replace your current (${trainers.length}): ${describeTrainers(trainers)}`
                        + `, including their Pokémon, inventory, and custom species.\n\nThis cannot be undone. Continue?`,
                    confirmLabel: 'Replace All',
                    danger: true,
                    onConfirm: applyFullImport
                });
            } else {
                applyFullImport();
            }
        } else if (data.trainer) {
            let trainerData = data.trainer;

            if (!trainerData.classes) {
                const migratedClasses = [];
                if (trainerData.class) migratedClasses.push(trainerData.class);
                if (trainerData.advancedClass) migratedClasses.push(trainerData.advancedClass);
                trainerData = { ...trainerData, classes: migratedClasses };
            }

            trainerData = sanitizeImportedTrainer({
                ...trainerData,
                id: trainerData.id || Date.now(),
                money: trainerData.money || 0,
                party: trainerData.party || data.pokemon?.slice(0, 6) || trainerData.pokemon?.slice(0, 6) || [],
                reserve: trainerData.reserve || data.pokemon?.slice(6) || trainerData.pokemon?.slice(6) || [],
                skills: migrateSkills(trainerData.skills)
            });

            const doInventoryImport = () => {
                if (data.inventory && data.inventory.length > 0) {
                    const sanitizedInventory = sanitizeImportedInventory(data.inventory);
                    if (inventory.length > 0) {
                        showConfirm({
                            title: 'Import Inventory',
                            message: `The import file contains ${sanitizedInventory.length} inventory item(s).\n\nHow would you like to handle your existing inventory?`,
                            confirmLabel: 'Merge',
                            cancelLabel: 'Replace All',
                            onConfirm: () => {
                                const mergedInventory = [...inventory];
                                sanitizedInventory.forEach(importItem => {
                                    const existingIndex = mergedInventory.findIndex(i => i.name === importItem.name);
                                    if (existingIndex >= 0) {
                                        mergedInventory[existingIndex] = {
                                            ...mergedInventory[existingIndex],
                                            quantity: (mergedInventory[existingIndex].quantity || 1) + (importItem.quantity || 1)
                                        };
                                    } else {
                                        mergedInventory.push(importItem);
                                    }
                                });
                                setInventory(mergedInventory);
                            },
                            onCancel: () => setInventory(sanitizedInventory)
                        });
                    } else {
                        setInventory(sanitizedInventory);
                    }
                }
            };

            const pokemonCount = (trainerData.party?.length || 0) + (trainerData.reserve?.length || 0);
            toast.success(`Trainer "${trainerData.name || 'Unnamed'}" imported! (Lv ${trainerData.level || 0}, ${pokemonCount} Pokemon)`);

            if (hasExistingProgress) {
                const exportedAtStr = formatExportedAt(data.exportedAt);
                const currentNames = trainers.slice(0, 4).map(summarizeTrainerForConfirm).join('; ')
                    + (trainers.length > 4 ? `; +${trainers.length - 4} more` : '');

                showConfirm({
                    title: 'Import Trainers',
                    message: `Incoming: ${summarizeTrainerForConfirm(trainerData)}`
                        + (exportedAtStr ? ` — exported ${exportedAtStr}` : '')
                        + `\n\nYou currently have: ${currentNames}`
                        + `\n\nHow would you like to import it?`,
                    confirmLabel: 'Add as New',
                    cancelLabel: 'Replace All',
                    onConfirm: () => {
                        trainerData.id = Date.now();
                        setTrainers(prev => [...prev, trainerData]);
                        setActiveTrainerId(trainerData.id);
                        doInventoryImport();
                    },
                    onCancel: () => {
                        setTrainers([trainerData]);
                        setActiveTrainerId(trainerData.id);
                        doInventoryImport();
                    }
                });
            } else {
                setTrainers([trainerData]);
                setActiveTrainerId(trainerData.id);
                doInventoryImport();
            }
        } else {
            toast.error('No trainer data found in file.');
        }
    }, [trainers, inventory, setTrainers, setActiveTrainerId, setInventory, setCustomSpecies, showConfirm]);

    // Import data from a JSON file
    const importData = useCallback((file) => {
        if (isImportingRef.current) return;
        if (file.size > MAX_TRAINER_IMPORT_BYTES) {
            toast.error('File too large. Maximum import size is 5MB.');
            return;
        }
        isImportingRef.current = true;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                applyImportedData(data);
            } catch (err) {
                console.error('Import error:', err);
                toast.error('Error importing data: Invalid file format');
            } finally {
                isImportingRef.current = false;
            }
        };
        reader.onerror = () => { isImportingRef.current = false; };
        reader.readAsText(file);
    }, [applyImportedData]);

    // Import data from a pasted/clipboard JSON string — same sanitize/apply path as
    // importData(file), just skipping FileReader. Lets a user sync data between
    // devices that aren't both present at once (paste into/out of a notes app,
    // message-to-self, etc. that already syncs across their own devices).
    const importDataFromText = useCallback((text) => {
        if (isImportingRef.current) return;
        if (typeof text !== 'string' || !text.trim()) {
            toast.error('Clipboard is empty.');
            return;
        }
        if (text.length > MAX_TRAINER_IMPORT_BYTES) {
            toast.error('Clipboard data too large. Maximum import size is 5MB.');
            return;
        }
        isImportingRef.current = true;
        try {
            const data = JSON.parse(text);
            applyImportedData(data);
        } catch (err) {
            console.error('Import error:', err);
            const message = err instanceof SyntaxError
                ? "This doesn't look like valid JSON. Make sure you copied a PTA Dex export."
                : 'Error importing data: Invalid file format';
            toast.error(message);
        } finally {
            isImportingRef.current = false;
        }
    }, [applyImportedData]);

    // Export text functions
    const ribbonsSummary = useCallback((entity) => {
        const parts = RIBBON_KEYS.filter(k => (entity?.ribbons?.[k] || 0) > 0)
            .map(k => `${k[0].toUpperCase()}${k.slice(1)} x${entity.ribbons[k]}`);
        (entity?.customRibbons || []).filter(r => (r.count || 0) > 0)
            .forEach(r => parts.push(`${r.name} x${r.count}`));
        return parts.join(', ');
    }, []);

    const exportTrainerText = useCallback((trainer) => {
        const maxHP = calculateTrainerMaxHP(trainer);
        const genderSymbol = trainer.gender === 'male' ? '♂' : trainer.gender === 'female' ? '♀' : '';
        const classesDisplay = (trainer.classes && trainer.classes.length > 0) ? trainer.classes.join(' / ') : 'Trainer';

        let text = `**━━━━━━ TRAINER CARD ━━━━━━**\n`;
        text += `**${trainer.name || 'Unnamed'}** ${genderSymbol}\n`;
        text += `Level ${trainer.level} ${classesDisplay}\n\n`;
        text += `**Stats** (Max HP: ${maxHP})\n`;
        text += `HP: ${trainer.stats.hp} | ATK: ${trainer.stats.atk} | DEF: ${trainer.stats.def}\n`;
        text += `SATK: ${trainer.stats.satk} | SDEF: ${trainer.stats.sdef} | SPD: ${trainer.stats.spd}\n\n`;

        const featureNames = (trainer.features || []).map(f => typeof f === 'object' ? f.name : f);
        if (featureNames.length > 0) {
            text += `**Features:** ${featureNames.join(', ')}\n`;
        }

        const skillsForDisplay = Array.isArray(trainer.skills)
            ? trainer.skills
            : Object.entries(trainer.skills || {})
                .filter(([_, rank]) => rank > 0)
                .map(([name, rank]) => rank === 2 ? `${name} (★★)` : name);
        if (skillsForDisplay.length > 0) {
            text += `**Skills:** ${skillsForDisplay.join(', ')}\n`;
        }
        if (trainer.badges?.length > 0) {
            text += `**Badges:** ${trainer.badges.length}\n`;
        }
        const trainerRibbons = ribbonsSummary(trainer);
        if (trainerRibbons) {
            text += `**Ribbons:** ${trainerRibbons}\n`;
        }
        text += `**Money:** ₽${(trainer.money || 0).toLocaleString()}\n`;
        text += `**━━━━━━━━━━━━━━━━━━━━━**`;

        return text;
    }, [ribbonsSummary]);

    const exportPokemonText = useCallback((poke) => {
        const actualStats = getActualStats(poke);
        const maxHP = calculatePokemonHP(poke);
        const genderSymbol = poke.gender === 'male' ? '♂' : poke.gender === 'female' ? '♀' : poke.gender === 'genderless' ? '⚪' : '';

        let text = `**━━━━━━ POKÉMON ━━━━━━**\n`;
        text += `**${poke.name}** ${genderSymbol}`;
        if (poke.species && poke.species !== poke.name) {
            text += ` (${poke.species})`;
        }
        text += `\n`;
        text += `Level ${poke.level} | ${(poke.types || []).join('/')} | ${poke.nature} Nature\n`;

        // abilities[] is the live source of truth the in-app picker reads/writes — the
        // legacy ability/ability2/ability3 fields are only ever set by evolution, never by
        // the picker, so they're blank for most Pokémon and can go stale after evolving.
        const abilities = poke.abilities && poke.abilities.length > 0
            ? poke.abilities
            : [poke.ability, poke.ability2, poke.ability3].filter(a => a);
        text += `**Abilities:** ${abilities.length > 0 ? abilities.join(', ') : 'None'}\n`;

        const skills = (poke.pokemonSkills || []);
        if (skills.length > 0) {
            const skillsStr = skills.map(s => s.value ? `${s.name} ${s.value}` : s.name).join(', ');
            text += `**Skills:** ${skillsStr}\n`;
        }
        const pokeRibbons = ribbonsSummary(poke);
        if (pokeRibbons) {
            text += `**Ribbons:** ${pokeRibbons}\n`;
        }
        text += `\n`;

        text += `**Stats** (Max HP: ${maxHP})\n`;
        text += `HP: ${actualStats.hp} | ATK: ${actualStats.atk} | DEF: ${actualStats.def}\n`;
        text += `SATK: ${actualStats.satk} | SDEF: ${actualStats.sdef} | SPD: ${actualStats.spd}\n\n`;

        if ((poke.moves || []).length > 0) {
            text += `**Moves:**\n`;
            poke.moves.forEach(move => {
                text += `• ${move.name} (${move.type}) - ${move.damage || 'Status'} [${move.frequency}]\n`;
            });
        }

        text += `**━━━━━━━━━━━━━━━━━━━━━**`;

        return text;
    }, [ribbonsSummary]);

    const exportTeamText = useCallback((trainer, party) => {
        const genderSymbol = trainer.gender === 'male' ? '♂' : trainer.gender === 'female' ? '♀' : '';
        const classesDisplay = (trainer.classes && trainer.classes.length > 0) ? trainer.classes.join(' / ') : 'Trainer';

        let text = `**╔══════════════════════════════════════╗**\n`;
        text += `**║     ${trainer.name || 'Unnamed'} ${genderSymbol} - TEAM CARD     ║**\n`;
        text += `**╚══════════════════════════════════════╝**\n\n`;

        text += `📋 **TRAINER INFO**\n`;
        text += `Level ${trainer.level} ${classesDisplay}\n`;
        text += `💰 ₽${(trainer.money || 0).toLocaleString()} | 🎖️ ${trainer.badges?.length || 0} Badges\n`;
        const teamTrainerRibbons = ribbonsSummary(trainer);
        if (teamTrainerRibbons) {
            text += `🏆 Ribbons: ${teamTrainerRibbons}\n`;
        }
        text += `\n`;

        text += `⚔️ **ACTIVE PARTY** (${party.length}/6)\n`;
        text += `─────────────────────────────────\n`;

        if (party.length === 0) {
            text += `(No Pokémon in party)\n`;
        } else {
            party.forEach((poke, idx) => {
                const actualStats = getActualStats(poke);
                const maxHP = calculatePokemonHP(poke);
                const currentHP = maxHP - (poke.currentDamage || 0);
                const genderIcon = poke.gender === 'male' ? '♂' : poke.gender === 'female' ? '♀' : '';
                const typeStr = poke.types?.join('/') || 'Normal';

                text += `\n**${idx + 1}. ${poke.name || poke.species || 'Unknown'}** ${genderIcon}\n`;
                text += `   Lv.${poke.level} | ${typeStr} | HP: ${currentHP}/${maxHP}\n`;
                text += `   ATK:${actualStats.atk} DEF:${actualStats.def} SATK:${actualStats.satk} SDEF:${actualStats.sdef} SPD:${actualStats.spd}\n`;

                if (poke.moves && poke.moves.length > 0) {
                    const moveNames = poke.moves.slice(0, 4).map(m => m.name).join(', ');
                    text += `   Moves: ${moveNames}\n`;
                }
            });
        }

        text += `\n─────────────────────────────────\n`;
        text += `📅 ${new Date().toLocaleDateString()} | P:TA Character Manager`;

        return text;
    }, [ribbonsSummary]);

    // Copy to clipboard
    const copyToClipboard = useCallback((text) => {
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
    }, []);

    // Send to Discord
    const sendToDiscord = useCallback(async (roll, trainerName) => {
        if (!discordWebhook.enabled || !discordWebhook.url?.trim()) return;
        const embed = roll._rawEmbed || buildEmbed(roll, trainerName || 'Trainer');
        if (!embed) return;
        try {
            const payload = {
                username: 'PTA Dice Roller',
                avatar_url: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/poke-ball.png',
                embeds: [embed],
            };

            // If the embed thumbnail is a data URL (e.g. trainer avatar uploaded as base64),
            // convert it to a file attachment and reference via attachment:// so Discord can display it.
            let fetchOptions;
            const thumbnailUrl = embed.thumbnail?.url;
            if (thumbnailUrl?.startsWith('data:')) {
                const dataRes = await fetch(thumbnailUrl);
                const blob = await dataRes.blob();
                const ext = blob.type.includes('png') ? 'png' : 'jpg';
                const filename = `avatar.${ext}`;
                const formData = new FormData();
                formData.append('payload_json', JSON.stringify({
                    ...payload,
                    embeds: [{ ...embed, thumbnail: { url: `attachment://${filename}` } }],
                }));
                formData.append('files[0]', blob, filename);
                fetchOptions = { method: 'POST', body: formData };
            } else {
                fetchOptions = {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                };
            }

            const res = await fetch(discordWebhook.url, fetchOptions);
            if (!res.ok) {
                const msg = res.status === 401 || res.status === 403
                    ? 'Discord webhook rejected. Check your webhook URL.'
                    : `Discord send failed (${res.status}).`;
                toast.error(msg);
            }
        } catch (error) {
            console.error('Failed to send to Discord:', error);
            toast.error('Failed to send to Discord. Check your webhook URL.');
        }
    }, [discordWebhook.enabled, discordWebhook.url]);

    // Load data on mount — intentionally empty dep array; loadData is stable (useCallback with
    // stable deps) and we only ever want to load once on initial mount.
    useEffect(() => {
        loadData();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Ask the browser not to evict this origin's storage under pressure (e.g. Safari's
    // ~7-day no-visit eviction). Best-effort — browsers decide silently either way, and
    // may show their own permission prompt; nothing in the UI depends on the result.
    useEffect(() => {
        navigator.storage?.persist?.().catch(() => {});
    }, []);

    // Debounced auto-save on data changes (1 second delay).
    useEffect(() => {
        if (!dataLoadedRef.current) return;

        const saveTimeout = setTimeout(() => {
            saveDataRef.current?.();
        }, AUTOSAVE_DEBOUNCE_MS);

        return () => clearTimeout(saveTimeout);
    }, [trainers, inventory, activeTrainerId, customSpecies]);

    // Flush any pending debounced save immediately on tab close. Unmount alone does NOT
    // cover this — React only unmounts when the component tree tears down, which doesn't
    // happen when a browser tab is closed (the page is simply discarded). `pagehide` fires
    // reliably in that case (including mobile Safari / bfcache), so it's the real fix;
    // the unmount cleanup below is a bonus for in-app teardown (e.g. tests), not tab close.
    useEffect(() => {
        const flush = () => { saveDataRef.current?.(); };
        window.addEventListener('pagehide', flush);
        return () => {
            window.removeEventListener('pagehide', flush);
            flush();
        };
    }, []);

    // Interval-based auto-save (every 2 minutes, only if changed)
    // No data dependencies — interval should not restart on every data change
    useEffect(() => {
        const autoSaveInterval = setInterval(() => {
            if (!dataLoadedRef.current) return;
            saveDataRef.current?.();
        }, AUTOSAVE_INTERVAL_MS);

        return () => clearInterval(autoSaveInterval);
    }, []);

    const value = useMemo(() => ({
        // Inventory State
        inventory,
        setInventory,

        // Persistence
        saveData,
        loadData,
        restoreAutoBackup,
        loadDemoTrainer,
        exportAllData,
        exportSingleTrainer,
        importData,
        importDataFromText,

        // Save Slots
        saveSlots,
        saveToSlot,
        loadFromSlot,
        deleteSlot,
        renameSlot,

        // Export Text
        exportTrainerText,
        exportPokemonText,
        exportTeamText,
        copyToClipboard,

        // Discord
        discordWebhook,
        setDiscordWebhook,
        sendToDiscord
    }), [
        inventory, setInventory,
        saveData, loadData, restoreAutoBackup, loadDemoTrainer, exportAllData, exportSingleTrainer, importData, importDataFromText,
        saveSlots, saveToSlot, loadFromSlot, deleteSlot, renameSlot,
        exportTrainerText, exportPokemonText, exportTeamText, copyToClipboard,
        discordWebhook, setDiscordWebhook, sendToDiscord
    ]);

    return (
        <DataContext.Provider value={value}>
            {children}
        </DataContext.Provider>
    );
};

export default DataContext;
