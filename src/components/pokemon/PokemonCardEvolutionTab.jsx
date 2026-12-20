// ============================================================
// Pokemon Card — Evolution Tab
// ============================================================
// Split out of PokemonCard.jsx.

import { getTypeColor, getContrastTextColor } from '../../utils/typeUtils.js';
import { applyNature } from '../../utils/dataUtils.js';
import { getPokemonSprite } from '../../utils/pokemonSprite.js';
import { EVOLUTION_CHAINS } from '../../data/evolutionChains.js';
import { useGameData, usePokedex, useConfirmModal, usePokemonContext } from '../../contexts/index.js';

// Walks the full evolution line for a species — backward via evolvesFrom to the
// base stage, forward via evolvesTo until a branch (Eevee, Wurmple, Tyrogue...) or
// a dead end. Branches are left as a fan of options rather than arbitrarily picking
// one, since there's no "correct" single path past that point.
const buildFullEvolutionChain = (species, regionalForm) => {
    const matchesForm = (evo, form) => !form || evo.regionalForm === form;

    const backward = [];
    let cur = { species, regionalForm };
    for (let i = 0; i < 10; i++) {
        const devo = EVOLUTION_CHAINS[cur.species]?.evolvesFrom;
        if (!devo) break;
        const parentForm = devo.regionalForm || cur.regionalForm || null;
        cur = { species: devo.species, regionalForm: parentForm };
        backward.unshift(cur);
    }

    const forward = [];
    let branchOptions = [];
    cur = { species, regionalForm };
    for (let i = 0; i < 10; i++) {
        let options = EVOLUTION_CHAINS[cur.species]?.evolvesTo || [];
        if (cur.regionalForm) options = options.filter(evo => matchesForm(evo, cur.regionalForm));
        if (options.length === 0) break;
        if (options.length > 1) { branchOptions = options; break; }
        cur = { species: options[0].species, regionalForm: options[0].regionalForm || null };
        forward.push(cur);
    }

    return { backward, forward, branchOptions };
};

const PokemonCardEvolutionTab = ({ pokemon, evolvePokemon, devolvePokemon, onJumpToInfo }) => {
    const { GAME_DATA } = useGameData();
    const { pokedex } = usePokedex();
    const { showConfirm } = useConfirmModal();
    const { getEvolutionOptions } = usePokemonContext();

    return (
        <div>
            {getEvolutionOptions && (() => {
                const { canEvolve, canDevolve } = getEvolutionOptions(pokemon);
                const STAT_ORDER = ['hp', 'atk', 'def', 'satk', 'sdef', 'spd'];
                const natureData = GAME_DATA?.natures?.[pokemon.nature];

                // Mini species card: sprite + types + nature + stat grid
                const renderSpeciesCard = ({ species, regionalForm, label, types, baseStats, variant = 'neutral' }) => {
                    const spriteUrl = getPokemonSprite({ species, regionalForm });
                    const bgs = {
                        current: 'var(--bg-light)',
                        evolve:  'var(--bg-primary)',
                        locked:  'var(--bg-primary)',
                        devolve: 'var(--bg-primary)',
                    };
                    const labelColors = {
                        current: 'var(--text-muted)',
                        evolve:  'var(--stat-hp)',
                        locked:  'var(--poke-orange)',
                        devolve: 'var(--color-danger-text)',
                    };
                    const bg = bgs[variant] || 'var(--bg-light)';
                    const labelColor = labelColors[variant] || 'var(--text-muted)';
                    // Border: type color(s) — gradient for dual-type, solid for single, fallback to variant color
                    const type1Color = types?.[0] ? getTypeColor(types[0]) : null;
                    const type2Color = types?.[1] ? getTypeColor(types[1]) : null;
                    const borderBg = type1Color && type2Color
                        ? `linear-gradient(135deg, ${type1Color}, ${type2Color})`
                        : type1Color || labelColor;

                    return (
                        <div style={{ flex: '1 1 100px', minWidth: '90px', background: borderBg, borderRadius: '10px', padding: '2px', position: 'relative' }}>
                        <div style={{ textAlign: 'center', padding: '10px 6px', borderRadius: '8px', background: bg, position: 'relative', height: '100%' }}>
                            {/* Locked badge */}
                            {variant === 'locked' && (
                                <span style={{ position: 'absolute', top: '4px', right: '4px', fontSize: '12px', lineHeight: 1 }} title="Evolution locked">🔒</span>
                            )}
                            {label && (
                                <div style={{ fontSize: '12px', fontWeight: 'bold', color: labelColor, marginBottom: '6px' }}>
                                    {label.codePointAt(0) > 0x2000 ? (
                                        <>{String.fromCodePoint(label.codePointAt(0))}{' '}<span style={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label.slice(label.indexOf(' ') + 1)}</span></>
                                    ) : (
                                        <span style={{ textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</span>
                                    )}
                                </div>
                            )}
                            {spriteUrl ? (
                                <img
                                    src={spriteUrl}
                                    alt={species}
                                    style={{ width: '64px', height: '64px', imageRendering: 'pixelated', objectFit: 'contain', display: 'block', margin: '0 auto' }}
                                    onError={e => { e.target.style.visibility = 'hidden'; }}
                                />
                            ) : (
                                <div style={{ width: '64px', height: '64px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '28px' }}>❓</div>
                            )}
                            <div style={{ fontWeight: 'bold', fontSize: '12px', marginTop: '4px', lineHeight: 1.3 }}>
                                {regionalForm ? `${regionalForm} ` : ''}{species}
                            </div>
                            {types?.length > 0 && (
                                <div style={{ display: 'flex', justifyContent: 'center', gap: '3px', margin: '4px 0' }}>
                                    {types.map(t => (
                                        <span key={t} style={{ padding: '1px 5px', borderRadius: '8px', fontSize: '12px', fontWeight: 'bold', background: getTypeColor(t), color: getContrastTextColor(getTypeColor(t)) }}>{t}</span>
                                    ))}
                                </div>
                            )}
                            {/* Nature — shown on all cards so players can compare stat impact */}
                            {pokemon.nature && (
                                <div style={{ margin: '4px 0 2px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '3px', flexWrap: 'wrap' }}>
                                    <span style={{ fontSize: '11px', padding: '1px 4px', borderRadius: '6px', background: 'var(--tint-purple-bg)', color: 'var(--color-purple)', fontWeight: 'bold', border: '1px solid var(--tint-purple-border)' }}>
                                        {pokemon.nature}
                                    </span>
                                    {natureData?.buff && <span style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--color-success-text)' }}>+{natureData.buff.toUpperCase()}</span>}
                                    {natureData?.nerf && <span style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--color-danger-text)' }}>−{natureData.nerf.toUpperCase()}</span>}
                                    {!natureData?.buff && !natureData?.nerf && <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>neutral</span>}
                                </div>
                            )}
                            {baseStats && (() => {
                                const STAT_LABELS = { hp: 'HP', atk: 'Atk', def: 'Def', satk: 'SAtk', sdef: 'SDef', spd: 'Spd' };
                                const natureMod = applyNature(baseStats, pokemon.nature);
                                const bst = STAT_ORDER.reduce((sum, s) => sum + (baseStats[s] || 0), 0);
                                return (
                                    <div style={{ marginTop: '6px', textAlign: 'left' }}>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1px 4px' }}>
                                            {STAT_ORDER.map(s => {
                                                const raw = baseStats[s] || 0;
                                                const modded = natureMod[s] || 0;
                                                const isBuff = natureData?.buff === s;
                                                const isNerf = natureData?.nerf === s;
                                                return (
                                                    <div key={s} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '2px' }}>
                                                        <span style={{ fontSize: '10px', color: `var(--stat-${s})`, fontWeight: 'bold', whiteSpace: 'nowrap' }}>{STAT_LABELS[s]}</span>
                                                        <span style={{ fontSize: '11px', fontWeight: 'bold', color: isBuff ? 'var(--color-success-text)' : isNerf ? 'var(--color-danger-text)' : 'var(--text-primary)' }}>
                                                            {pokemon.nature ? modded : raw}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        <div style={{ marginTop: '3px', fontSize: '10px', color: 'var(--text-muted)', textAlign: 'right' }}>
                                            BST <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)' }}>{bst}</span>
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>
                        </div>
                    );
                };

                const { backward, forward, branchOptions } = pokemon.species
                    ? buildFullEvolutionChain(pokemon.species, pokemon.regionalForm)
                    : { backward: [], forward: [], branchOptions: [] };
                const hasFullChain = backward.length > 0 || forward.length > 0 || branchOptions.length > 0;

                // Small sprite + name chip for the timeline — a lighter-weight stand-in
                // for the full stat-comparison card above, since a 3-6 stage chain needs
                // to read at a glance, not as a wall of stat grids.
                const timelineChip = (stage, { isCurrent = false } = {}) => (
                    <div
                        key={`${stage.species}-${stage.regionalForm || ''}`}
                        style={{
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px',
                            padding: '6px 8px', borderRadius: '8px', flexShrink: 0, minWidth: '64px',
                            background: isCurrent ? 'var(--tint-purple-bg)' : 'var(--surface-bg)',
                            border: isCurrent ? '2px solid var(--color-purple)' : '1px solid var(--border-light)',
                        }}
                    >
                        <img
                            src={getPokemonSprite(stage)}
                            alt={stage.species}
                            style={{ width: '36px', height: '36px', imageRendering: 'pixelated', objectFit: 'contain' }}
                            onError={e => { e.target.style.visibility = 'hidden'; }}
                        />
                        <span style={{ fontSize: '10px', fontWeight: isCurrent ? 700 : 500, textAlign: 'center', lineHeight: 1.2, color: isCurrent ? 'var(--color-purple)' : 'var(--text-secondary)' }}>
                            {stage.regionalForm ? `${stage.regionalForm} ` : ''}{stage.species}
                        </span>
                    </div>
                );
                const timelineArrow = (key) => (
                    <span key={key} aria-hidden="true" style={{ fontSize: '14px', color: 'var(--text-muted)', flexShrink: 0 }}>→</span>
                );

                return (
                    <>
                        {hasFullChain && (
                            <div style={{ marginBottom: '16px' }}>
                                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '10px' }}>Evolution Line</div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflowX: 'auto', paddingBottom: '4px' }}>
                                    {backward.flatMap((stage, i) => [timelineChip(stage), timelineArrow(`b-${i}`)])}
                                    {timelineChip({ species: pokemon.species, regionalForm: pokemon.regionalForm }, { isCurrent: true })}
                                    {forward.flatMap((stage, i) => [timelineArrow(`f-${i}`), timelineChip(stage)])}
                                    {branchOptions.length > 0 && (
                                        <>
                                            {timelineArrow('branch')}
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flexShrink: 0 }}>
                                                {branchOptions.map(evo => timelineChip({ species: evo.species, regionalForm: evo.regionalForm || null }))}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        )}

                        {canEvolve && canEvolve.length > 0 && (
                            <div style={{ marginBottom: '16px' }}>
                                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '10px', paddingTop: '10px', borderTop: '1px solid var(--border-light)' }}>Evolution Options</div>
                                {/* Grid (not .detail-tile-grid) so branching evolutions (Eevee, Tyrogue, Wurmple...) tile
                                    side-by-side instead of stacking full-width; the shared class's 480px breakpoint forces
                                    2 columns regardless of content width, which would crush these wide comparison cards. */}
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '10px' }}>
                                {canEvolve.map((evo, idx) => {
                                    const targetData = pokedex?.find(p => p.species?.toLowerCase() === evo.species?.toLowerCase());
                                    // Regional forms may have different types than the base species in the pokedex;
                                    // use types stored on the evo entry if present, otherwise fall back to pokedex
                                    const targetTypes = evo.types || targetData?.types;
                                    return (
                                        <div key={idx} style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-light)', background: 'var(--surface-bg)' }}>
                                            {/* Sprite comparison */}
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
                                                {renderSpeciesCard({
                                                    species: pokemon.species, regionalForm: pokemon.regionalForm,
                                                    label: 'Current', types: pokemon.types, baseStats: pokemon.baseStats, variant: 'current'
                                                })}
                                                <div style={{ flexShrink: 0, width: 28, textAlign: 'center', alignSelf: 'center' }}>
                                    <span
                                        className={evo.canEvolveNow ? 'evolve-arrow-ready' : ''}
                                        style={{ fontSize: '20px', fontWeight: 'bold', color: evo.canEvolveNow ? undefined : 'var(--border-medium)', lineHeight: 1 }}
                                    >→</span>
                                </div>
                                                {renderSpeciesCard({
                                                    species: evo.species, regionalForm: evo.regionalForm,
                                                    label: evo.canEvolveNow ? 'Evolves into' : 'Next Form',
                                                    types: targetTypes, baseStats: targetData?.baseStats,
                                                    variant: evo.canEvolveNow ? 'evolve' : 'locked',
                                                    showNature: false
                                                })}
                                            </div>
                                            {/* Requirement + action */}
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                                                {evo.canEvolveNow ? (
                                                    <div title={`${evo.reason || evo.requirement}${evo.note ? ` (${evo.note})` : ''}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 600, color: 'var(--color-success-text)', padding: '4px 10px', borderRadius: '12px', background: 'var(--tint-success-bg)', border: '1px solid var(--stat-hp)', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        ✓ {evo.reason || evo.requirement}
                                                        {evo.note && ` (${evo.note})`}
                                                    </div>
                                                ) : (
                                                    <div title={`${evo.reason || evo.requirement}${evo.note ? ` (${evo.note})` : ''}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--poke-orange-text)', fontWeight: 600, padding: '4px 10px', borderRadius: '12px', background: 'var(--tint-orange-bg)', border: '1px solid var(--tint-orange-border)', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        🔒 {evo.reason || evo.requirement}
                                                        {evo.note && ` (${evo.note})`}
                                                    </div>
                                                )}
                                                {evo.canEvolveNow && evolvePokemon && (
                                                    <button
                                                        onClick={() => showConfirm({
                                                            title: `Evolve into ${evo.species}?`,
                                                            message: `Evolve ${pokemon.name || pokemon.species} into ${evo.regionalForm ? `${evo.regionalForm} ` : ''}${evo.species}? Stat allocation will be reset — you'll reallocate all points against ${evo.species}'s base relation.`,
                                                            confirmLabel: 'Evolve',
                                                            onConfirm: () => evolvePokemon(evo.species, evo.regionalForm, evo.needsItem)
                                                        })}
                                                        style={{ padding: '6px 16px', background: 'linear-gradient(135deg, var(--stat-hp), #388e3c)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold', whiteSpace: 'nowrap', flexShrink: 0 }}
                                                    >
                                                        Evolve{evo.needsItem ? ` (${evo.needsItem})` : ''}
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                                </div>
                            </div>
                        )}

                        {canDevolve && devolvePokemon && (
                            <div style={{ paddingTop: canEvolve?.length > 0 ? '16px' : 0, borderTop: canEvolve?.length > 0 ? '1px solid var(--border-light)' : 'none', marginTop: canEvolve?.length > 0 ? '16px' : 0 }}>
                                {(!canEvolve || canEvolve.length === 0) && (
                                    <div style={{ padding: '8px 12px', borderRadius: '6px', background: 'var(--bg-light)', border: '1px solid var(--border-light)', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '10px' }}>
                                        No further evolutions available.
                                    </div>
                                )}
                                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '10px' }}>Devolution</div>
                                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-light)', background: 'var(--surface-bg)' }}>
                                    {/* Sprite comparison */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                                        {renderSpeciesCard({
                                            species: pokemon.species, regionalForm: pokemon.regionalForm,
                                            label: 'Current', types: pokemon.types, baseStats: pokemon.baseStats, variant: 'current'
                                        })}
                                        <div style={{ flexShrink: 0, width: 28, textAlign: 'center', alignSelf: 'center' }}>
                            <span style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--color-danger-text)', lineHeight: 1 }}>←</span>
                        </div>
                                        {(() => {
                                            const prevData = pokedex?.find(p => p.species?.toLowerCase() === canDevolve.species?.toLowerCase());
                                            const devoRegionalForm = canDevolve.regionalForm || null;
                                            const regionalFormData = devoRegionalForm
                                                ? prevData?.regionalForms?.find(f => f.name === devoRegionalForm)
                                                : null;
                                            const devoTypes = canDevolve.types || regionalFormData?.types || prevData?.types;
                                            const devoBaseStats = regionalFormData?.baseStats || prevData?.baseStats;
                                            return renderSpeciesCard({
                                                species: canDevolve.species,
                                                regionalForm: devoRegionalForm,
                                                label: '⬇ Reverts to',
                                                types: devoTypes, baseStats: devoBaseStats,
                                                variant: 'devolve',
                                                showNature: false
                                            });
                                        })()}
                                    </div>
                                    {/* Action */}
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', flex: 1, minWidth: 0 }}>Revert to {canDevolve.regionalForm ? `${canDevolve.regionalForm} ` : ''}{canDevolve.species}</div>
                                        <button
                                            onClick={() => showConfirm({
                                                title: 'Devolve Pokémon?',
                                                message: `Revert ${pokemon.name || pokemon.species} to ${canDevolve.species}? This will update the species and base stats, and reset stat allocation — you'll need to reallocate all points.`,
                                                confirmLabel: 'Devolve',
                                                danger: true,
                                                onConfirm: () => devolvePokemon(canDevolve.species)
                                            })}
                                            style={{ padding: '6px 16px', background: 'var(--danger-btn-start)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold', flexShrink: 0 }}
                                        >
                                            Devolve
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {(!canEvolve || canEvolve.length === 0) && !canDevolve && (
                            !pokemon.species ? (
                                <div style={{ padding: '20px 16px', borderRadius: '10px', border: '1px dashed var(--border-medium)', background: 'var(--bg-light)', textAlign: 'center' }}>
                                    <div style={{ fontSize: '22px', marginBottom: '6px' }}>🔍</div>
                                    <div style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--text-secondary)', marginBottom: '4px' }}>No species set</div>
                                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Set a species in the <button onClick={onJumpToInfo} style={{ background: 'none', border: 'none', color: 'var(--color-purple)', cursor: 'pointer', padding: 0, fontSize: '12px', fontWeight: 'bold', textDecoration: 'underline' }}>Info tab</button> to see evolution options.</div>
                                </div>
                            ) : (
                                <div style={{ padding: '16px', borderRadius: '10px', border: '2px solid var(--stat-hp)', background: 'var(--tint-success-bg)', display: 'flex', justifyContent: 'center' }}>
                                    <div style={{ width: 'min(240px, 100%)' }}>
                                        {renderSpeciesCard({
                                            species: pokemon.species, regionalForm: pokemon.regionalForm,
                                            label: '✅ Final Form', types: pokemon.types, baseStats: pokemon.baseStats, variant: 'current'
                                        })}
                                    </div>
                                </div>
                            )
                        )}
                    </>
                );
            })()}
        </div>
    );
};

export default PokemonCardEvolutionTab;
