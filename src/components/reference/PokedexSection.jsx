// ============================================================
// Pokédex Species Browser
// ============================================================
// Read-only browser for all species: search, type filter, accordion

import React, { useState, useMemo, useCallback, memo, useRef, useEffect } from 'react';
import { useGameData, usePokedex, useDetailModal, useUI } from '../../contexts/index.js';
import { getTypeColor, getContrastTextColor, getTypeIcon } from '../../utils/typeUtils.js';
import { getPokemonDisplayImage, getMegaSprite, getPokemonSprite } from '../../utils/pokemonSprite.js';
import { POKEMON_TYPES, getCombinedTypeEffectiveness } from '../../data/typeChart.js';
import { getEffectiveLevelUpMoves } from '../../utils/speciesFields.js';

const STAT_LABELS = ['HP', 'ATK', 'DEF', 'SATK', 'SDEF', 'SPD'];
const STAT_KEYS   = ['hp', 'atk', 'def', 'satk', 'sdef', 'spd'];
const STAT_COLORS = {
    hp: 'var(--stat-hp)', atk: 'var(--stat-atk)', def: 'var(--stat-def)',
    satk: 'var(--stat-satk)', sdef: 'var(--stat-sdef)', spd: 'var(--stat-spd)'
};

const SORT_OPTIONS = [
    { key: 'id',   label: '#'    },
    { key: 'name', label: 'Name' },
    { key: 'hp',   label: 'HP'   },
    { key: 'atk',  label: 'ATK'  },
    { key: 'def',  label: 'DEF'  },
    { key: 'satk', label: 'SATK' },
    { key: 'sdef', label: 'SDEF' },
    { key: 'spd',  label: 'SPD'  },
    { key: 'bst',  label: 'BST'  },
];

const getBST = (s) => STAT_KEYS.reduce((sum, k) => sum + (s.baseStats?.[k] || 0), 0);

// ── Sub-components ───────────────────────────────────────────

const TypeChip = ({ type }) => (
    <span
        className={`type-pill-single type-${type.toLowerCase()}`}
        style={{ color: getContrastTextColor(getTypeColor(type)), flexShrink: 0 }}
    >{getTypeIcon(type)} {type}</span>
);

const DualTypeDisplay = ({ types }) => {
    if (!types || types.length === 0) return null;
    if (types.length === 1) return <TypeChip type={types[0]} />;
    return (
        <div className="type-pill-dual" style={{ flexShrink: 0 }}>
            <span
                className={`type-${types[0].toLowerCase()}`}
                style={{ color: getContrastTextColor(getTypeColor(types[0])) }}
            >{getTypeIcon(types[0])} {types[0]}</span>
            <span
                className={`type-${types[1].toLowerCase()}`}
                style={{ color: getContrastTextColor(getTypeColor(types[1])) }}
            >{getTypeIcon(types[1])} {types[1]}</span>
        </div>
    );
};

const StatBar = ({ label, statKey, value }) => {
    const pct = Math.min(100, Math.round((value / 20) * 100));
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span style={{
                width: '38px', fontSize: '12px', fontWeight: 700,
                color: 'var(--text-muted)', textAlign: 'right', flexShrink: 0
            }}>{label}</span>
            <div style={{
                flex: 1, height: '7px',
                background: 'var(--border-medium)',
                borderRadius: '4px', overflow: 'hidden'
            }}>
                <div className="statbar-fill" style={{
                    width: `${pct}%`, height: '100%',
                    background: `linear-gradient(90deg, ${STAT_COLORS[statKey]}, color-mix(in srgb, ${STAT_COLORS[statKey]} 55%, white))`,
                    borderRadius: '4px',
                    transition: 'width 0.3s ease'
                }} />
            </div>
            <span style={{
                width: '22px', fontSize: '12px', fontWeight: 700,
                textAlign: 'right', flexShrink: 0, color: 'var(--text-primary)'
            }}>{value}</span>
        </div>
    );
};

// onClick is optional — used to open the same DetailModal that PokemonCard/MoveSelector
// use for moves and abilities elsewhere in the app. Chips without a handler (evolution
// targets, egg groups, etc.) stay plain, inert text.
const Chip = ({ label, accent, onClick }) => (
    <span
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}
        style={{
            fontSize: '12px',
            background: accent ? 'rgba(245,166,35,0.12)' : 'var(--poke-gray)',
            border: `1px solid ${accent ? 'rgba(245,166,35,0.35)' : 'var(--border-light)'}`,
            color: onClick ? 'var(--color-purple)' : (accent ? 'var(--poke-orange-dark)' : 'var(--text-primary)'),
            borderRadius: '6px', padding: '3px 8px', whiteSpace: 'nowrap',
            fontWeight: accent ? 700 : 500,
            cursor: onClick ? 'pointer' : 'default'
        }}
    >{label}</span>
);

const SectionLabel = ({ children }) => (
    <div style={{
        fontSize: '11px', fontWeight: 800, color: 'var(--text-muted)',
        textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '7px'
    }}>{children}</div>
);

const DetailSection = ({ children, last }) => (
    <div style={{
        padding: '12px 16px',
        borderBottom: last ? 'none' : '1px solid var(--border-light)'
    }}>{children}</div>
);

// Reuses the same getCombinedTypeEffectiveness() already powering TypeMatchupDisplay
// in the Battle tab — without this, checking a species' weaknesses meant leaving the
// Pokédex entirely for the separate Type Chart tab and cross-referencing by hand.
const TypeMatchupRow = ({ heading, headingColor, items }) => items.length === 0 ? null : (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', marginBottom: '5px' }}>
        <span style={{ fontSize: '12px', fontWeight: 700, color: headingColor, whiteSpace: 'nowrap', minWidth: '70px', paddingTop: '2px' }}>{heading}</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
            {items.map(t => <TypeChip key={t} type={t} />)}
        </div>
    </div>
);

const TypeMatchupSection = ({ types }) => {
    const eff = getCombinedTypeEffectiveness(types);
    const hasAny = eff.superWeak.length || eff.weak.length || eff.resist.length || eff.superResist.length || eff.immune.length;
    if (!hasAny) return null;
    return (
        <DetailSection>
            <SectionLabel>Type Matchup</SectionLabel>
            <TypeMatchupRow heading="Weak ×4"    headingColor="#c62828" items={eff.superWeak} />
            <TypeMatchupRow heading="Weak ×2"    headingColor="#f44336" items={eff.weak} />
            <TypeMatchupRow heading="Resists"    headingColor="#388e3c" items={eff.resist} />
            <TypeMatchupRow heading="Resists ×¼" headingColor="#1b5e20" items={eff.superResist} />
            <TypeMatchupRow heading="Immune"     headingColor="var(--text-secondary)" items={eff.immune} />
        </DetailSection>
    );
};

// ── Expanded panel ────────────────────────────────────────────

// Size chip colour
const SIZE_COLORS = {
    Fine: '#9e9e9e', Diminutive: '#9e9e9e', Tiny: '#78909c',
    Small: '#5c6bc0', Medium: '#43a047', Large: '#f57c00',
    Huge: '#e53935', Gigantic: '#b71c1c'
};
// Weight chip colour
const WEIGHT_COLORS = {
    Featherweight: '#80cbc4', Light: '#81c784',
    Medium: '#ffb74d', Heavy: '#ef9a9a', Superweight: '#ce93d8'
};

// Display labels for the game version a flavorText entry was sourced from (PokeAPI slug -> name)
const VERSION_LABELS = {
    red: 'Red', blue: 'Blue', yellow: 'Yellow',
    gold: 'Gold', silver: 'Silver', crystal: 'Crystal',
    ruby: 'Ruby', sapphire: 'Sapphire', emerald: 'Emerald', firered: 'FireRed', leafgreen: 'LeafGreen',
    diamond: 'Diamond', pearl: 'Pearl', platinum: 'Platinum', heartgold: 'HeartGold', soulsilver: 'SoulSilver',
    black: 'Black', white: 'White', 'black-2': 'Black 2', 'white-2': 'White 2',
    x: 'X', y: 'Y', 'omega-ruby': 'Omega Ruby', 'alpha-sapphire': 'Alpha Sapphire',
    sun: 'Sun', moon: 'Moon', 'ultra-sun': 'Ultra Sun', 'ultra-moon': 'Ultra Moon',
    'lets-go-pikachu': "Let's Go, Pikachu!", 'lets-go-eevee': "Let's Go, Eevee!",
    sword: 'Sword', shield: 'Shield',
    'brilliant-diamond': 'Brilliant Diamond', 'shining-pearl': 'Shining Pearl', 'legends-arceus': 'Legends: Arceus',
    scarlet: 'Scarlet', violet: 'Violet',
};
const versionLabel = (v) => VERSION_LABELS[v] || (v ? v.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : '');

const InfoChip = ({ label, color = 'var(--bg-section)', textColor }) => (
    <span style={{
        display: 'inline-block',
        padding: '2px 9px', borderRadius: '10px', fontSize: '12px', fontWeight: 600,
        background: color, color: textColor || 'var(--text-primary)',
        border: '1px solid var(--border-light)'
    }}>{label}</span>
);

const InfoRow = ({ icon, label, children }) => (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '6px' }}>
        <span style={{ fontSize: '12px', width: '16px', flexShrink: 0, marginTop: '1px' }}>{icon}</span>
        <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', flexShrink: 0, minWidth: '64px', marginTop: '2px' }}>{label}</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>{children}</div>
    </div>
);

const GenderBar = ({ genderRatio }) => {
    const isGenderless = !genderRatio || (genderRatio.male === 0 && genderRatio.female === 0);
    const isUnknown    = !genderRatio;
    if (isUnknown)    return <InfoChip label="⚲ Unknown" color="var(--bg-light)" />;
    if (isGenderless) return <InfoChip label="⚲ Genderless" color="var(--bg-light)" />;
    const { male = 0, female = 0 } = genderRatio;
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', flex: 1, minWidth: '120px' }}>
            <div style={{ display: 'flex', borderRadius: '6px', overflow: 'hidden', height: '10px', background: 'var(--border-light)' }}>
                {male   > 0 && <div style={{ width: `${male}%`,   background: 'var(--gender-male)' }} />}
                {female > 0 && <div style={{ width: `${female}%`, background: 'var(--gender-female)' }} />}
            </div>
            <div style={{ display: 'flex', gap: '10px', fontSize: '12px' }}>
                {male   > 0 && <span style={{ color: 'var(--gender-male)', fontWeight: 600 }}>♂ {male}%</span>}
                {female > 0 && <span style={{ color: 'var(--gender-female)', fontWeight: 600 }}>♀ {female}%</span>}
            </div>
        </div>
    );
};

const SpeciesDetail = ({ species, evolvedFromMap, allSpecies }) => {
    const { GAME_DATA } = useGameData();
    const { showDetail } = useDetailModal();
    // Same DetailModal every other move/ability click in the app opens (PokemonCard,
    // MoveSelector) — the Pokédex previously showed these as plain, inert chips/text.
    const openMove = (name, extra) => showDetail && name && showDetail('move', name, { ...(GAME_DATA?.moves?.[name]), ...extra });
    const openAbility = (name) => showDetail && name && showDetail('ability', name, GAME_DATA?.abilities?.[name]);
    const openSkill = (name, value) => {
        if (!showDetail || !name) return;
        // Same lookup PokemonCard uses: pokemonSkills keys aren't guaranteed to match a
        // species' own skill-object casing/spacing exactly, so fall back to a normalized match.
        let skillData = GAME_DATA?.pokemonSkills?.[name];
        if (!skillData && GAME_DATA?.pokemonSkills) {
            const normalized = name.toLowerCase().replace(/\s+/g, '');
            const matchingKey = Object.keys(GAME_DATA.pokemonSkills).find(key => key.toLowerCase().replace(/\s+/g, '') === normalized);
            if (matchingKey) skillData = GAME_DATA.pokemonSkills[matchingKey];
        }
        showDetail('pokemonSkill', name, { ...skillData, value });
    };

    const {
        baseStats = {},
        abilities = {},
        skills = {},
        eggMoves,
        tutorMoves,
        evolvedFrom: ownEvolvedFrom,
        evolutions,
        types = [],
        size,
        weight,
        genderRatio,
        eggGroups,
        diet,
        habitat,
        megaForms,
        regionalForms,
        flavorText,
        flavorTextVersion,
        expDrop,
    } = species;

    // The species' own evolvedFrom field is never populated in the source data — fall back
    // to the reverse-lookup map built from every species' own evolutions[].to in PokedexSection.
    const evolvedFrom = ownEvolvedFrom || evolvedFromMap?.get(species.species);
    // An evolved species with no level-up moves of its own inherits its pre-evolution's
    // learnset (see getEffectiveLevelUpMoves) — otherwise this view wrongly showed "no moves".
    const levelUpMoves = getEffectiveLevelUpMoves(species, allSpecies);
    const bst = getBST(species);
    // Real level-up move entries use a "move" field, not "name" (confirmed against the
    // live pokedex data — e.g. { level: 0, move: "Wing Attack", type: "Flying" }). Missing
    // the .move fallback here meant every base-species level-up move rendered blank.
    const moveName = (m) => (typeof m === 'string' ? m : m?.name || m?.move || '');
    const headerSprite = getPokemonDisplayImage(species);

    // Accent color from primary type
    const accentColor = types[0] ? getTypeColor(types[0]) : '#f5a623';
    const accentTextColor = getContrastTextColor(accentColor);

    const hasAbilities  = abilities.basic?.length > 0 || abilities.adv?.length > 0 || abilities.high?.length > 0;
    const hasSkills     = skills && Object.keys(skills).length > 0;
    const hasLvMoves    = levelUpMoves.length > 0;
    const hasEggMoves   = eggMoves?.length > 0;
    const hasTutor      = tutorMoves?.length > 0;
    const hasEvo        = evolvedFrom || evolutions?.length > 0;
    const hasProfileInfo = size || weight || genderRatio !== undefined || eggGroups?.length || diet?.length || habitat?.length || expDrop != null;

    return (
        <div style={{ background: 'var(--bg-section)', borderTop: `2px solid ${accentColor}` }}>

            {/* Species header — anchors name/type when scrolled */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px', borderBottom: '1px solid var(--border-light)', background: 'var(--bg-light)' }}>
                <div style={{ width: '88px', height: '88px', flexShrink: 0, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ position: 'absolute', inset: 0, borderRadius: '10px', background: 'var(--border-light)', opacity: 0.5 }} />
                    {headerSprite && (
                        <img
                            src={headerSprite}
                            alt={species.species}
                            style={{ width: '88px', height: '88px', imageRendering: 'pixelated', objectFit: 'contain', position: 'relative', zIndex: 1 }}
                            onError={e => { e.target.style.display = 'none'; }}
                        />
                    )}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '6px' }}>
                        <span style={{ fontWeight: 700, fontSize: '16px', color: 'var(--text-primary)' }}>{species.species}</span>
                        {typeof species.id === 'number' ? (
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600 }}>#{species.id}</span>
                        ) : species.isCustom && (
                            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-purple)', background: 'rgba(102,126,234,0.15)', border: '1px solid rgba(102,126,234,0.3)', borderRadius: '4px', padding: '1px 6px' }}>Custom</span>
                        )}
                    </div>
                    <DualTypeDisplay types={types} />
                </div>
            </div>

            {/* Pokédex flavor text — the in-game description blurb, sourced from its most recent appearance */}
            {flavorText && (
                <div style={{ padding: '10px 16px', background: 'var(--bg-light)', borderBottom: '1px solid var(--border-light)' }}>
                    <p style={{ margin: 0, fontSize: '13px', fontStyle: 'italic', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                        “{flavorText}”
                    </p>
                    {flavorTextVersion && (
                        <div style={{ marginTop: '4px', fontSize: '11px', color: 'var(--text-muted)', textAlign: 'right' }}>
                            — Pokémon {versionLabel(flavorTextVersion)}
                        </div>
                    )}
                </div>
            )}

            {/* Type Matchup — weaknesses/resistances derived from types, shown right below the header */}
            <TypeMatchupSection types={types} />

            {/* Pokédex Profile Info */}
            {hasProfileInfo && (
            <DetailSection>
                <SectionLabel>Pokédex Info</SectionLabel>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '4px 16px' }}>

                    {/* Size */}
                    {size && (
                        <InfoRow icon="📏" label="Size">
                            <InfoChip label={size} color={SIZE_COLORS[size] || '#9e9e9e'} textColor="white" />
                        </InfoRow>
                    )}

                    {/* Weight */}
                    {weight && (
                        <InfoRow icon="⚖️" label="Weight">
                            <InfoChip label={weight} color={WEIGHT_COLORS[weight] || '#bdbdbd'} textColor="white" />
                        </InfoRow>
                    )}

                    {/* EXP Drop — from the GM Guide's alphabetical Capture Rate/EXP Drop list (pp.20-27) */}
                    {expDrop != null && (
                        <InfoRow icon="⭐" label="EXP Drop">
                            <InfoChip label={expDrop} color="rgba(245,166,35,0.15)" />
                        </InfoRow>
                    )}

                    {/* Gender Ratio */}
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '6px' }}>
                        <span style={{ fontSize: '12px', width: '16px', flexShrink: 0, marginTop: '1px' }}>⚥</span>
                        <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', flexShrink: 0, minWidth: '64px', marginTop: '2px' }}>Gender</span>
                        <GenderBar genderRatio={genderRatio} />
                    </div>

                    {/* Egg Groups */}
                    {eggGroups?.length > 0 && (
                        <InfoRow icon="🥚" label="Egg Groups">
                            {eggGroups.map(g => <InfoChip key={g} label={g} color="rgba(255,193,7,0.15)" />)}
                        </InfoRow>
                    )}

                    {/* Diet */}
                    {diet?.length > 0 && (
                        <InfoRow icon="🍃" label="Diet">
                            {diet.map(d => <InfoChip key={d} label={d} color="rgba(76,175,80,0.15)" />)}
                        </InfoRow>
                    )}

                    {/* Habitat */}
                    {habitat?.length > 0 && (
                        <InfoRow icon="🗺️" label="Habitat">
                            {habitat.map(h => <InfoChip key={h} label={h} color="rgba(33,150,243,0.15)" />)}
                        </InfoRow>
                    )}
                </div>
            </DetailSection>
            )}

            {/* Stats */}
            <DetailSection>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <SectionLabel>Base Stats</SectionLabel>
                    <span style={{
                        fontSize: '12px', fontWeight: 700, color: accentTextColor,
                        background: accentColor, padding: '2px 8px', borderRadius: '8px'
                    }}>BST {bst}</span>
                </div>
                {STAT_KEYS.map((key, i) => (
                    <StatBar key={key} label={STAT_LABELS[i]} statKey={key} value={baseStats[key] || 0} />
                ))}
            </DetailSection>

            {/* Mega Forms */}
            {megaForms?.length > 0 && (
                <DetailSection>
                    <SectionLabel>✨ Mega Forms</SectionLabel>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {megaForms.map((form, i) => {
                            const megaBst = STAT_KEYS.reduce((sum, k) => sum + ((baseStats[k] || 0) + (form.statBoosts?.[k] || 0)), 0);
                            const megaSprite = getMegaSprite(species, form);
                            const megaAccent = form.types?.[0] ? getTypeColor(form.types[0]) : accentColor;
                            return (
                                <div key={i} style={{ borderRadius: '8px', border: `1px solid var(--border-light)`, borderTop: `3px solid ${megaAccent}`, padding: '10px', background: 'var(--bg-light)' }}>
                                    {/* Header row */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                                        {megaSprite && (
                                            <img src={megaSprite} alt={`${species.species} ${form.name}`}
                                                style={{ width: '88px', height: '88px', imageRendering: 'pixelated', objectFit: 'contain', flexShrink: 0 }}
                                                onError={e => { e.target.style.display = 'none'; }}
                                            />
                                        )}
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '4px' }}>
                                                {species.species} {form.name}
                                            </div>
                                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
                                                {form.types?.map(t => <TypeChip key={t} type={t} />)}
                                                {form.ability && <Chip label={form.ability} onClick={() => openAbility(form.ability)} />}
                                                <span style={{ fontSize: '11px', fontWeight: 700, color: getContrastTextColor(megaAccent), background: megaAccent, padding: '1px 6px', borderRadius: '8px', marginLeft: 'auto' }}>BST {megaBst}</span>
                                            </div>
                                        </div>
                                    </div>
                                    {/* Stat boosts */}
                                    {form.statBoosts && (
                                        <div className="mega-stat-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '4px', marginTop: '4px' }}>
                                            {STAT_KEYS.map((k, ki) => {
                                                const base = baseStats[k] || 0;
                                                const boost = form.statBoosts[k] || 0;
                                                const total = base + boost;
                                                return (
                                                    <div key={k} style={{ textAlign: 'center' }}>
                                                        <div style={{ fontSize: '11px', fontWeight: 700, color: STAT_COLORS[k] }}>{STAT_LABELS[ki]}</div>
                                                        <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)' }}>{total}</div>
                                                        {boost !== 0 && (
                                                            <div style={{ fontSize: '11px', fontWeight: 700, color: boost > 0 ? 'var(--color-success-text, #4caf50)' : 'var(--color-danger-text, #ef5350)' }}>
                                                                {boost > 0 ? `+${boost}` : boost}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </DetailSection>
            )}

            {/* Abilities */}
            {hasAbilities && (
                <DetailSection>
                    <SectionLabel>Abilities</SectionLabel>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {abilities.basic?.length > 0 && (
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '3px', minWidth: '52px', flexShrink: 0 }}>Basic</span>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                    {abilities.basic.map(a => <Chip key={a} label={a} onClick={() => openAbility(a)} />)}
                                </div>
                            </div>
                        )}
                        {abilities.adv?.length > 0 && (
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '3px', minWidth: '52px', flexShrink: 0 }}>Adv</span>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                    {abilities.adv.map(a => <Chip key={a} label={a} onClick={() => openAbility(a)} />)}
                                </div>
                            </div>
                        )}
                        {abilities.high?.length > 0 && (
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '3px', minWidth: '52px', flexShrink: 0 }}>Hidden</span>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                    {abilities.high.map(a => <Chip key={a} accent label={a} onClick={() => openAbility(a)} />)}
                                </div>
                            </div>
                        )}
                    </div>
                </DetailSection>
            )}

            {/* Skills */}
            {hasSkills && (
                <DetailSection>
                    <SectionLabel>Skills</SectionLabel>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                        {Object.entries(skills).map(([name, value]) => {
                            const label = name.charAt(0).toUpperCase() + name.slice(1);
                            const isFlag = value === true;
                            return (
                                <span
                                    key={name}
                                    onClick={() => openSkill(label, value)}
                                    role="button" tabIndex={0}
                                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSkill(label, value); } }}
                                    style={{
                                        display: 'inline-flex', alignItems: 'center', gap: '4px',
                                        padding: '3px 9px', borderRadius: '10px', fontSize: '12px', fontWeight: 600,
                                        background: isFlag ? 'rgba(245,166,35,0.15)' : 'var(--poke-gray)',
                                        border: `1px solid ${isFlag ? 'rgba(245,166,35,0.4)' : 'var(--border-light)'}`,
                                        color: isFlag ? 'var(--poke-orange-dark)' : 'var(--text-primary)',
                                        cursor: 'pointer'
                                    }}
                                >
                                    {label}
                                    {!isFlag && (
                                        <span style={{
                                            fontWeight: 700, fontSize: '12px',
                                            color: 'var(--poke-orange-dark)'
                                        }}>{value}</span>
                                    )}
                                </span>
                            );
                        })}
                    </div>
                </DetailSection>
            )}

            {/* Level-up Moves */}
            {hasLvMoves && (
                <DetailSection>
                    <SectionLabel>Level-up Moves</SectionLabel>
                    <div style={{
                        border: '1px solid var(--border-light)', borderRadius: '6px',
                        background: 'var(--poke-white)'
                    }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                            <thead>
                                <tr style={{ background: 'var(--bg-section)' }}>
                                    <th style={{ padding: '5px 8px', textAlign: 'right', color: 'var(--text-muted)', fontWeight: 700, borderBottom: '1px solid var(--border-light)', width: '36px' }}>Lv</th>
                                    <th style={{ padding: '5px 8px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 700, borderBottom: '1px solid var(--border-light)' }}>Move</th>
                                    <th className="lv-moves-type-col" style={{ padding: '5px 8px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 700, borderBottom: '1px solid var(--border-light)' }}>Type</th>
                                </tr>
                            </thead>
                            <tbody>
                                {levelUpMoves.map((move, i) => {
                                    const name = move.name || moveName(move);
                                    return (
                                    <tr key={i} style={{
                                        borderBottom: i < levelUpMoves.length - 1 ? '1px solid var(--border-light)' : 'none',
                                        background: i % 2 === 0 ? 'transparent' : 'var(--bg-light)'
                                    }}>
                                        <td style={{ padding: '5px 8px', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'right' }}>
                                            {move.level ?? '—'}
                                        </td>
                                        <td style={{ padding: '5px 8px' }}>
                                            <span
                                                onClick={() => openMove(name, { type: move.type })}
                                                role="button" tabIndex={0}
                                                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMove(name, { type: move.type }); } }}
                                                style={{ color: 'var(--color-purple)', fontWeight: 500, cursor: 'pointer' }}
                                            >{name}</span>
                                        </td>
                                        <td className="lv-moves-type-col" style={{ padding: '5px 8px' }}>
                                            {move.type && <TypeChip type={move.type} />}
                                        </td>
                                    </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </DetailSection>
            )}

            {/* Egg & Tutor Moves */}
            {(hasEggMoves || hasTutor) && (
                <DetailSection>
                    {hasEggMoves && (
                        <div style={{ marginBottom: hasTutor ? '10px' : 0 }}>
                            <SectionLabel>Egg Moves</SectionLabel>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                {eggMoves.map((m, i) => <Chip key={i} label={moveName(m)} onClick={() => openMove(moveName(m))} />)}
                            </div>
                        </div>
                    )}
                    {hasTutor && (
                        <div>
                            <SectionLabel>Tutor Moves</SectionLabel>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                {tutorMoves.map((m, i) => <Chip key={i} label={moveName(m)} onClick={() => openMove(moveName(m))} />)}
                            </div>
                        </div>
                    )}
                </DetailSection>
            )}

            {/* Evolution */}
            {hasEvo && (
                <DetailSection last={!regionalForms?.length}>
                    <SectionLabel>Evolution</SectionLabel>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {evolvedFrom && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '13px', color: accentColor, fontWeight: 700 }}>←</span>
                                <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600 }}>from</span>
                                <Chip label={typeof evolvedFrom === 'string' ? evolvedFrom : (evolvedFrom.species || evolvedFrom.name || String(evolvedFrom))} />
                            </div>
                        )}
                        {evolutions?.length > 0 && evolutions.map((evo, i) => {
                            // Real evolution entries use "to"/"method" (e.g. { to: "Vileplume",
                            // method: "Leaf Stone" }) — confirmed against the live pokedex data.
                            // The old "into"/"condition" lookup never matched, so this always
                            // fell through to the "?" placeholder.
                            const intoName = typeof evo.to === 'string' ? evo.to : (evo.to?.species || evo.to?.name) || evo.species || evo.name || '?';
                            return (
                                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                    <span style={{ fontSize: '13px', color: accentColor, fontWeight: 700 }}>→</span>
                                    <Chip label={intoName} />
                                    {evo.level && <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Lv. {evo.level}</span>}
                                    {evo.method && <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>— {evo.method}</span>}
                                </div>
                            );
                        })}
                    </div>
                </DetailSection>
            )}
            {/* Regional Forms */}
            {regionalForms?.length > 0 && (
                <DetailSection last>
                    <SectionLabel>🗺️ Regional Forms</SectionLabel>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {regionalForms.map((form, i) => {
                            const formBst = STAT_KEYS.reduce((sum, k) => sum + (form.baseStats?.[k] || 0), 0);
                            const formSprite = getPokemonSprite({ species: species.species, regionalForm: form.name });
                            const formAccent = form.types?.[0] ? getTypeColor(form.types[0]) : accentColor;
                            const hasFormAbilities = form.abilities?.basic?.length > 0 || form.abilities?.adv?.length > 0 || form.abilities?.high?.length > 0;
                            const formMoves = form.levelUpMoves || [];
                            const hasFormEgg = form.eggMoves?.length > 0;
                            const hasFormTutor = form.tutorMoves?.length > 0;
                            return (
                                <div key={i} style={{ borderRadius: '8px', border: `1px solid var(--border-light)`, borderTop: `3px solid ${formAccent}`, padding: '10px', background: 'var(--bg-light)' }}>
                                    {/* Header */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                                        {formSprite && (
                                            <img src={formSprite} alt={`${form.name} ${species.species}`}
                                                style={{ width: '88px', height: '88px', imageRendering: 'pixelated', objectFit: 'contain', flexShrink: 0 }}
                                                onError={e => { e.target.style.display = 'none'; }}
                                            />
                                        )}
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '4px' }}>{form.name} {species.species}</div>
                                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
                                                {form.types?.map(t => <TypeChip key={t} type={t} />)}
                                                <span style={{ fontSize: '11px', fontWeight: 700, color: getContrastTextColor(formAccent), background: formAccent, padding: '1px 6px', borderRadius: '8px', marginLeft: 'auto' }}>BST {formBst}</span>
                                            </div>
                                        </div>
                                    </div>
                                    {/* Base Stats */}
                                    {form.baseStats && STAT_KEYS.map((k, ki) => (
                                        <StatBar key={k} label={STAT_LABELS[ki]} statKey={k} value={form.baseStats[k] || 0} />
                                    ))}
                                    {/* Abilities */}
                                    {hasFormAbilities && (
                                        <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '2px' }}>Abilities</div>
                                            {form.abilities?.basic?.length > 0 && (
                                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', flexWrap: 'wrap' }}>
                                                    <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '3px', minWidth: '52px', flexShrink: 0 }}>Basic</span>
                                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                                        {form.abilities.basic.map(a => <Chip key={a} label={a} onClick={() => openAbility(a)} />)}
                                                    </div>
                                                </div>
                                            )}
                                            {form.abilities?.adv?.length > 0 && (
                                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', flexWrap: 'wrap' }}>
                                                    <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '3px', minWidth: '52px', flexShrink: 0 }}>Adv</span>
                                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                                        {form.abilities.adv.map(a => <Chip key={a} label={a} onClick={() => openAbility(a)} />)}
                                                    </div>
                                                </div>
                                            )}
                                            {form.abilities?.high?.length > 0 && (
                                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', flexWrap: 'wrap' }}>
                                                    <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '3px', minWidth: '52px', flexShrink: 0 }}>Hidden</span>
                                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                                        {form.abilities.high.map(a => <Chip key={a} accent label={a} onClick={() => openAbility(a)} />)}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    {/* Level-up moves */}
                                    {formMoves.length > 0 && (
                                        <div style={{ marginTop: '8px' }}>
                                            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '5px' }}>Level-up Moves</div>
                                            <div style={{ border: '1px solid var(--border-light)', borderRadius: '6px', background: 'var(--poke-white)' }}>
                                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                                                    <thead>
                                                        <tr style={{ background: 'var(--bg-section)' }}>
                                                            <th style={{ padding: '4px 8px', textAlign: 'right', color: 'var(--text-muted)', fontWeight: 700, borderBottom: '1px solid var(--border-light)', width: '32px' }}>Lv</th>
                                                            <th style={{ padding: '4px 8px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 700, borderBottom: '1px solid var(--border-light)' }}>Move</th>
                                                            <th className="lv-moves-type-col" style={{ padding: '4px 8px', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 700, borderBottom: '1px solid var(--border-light)' }}>Type</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {formMoves.map((move, mi) => {
                                                            const formMoveName = move.name || move.move || String(move);
                                                            return (
                                                            <tr key={mi} style={{ borderBottom: mi < formMoves.length - 1 ? '1px solid var(--border-light)' : 'none', background: mi % 2 === 0 ? 'transparent' : 'var(--bg-light)' }}>
                                                                <td style={{ padding: '4px 8px', color: 'var(--text-muted)', fontWeight: 600, textAlign: 'right' }}>{move.level ?? '—'}</td>
                                                                <td style={{ padding: '4px 8px' }}>
                                                                    <span
                                                                        onClick={() => openMove(formMoveName, { type: move.type })}
                                                                        role="button" tabIndex={0}
                                                                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMove(formMoveName, { type: move.type }); } }}
                                                                        style={{ color: 'var(--color-purple)', cursor: 'pointer' }}
                                                                    >{formMoveName}</span>
                                                                </td>
                                                                <td className="lv-moves-type-col" style={{ padding: '4px 8px' }}>{move.type && <TypeChip type={move.type} />}</td>
                                                            </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}
                                    {/* Egg & Tutor moves */}
                                    {(hasFormEgg || hasFormTutor) && (
                                        <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                            {hasFormEgg && (
                                                <div>
                                                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Egg Moves</div>
                                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                                        {form.eggMoves.map((m, mi) => { const n = typeof m === 'string' ? m : m?.name || String(m); return <Chip key={mi} label={n} onClick={() => openMove(n)} />; })}
                                                    </div>
                                                </div>
                                            )}
                                            {hasFormTutor && (
                                                <div>
                                                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '4px' }}>Tutor Moves</div>
                                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                                        {form.tutorMoves.map((m, mi) => { const n = typeof m === 'string' ? m : m?.name || String(m); return <Chip key={mi} label={n} onClick={() => openMove(n)} />; })}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </DetailSection>
            )}
        </div>
    );
};

// ── Shared input/select style ─────────────────────────────────

const inputStyle = {
    padding: '7px 10px', borderRadius: '8px',
    border: '1px solid var(--border-medium)',
    background: 'var(--input-bg)', fontSize: '13px',
    color: 'var(--text-primary)', outline: 'none',
    boxSizing: 'border-box', width: '100%'
};

// ── Memoized row ─────────────────────────────────────────────
// Extracted so only the row whose isExpanded changes actually re-renders.

const PokedexRow = memo(({ species, isExpanded, onRowClick, evolvedFromMap, allSpecies }) => {
    const spriteUrl = getPokemonDisplayImage(species);
    const bst      = getBST(species);

    if (isExpanded) {
        return (
            <div className="detail-tile" style={{ gridColumn: '1 / -1', minWidth: 0, alignItems: 'stretch', textAlign: 'left', padding: 0, cursor: 'default', borderLeft: `4px solid ${getTypeColor(species.types?.[0])}` }}>
                <button
                    onClick={onRowClick}
                    aria-label={`${species.species} — click to collapse`}
                    aria-expanded={true}
                    className="pokedex-list-row"
                    style={{
                        width: '100%', display: 'flex', alignItems: 'center', gap: '10px',
                        padding: '10px 12px', border: 'none', cursor: 'pointer',
                        textAlign: 'left', color: 'var(--text-primary)',
                        background: 'var(--bg-section)', borderRadius: '12px 12px 0 0'
                    }}
                >
                    <div style={{ width: '40px', height: '40px', flexShrink: 0, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <div style={{ position: 'absolute', inset: 0, borderRadius: '8px', background: 'var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', color: 'var(--text-muted)', opacity: 0.4 }}>◌</div>
                        {spriteUrl && (
                            <img
                                src={spriteUrl}
                                alt={species.species}
                                style={{ width: '40px', height: '40px', imageRendering: 'pixelated', objectFit: 'contain', position: 'relative', zIndex: 1 }}
                                onError={e => { e.target.style.display = 'none'; }}
                            />
                        )}
                    </div>
                    <span className="pokedex-row-id" style={{ fontSize: '12px', color: typeof species.id === 'number' ? 'var(--text-muted)' : 'var(--color-purple)', fontWeight: 600, width: '34px', flexShrink: 0, textAlign: 'right' }}>
                        {typeof species.id === 'number' ? `#${species.id}` : 'Custom'}
                    </span>
                    <span style={{ fontWeight: 700, fontSize: '14px', flex: 1, minWidth: '48px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {species.species}
                    </span>
                    <DualTypeDisplay types={species.types} />
                    <span
                        className="pokedex-bst"
                        title="Base Stat Total"
                        style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600, flexShrink: 0, minWidth: '44px', textAlign: 'right' }}
                    >
                        {bst} BST
                    </span>
                    <svg
                        width="13" height="13" viewBox="0 0 24 24"
                        fill="none" stroke="currentColor" strokeWidth="2.5"
                        style={{ flexShrink: 0, color: 'var(--text-muted)', transform: 'rotate(90deg)', transition: 'transform 0.2s' }}
                    >
                        <polyline points="9 18 15 12 9 6" />
                    </svg>
                </button>
                <SpeciesDetail species={species} evolvedFromMap={evolvedFromMap} allSpecies={allSpecies} />
            </div>
        );
    }

    return (
        <button
            onClick={onRowClick}
            className="detail-tile pokedex-list-row"
            aria-label={`${species.species} — click to expand`}
            aria-expanded={false}
            style={{
                borderLeft: `4px solid ${getTypeColor(species.types?.[0])}`,
                width: '100%', display: 'flex', flexDirection: 'row', alignItems: 'center',
                justifyContent: 'flex-start', textAlign: 'left', gap: '10px', padding: '8px 12px',
            }}
        >
            <div style={{ width: '40px', height: '40px', flexShrink: 0, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ position: 'absolute', inset: 0, borderRadius: '8px', background: 'var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', color: 'var(--text-muted)', opacity: 0.4 }}>◌</div>
                {spriteUrl && (
                    <img
                        src={spriteUrl}
                        alt={species.species}
                        loading="lazy"
                        style={{ width: '40px', height: '40px', imageRendering: 'pixelated', objectFit: 'contain', position: 'relative', zIndex: 1 }}
                        onError={e => { e.target.style.display = 'none'; }}
                    />
                )}
                <div style={{ display: 'flex', gap: '2px', position: 'absolute', top: '-2px', right: '-6px' }}>
                    {species.megaForms?.length > 0 && (
                        <span title={`${species.megaForms.length} Mega Form${species.megaForms.length > 1 ? 's' : ''}`} style={{ fontSize: '9px', fontWeight: 700, padding: '0 3px', borderRadius: '3px', background: 'rgba(102,126,234,0.2)', color: 'var(--color-purple)', border: '1px solid rgba(102,126,234,0.4)' }}>M</span>
                    )}
                    {species.regionalForms?.length > 0 && (
                        <span title={`${species.regionalForms.length} Regional Form${species.regionalForms.length > 1 ? 's' : ''}`} style={{ fontSize: '9px', fontWeight: 700, padding: '0 3px', borderRadius: '3px', background: 'rgba(255,152,0,0.2)', color: 'var(--poke-orange-dark, #e65100)', border: '1px solid rgba(255,152,0,0.4)' }}>R</span>
                    )}
                </div>
            </div>
            <span className="pokedex-row-id" style={{ fontSize: '12px', color: typeof species.id === 'number' ? 'var(--text-muted)' : 'var(--color-purple)', fontWeight: 600, width: '34px', flexShrink: 0, textAlign: 'right' }}>
                {typeof species.id === 'number' ? `#${species.id}` : 'Custom'}
            </span>
            <span style={{ fontWeight: 700, fontSize: '14px', flex: 1, minWidth: '48px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {species.species}
            </span>
            <DualTypeDisplay types={species.types} />
            <span
                className="pokedex-bst"
                title="Base Stat Total"
                style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600, flexShrink: 0, minWidth: '44px', textAlign: 'right' }}
            >
                {bst} BST
            </span>
        </button>
    );
});

// Sprite-forward grid tile — bigger sprite, name + type pills, BST badge.
// A casual "browse species" view, as an alternative to the list's denser rows.
const PokedexGridTile = memo(({ species, onClick }) => {
    const spriteUrl = getPokemonDisplayImage(species);
    const bst = getBST(species);
    return (
        <button
            onClick={onClick}
            className="detail-tile"
            aria-label={`${species.species} — click to view details`}
            aria-expanded={false}
            style={{ padding: '12px 8px' }}
        >
            <div style={{ width: '64px', height: '64px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {spriteUrl ? (
                    <img
                        src={spriteUrl}
                        alt={species.species}
                        loading="lazy"
                        style={{ width: '64px', height: '64px', imageRendering: 'pixelated', objectFit: 'contain' }}
                        onError={e => { e.target.style.display = 'none'; }}
                    />
                ) : (
                    <span style={{ fontSize: '28px', opacity: 0.35 }}>◌</span>
                )}
            </div>
            <span style={{ fontWeight: 700, fontSize: '13px', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {species.species}
            </span>
            <DualTypeDisplay types={species.types} />
            <span className="pokedex-bst" title="Base Stat Total" style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>
                {bst} BST
            </span>
        </button>
    );
});

// ── Main component ────────────────────────────────────────────

const PokedexSection = () => {
    const { pokedex, customSpecies, pokedexLoading } = usePokedex();
    const { pokedexJumpTarget, setPokedexJumpTarget } = useUI();

    const [search,       setSearch]       = useState('');
    const [typeFilter,   setTypeFilter]   = useState('');
    const [type2Filter,  setType2Filter]  = useState('');
    const [abilitySearch,setAbilitySearch]= useState('');
    const [sortKey,      setSortKey]      = useState('id');
    const [sortDir,      setSortDir]      = useState('asc');
    const [expandedId,   setExpandedId]   = useState(null);
    const [page,         setPage]         = useState(0);
    const [viewMode,     setViewMode]     = useState('list'); // 'list' | 'grid'
    const listRef = useRef(null);

    const PAGE_SIZE = 50;

    const allSpecies = useMemo(() =>
        [...(pokedex || []), ...(customSpecies || [])],
        [pokedex, customSpecies]
    );

    // The pokedex data never populates a species' own "evolved from" field — each species
    // only lists what it evolves INTO (evolutions[].to). Derive the reverse mapping once so
    // the detail view can still show "← from X" instead of omitting it for every species.
    const evolvedFromMap = useMemo(() => {
        const map = new Map();
        allSpecies.forEach(s => {
            (s.evolutions || []).forEach(evo => {
                const targetName = typeof evo.to === 'string' ? evo.to : (evo.to?.species || evo.to?.name);
                if (targetName) map.set(targetName, s.species);
            });
        });
        return map;
    }, [allSpecies]);

    const filtered = useMemo(() => {
        const searchTrimmed = search.trim();
        const nameLower    = search.toLowerCase();
        const abilityLower = abilitySearch.toLowerCase();
        // A purely-numeric search (e.g. "150") matches by Pokédex number instead of name —
        // the row list and sort options both surface # prominently, so this was a gap.
        const searchIsId   = /^\d+$/.test(searchTrimmed);

        return allSpecies
            .filter(s => {
                if (search) {
                    const matchesName = s.species?.toLowerCase().includes(nameLower);
                    const matchesId   = searchIsId && String(s.id) === searchTrimmed;
                    if (!matchesName && !matchesId) return false;
                }
                if (typeFilter && !s.types?.includes(typeFilter)) return false;
                if (type2Filter && !s.types?.includes(type2Filter)) return false;
                if (abilitySearch) {
                    const allAbilities = [
                        ...(s.abilities?.basic || []),
                        ...(s.abilities?.adv   || []),
                        ...(s.abilities?.high  || []),
                    ];
                    if (!allAbilities.some(a => a.toLowerCase().includes(abilityLower))) return false;
                }
                return true;
            })
            .sort((a, b) => {
                let va, vb;
                if (sortKey === 'id') {
                    // Custom species get a string id ("custom-<timestamp>"), not a real
                    // dex number — comparing that against a numeric id produced NaN and
                    // undefined ordering. Pin non-numeric ids to the end regardless of
                    // sort direction instead of interleaving them unpredictably.
                    const aIsNum = typeof a.id === 'number';
                    const bIsNum = typeof b.id === 'number';
                    if (aIsNum !== bIsNum) return aIsNum ? -1 : 1;
                    va = aIsNum ? a.id : 0;
                    vb = bIsNum ? b.id : 0;
                }
                else if (sortKey === 'name') { va = a.species || ''; vb = b.species || ''; }
                else if (sortKey === 'bst') { va = getBST(a);     vb = getBST(b); }
                else { va = a.baseStats?.[sortKey] || 0; vb = b.baseStats?.[sortKey] || 0; }
                const cmp = typeof va === 'string' ? va.localeCompare(vb) : va - vb;
                return sortDir === 'asc' ? cmp : -cmp;
            });
    }, [allSpecies, search, typeFilter, type2Filter, abilitySearch, sortKey, sortDir]);

    const handleSort = (key) => {
        setPage(0);
        if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
        else { setSortKey(key); setSortDir(key === 'name' || key === 'id' ? 'asc' : 'desc'); }
    };

    const hasFilters = search || typeFilter || type2Filter || abilitySearch;
    const isSorted   = sortKey !== 'id' || sortDir !== 'asc';

    const resetAll = () => {
        setSearch(''); setTypeFilter(''); setType2Filter('');
        setAbilitySearch(''); setSortKey('id'); setSortDir('asc'); setPage(0);
    };

    // Reset page when filters change
    const prevFiltersRef = React.useRef({ search, typeFilter, type2Filter, abilitySearch });
    if (
        prevFiltersRef.current.search       !== search       ||
        prevFiltersRef.current.typeFilter   !== typeFilter   ||
        prevFiltersRef.current.type2Filter  !== type2Filter  ||
        prevFiltersRef.current.abilitySearch !== abilitySearch
    ) {
        prevFiltersRef.current = { search, typeFilter, type2Filter, abilitySearch };
        if (page !== 0) setPage(0);
    }

    const handleRowClick = useCallback((id) => setExpandedId(prev => prev === id ? null : id), []);

    // Jump to and expand a species requested from elsewhere in the app (e.g. a
    // "View in Pokédex" link on a team Pokémon's card) — see UIContext's pokedexJumpTarget.
    useEffect(() => {
        if (!pokedexJumpTarget || !allSpecies.length) return;
        const match = allSpecies.find(s => s.species?.toLowerCase() === pokedexJumpTarget.toLowerCase());
        if (match) {
            setSearch(pokedexJumpTarget);
            setExpandedId(match.id ?? match.species);
            setPage(0);
            listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        setPokedexJumpTarget(null);
    }, [pokedexJumpTarget, allSpecies, setPokedexJumpTarget]);

    if (pokedexLoading) {
        return (
            <div style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--text-muted)', fontSize: '14px' }}>
                Loading Pokédex…
            </div>
        );
    }

    return (
        <div>
            {/* ── Filter row ── */}
            <div className="pokedex-filter-row" style={{ display: 'flex', gap: '6px', marginBottom: '6px', flexWrap: 'wrap' }}>
                {/* Name search */}
                <div style={{ flex: '2 1 160px', position: 'relative', minWidth: '140px' }}>
                    <input
                        type="text"
                        placeholder="Search species or #…"
                        aria-label="Search species by name or Pokédex number"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        style={{ ...inputStyle, paddingRight: search ? '28px' : '10px' }}
                    />
                    {search && (
                        <button
                            onClick={() => setSearch('')}
                            aria-label="Clear search"
                            style={{ position: 'absolute', right: '7px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: '15px', lineHeight: 1, padding: '2px' }}
                        >×</button>
                    )}
                </div>

                {/* Type 1 */}
                <div style={{ flex: '1 1 110px', minWidth: '100px' }}>
                    <select
                        value={typeFilter}
                        aria-label="Filter by primary type"
                        onChange={e => {
                            const newType = e.target.value;
                            setTypeFilter(newType);
                            // Type 2 only makes sense alongside a primary type — clear it if
                            // Type 1 is cleared, or if it now duplicates the new Type 1 value.
                            if (!newType || newType === type2Filter) setType2Filter('');
                        }}
                        style={{
                            ...inputStyle,
                            background: typeFilter ? getTypeColor(typeFilter) : 'var(--input-bg)',
                            color: typeFilter ? getContrastTextColor(getTypeColor(typeFilter)) : 'var(--text-primary)',
                            fontWeight: typeFilter ? 700 : undefined,
                            border: typeFilter ? `1px solid ${getTypeColor(typeFilter)}` : '1px solid var(--input-border)',
                        }}
                    >
                        <option value="">All Types</option>
                        {POKEMON_TYPES.map(t => <option key={t} value={t}>{getTypeIcon(t)} {t}</option>)}
                    </select>
                </div>

                {/* Type 2 — disabled until Type 1 is set, since "2nd Type" alone was
                    functionally identical to using Type 1 alone (both just filter for
                    species that include that type anywhere), which was confusing. */}
                <div style={{ flex: '1 1 110px', minWidth: '100px' }}>
                    <select
                        value={type2Filter}
                        aria-label="Filter by secondary type"
                        disabled={!typeFilter}
                        title={!typeFilter ? 'Select a primary type first' : undefined}
                        onChange={e => setType2Filter(e.target.value)}
                        style={{
                            ...inputStyle,
                            background: type2Filter ? getTypeColor(type2Filter) : 'var(--input-bg)',
                            color: type2Filter ? getContrastTextColor(getTypeColor(type2Filter)) : 'var(--text-primary)',
                            fontWeight: type2Filter ? 700 : undefined,
                            border: type2Filter ? `1px solid ${getTypeColor(type2Filter)}` : '1px solid var(--input-border)',
                            opacity: typeFilter ? 1 : 0.6,
                            cursor: typeFilter ? 'pointer' : 'not-allowed',
                        }}
                    >
                        <option value="">{typeFilter ? '2nd Type' : 'Select Type 1 first'}</option>
                        {POKEMON_TYPES.filter(t => t !== typeFilter).map(t => <option key={t} value={t}>{getTypeIcon(t)} {t}</option>)}
                    </select>
                </div>

                {/* Ability search */}
                <div style={{ flex: '1 1 130px', position: 'relative', minWidth: '120px' }}>
                    <input
                        type="text"
                        placeholder="Ability…"
                        aria-label="Filter by ability"
                        value={abilitySearch}
                        onChange={e => setAbilitySearch(e.target.value)}
                        style={{ ...inputStyle, paddingRight: abilitySearch ? '28px' : '10px' }}
                    />
                    {abilitySearch && (
                        <button
                            onClick={() => setAbilitySearch('')}
                            aria-label="Clear ability filter"
                            style={{ position: 'absolute', right: '7px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: '15px', lineHeight: 1, padding: '2px' }}
                        >×</button>
                    )}
                </div>

                {/* Reset button — only shown when something is active */}
                {(hasFilters || isSorted) && (
                    <button
                        onClick={resetAll}
                        title="Reset all filters and sort"
                        className="pokedex-filter-reset"
                        style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid var(--border-medium)', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '12px', whiteSpace: 'nowrap', flexShrink: 0 }}
                    >
                        ↺ Reset
                    </button>
                )}
            </div>

            {/* ── Sort row — full (desktop) ── */}
            <div className="pokedex-sort-full" style={{ display: 'flex', gap: '4px', marginBottom: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600, marginRight: '2px', flexShrink: 0 }}>Sort:</span>
                {SORT_OPTIONS.map(opt => {
                    const isActive = sortKey === opt.key;
                    return (
                        <button
                            key={opt.key}
                            onClick={() => handleSort(opt.key)}
                            title={`Sort by ${opt.label}`}
                            aria-pressed={isActive}
                            aria-label={`Sort by ${opt.label}${isActive ? `, currently ${sortDir === 'asc' ? 'ascending' : 'descending'}` : ''}`}
                            style={{
                                padding: '4px 9px', borderRadius: '6px', fontSize: '12px', fontWeight: isActive ? 700 : 500,
                                border: isActive ? '1.5px solid var(--poke-orange)' : '1px solid var(--border-light)',
                                background: isActive ? 'rgba(245,166,35,0.12)' : 'var(--poke-gray)',
                                color: isActive ? 'var(--poke-orange-dark)' : 'var(--text-secondary)',
                                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px',
                                transition: 'all 0.15s'
                            }}
                        >
                            {opt.label}
                            {isActive && (
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" style={{ flexShrink: 0, transition: 'transform 0.15s', transform: sortDir === 'asc' ? 'rotate(-90deg)' : 'rotate(90deg)' }}>
                                    <polyline points="9 18 15 12 9 6" />
                                </svg>
                            )}
                        </button>
                    );
                })}
            </div>

            {/* ── Sort row — compact (mobile) ── */}
            <div className="pokedex-sort-mobile" style={{ display: 'none', gap: '6px', marginBottom: '8px', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600, flexShrink: 0 }}>Sort:</span>
                <select
                    value={sortKey}
                    aria-label="Sort species by"
                    onChange={e => { setPage(0); setSortKey(e.target.value); setSortDir(e.target.value === 'name' || e.target.value === 'id' ? 'asc' : 'desc'); }}
                    style={{ flex: 1, padding: '6px 8px', borderRadius: '8px', border: '1px solid var(--input-border)', background: 'var(--input-bg)', color: 'var(--text-primary)', fontSize: '13px' }}
                >
                    {SORT_OPTIONS.map(opt => <option key={opt.key} value={opt.key}>{opt.label}</option>)}
                </select>
                <button
                    onClick={() => { setPage(0); setSortDir(d => d === 'asc' ? 'desc' : 'asc'); }}
                    title="Toggle sort direction"
                    aria-label={`Sort direction: currently ${sortDir === 'asc' ? 'ascending' : 'descending'}, click to toggle`}
                    // var(--poke-orange-dark) only measures ~2.1:1 on this pale tint — same
                    // "brand orange isn't dark enough for text" issue fixed elsewhere; use
                    // the dedicated text-safe variable instead.
                    style={{ padding: '6px 10px', borderRadius: '8px', border: '1.5px solid var(--poke-orange)', background: 'rgba(245,166,35,0.12)', color: 'var(--poke-orange-text)', fontWeight: 700, fontSize: '12px', cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" style={{ transition: 'transform 0.15s', transform: sortDir === 'asc' ? 'rotate(-90deg)' : 'rotate(90deg)' }}>
                        <polyline points="9 18 15 12 9 6" />
                    </svg>
                    {sortDir === 'asc' ? 'Asc' : 'Desc'}
                </button>
            </div>

            {/* ── Count + pagination info ── */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '4px' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    {filtered.length === allSpecies.length
                        ? `${allSpecies.length} species`
                        : `${filtered.length} of ${allSpecies.length} species`}
                    {type2Filter && typeFilter && typeFilter !== type2Filter && (
                        <span style={{ marginLeft: '6px', opacity: 0.75 }}>
                            ({typeFilter} + {type2Filter} dual-type)
                        </span>
                    )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {filtered.length > PAGE_SIZE && (
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filtered.length)} / {filtered.length}
                        </div>
                    )}
                    {/* List/Grid toggle — grid is a sprite-forward "browse" view closer to
                        how official Pokédex apps present species; list keeps the denser,
                        spreadsheet-like layout for comparing many stats at once. */}
                    <div style={{ display: 'flex', borderRadius: '6px', border: '1px solid var(--border-medium)', overflow: 'hidden', flexShrink: 0 }}>
                        <button
                            onClick={() => setViewMode('list')}
                            aria-pressed={viewMode === 'list'}
                            title="List view"
                            style={{ padding: '4px 8px', border: 'none', cursor: 'pointer', fontSize: '13px', background: viewMode === 'list' ? 'var(--color-purple)' : 'var(--surface-bg)', color: viewMode === 'list' ? 'white' : 'var(--text-muted)' }}
                        >☰</button>
                        <button
                            onClick={() => setViewMode('grid')}
                            aria-pressed={viewMode === 'grid'}
                            title="Sprite grid view"
                            style={{ padding: '4px 8px', border: 'none', cursor: 'pointer', fontSize: '13px', background: viewMode === 'grid' ? 'var(--color-purple)' : 'var(--surface-bg)', color: viewMode === 'grid' ? 'white' : 'var(--text-muted)' }}
                        >▦</button>
                    </div>
                </div>
            </div>

            {/* ── Species List ── */}
            <div ref={listRef} className={viewMode === 'grid' ? 'detail-tile-grid' : 'pokedex-list'}
                // dense: later tiles backfill the gap left before a full-width open entry
                style={viewMode === 'grid' ? { gridAutoFlow: 'dense' } : undefined}>
                {filtered.length === 0 ? (
                    <div style={{ gridColumn: '1 / -1', padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px', border: '1px solid var(--border-light)', borderRadius: '10px' }}>
                        No species found.{' '}
                        <button onClick={resetAll} style={{ background: 'none', border: 'none', color: 'var(--poke-orange-text)', cursor: 'pointer', fontSize: '14px', fontWeight: 600, padding: 0 }}>
                            Reset filters
                        </button>
                    </div>
                ) : viewMode === 'grid' ? (
                    filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((s) => {
                        const rowId = s.id ?? s.species;
                        // The open entry spans the full grid width in place, so
                        // viewing details doesn't kick the user out of grid view.
                        return expandedId === rowId ? (
                            <PokedexRow
                                key={rowId}
                                species={s}
                                isExpanded
                                onRowClick={() => handleRowClick(rowId)}
                                evolvedFromMap={evolvedFromMap}
                                allSpecies={allSpecies}
                            />
                        ) : (
                            <PokedexGridTile
                                key={rowId}
                                species={s}
                                onClick={() => handleRowClick(rowId)}
                            />
                        );
                    })
                ) : (
                    filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((s) => {
                        const rowId = s.id ?? s.species;
                        return (
                            <PokedexRow
                                key={rowId}
                                species={s}
                                isExpanded={expandedId === rowId}
                                onRowClick={() => handleRowClick(rowId)}
                                evolvedFromMap={evolvedFromMap}
                                allSpecies={allSpecies}
                            />
                        );
                    })
                )}
            </div>

            {/* ── Pagination controls ── */}
            {filtered.length > PAGE_SIZE && (() => {
                const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
                return (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
                        <button
                            onClick={() => { setPage(0); setExpandedId(null); listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }}
                            disabled={page === 0}
                            aria-label="First page"
                            style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', cursor: page === 0 ? 'not-allowed' : 'pointer', opacity: page === 0 ? 0.4 : 1, fontSize: '12px' }}
                        >«</button>
                        <button
                            onClick={() => { setPage(p => p - 1); setExpandedId(null); listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }}
                            disabled={page === 0}
                            aria-label="Previous page"
                            style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', cursor: page === 0 ? 'not-allowed' : 'pointer', opacity: page === 0 ? 0.4 : 1, fontSize: '12px' }}
                        >‹ Prev</button>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '0 4px' }}>
                            Page {page + 1} of {totalPages}
                        </span>
                        <button
                            onClick={() => { setPage(p => p + 1); setExpandedId(null); listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }}
                            disabled={page >= totalPages - 1}
                            aria-label="Next page"
                            style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', cursor: page >= totalPages - 1 ? 'not-allowed' : 'pointer', opacity: page >= totalPages - 1 ? 0.4 : 1, fontSize: '12px' }}
                        >Next ›</button>
                        <button
                            onClick={() => { setPage(totalPages - 1); setExpandedId(null); listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }}
                            disabled={page >= totalPages - 1}
                            aria-label="Last page"
                            style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', cursor: page >= totalPages - 1 ? 'not-allowed' : 'pointer', opacity: page >= totalPages - 1 ? 0.4 : 1, fontSize: '12px' }}
                        >»</button>
                    </div>
                );
            })()}
        </div>
    );
};

export default PokedexSection;
