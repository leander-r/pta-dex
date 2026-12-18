// ============================================================
// Pokemon Card — Skills Tab
// ============================================================
// Split out of PokemonCard.jsx. Read-only — skill values come from the
// species data loaded into pokemon.pokemonSkills.

import { useState } from 'react';
import { HELP_BTN_STYLE } from '../common/helpBtnStyle.js';
import { useGameData, useDetailModal, useHelp } from '../../contexts/index.js';

const PokemonCardSkillsTab = ({ pokemon, onJumpToInfo }) => {
    const { GAME_DATA } = useGameData();
    const { showDetail } = useDetailModal();
    const { showHelp } = useHelp();

    // Zero-value skills hidden by default, toggle to reveal
    const [showZeroValueSkills, setShowZeroValueSkills] = useState(false);

    return (
        <div>
            <div style={{ marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>Pokémon Skills</span>
                    <button
                        onClick={() => showHelp('pokemon-skills')}
                        style={{ ...HELP_BTN_STYLE, marginLeft: 'auto' }}
                        aria-label="Help: Pokémon Skills"
                        title="About Pokémon skills"
                    >?</button>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Read-only — set by species. Click any skill for details.
                    {(() => {
                        const total = (pokemon.pokemonSkills || []).length;
                        const withValues = (pokemon.pokemonSkills || []).filter(s => s.value > 0).length;
                        if (total === 0 || withValues === total) return null;
                        return (
                            <button
                                onClick={() => setShowZeroValueSkills(v => !v)}
                                style={{ marginLeft: '6px', background: 'none', border: 'none', padding: 0, color: 'var(--color-purple)', fontStyle: 'italic', fontSize: '12px', cursor: 'pointer', textDecoration: 'underline' }}
                            >
                                ({withValues} of {total} with values — {showZeroValueSkills ? 'hide' : 'show'} rest)
                            </button>
                        );
                    })()}
                </div>
            </div>

            {(pokemon.pokemonSkills || []).length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px 16px', borderRadius: '8px', background: 'var(--bg-light)', border: '1px dashed var(--border-medium)' }}>
                    <div style={{ fontSize: '22px', marginBottom: '6px' }}>🎯</div>
                    <div style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--text-secondary)', marginBottom: '4px' }}>No Skills Data</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Skills come from this Pokémon's species. No skill data is available for <strong>{pokemon.species || 'this species'}</strong> in the Pokédex. Set a species in the <button onClick={onJumpToInfo} style={{ background: 'none', border: 'none', color: 'var(--color-purple)', cursor: 'pointer', padding: 0, fontSize: '12px', fontWeight: 'bold', textDecoration: 'underline' }}>Info tab</button> to populate skills.</div>
                </div>
            ) : (
                <div className="detail-tile-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
                    {(pokemon.pokemonSkills || []).filter(s => showZeroValueSkills || s.value === undefined || s.value > 0).map((skill, idx) => {
                        const hasValue = skill.value !== undefined && skill.value > 0;
                        let sd = GAME_DATA?.pokemonSkills?.[skill.name];
                        if (!sd && GAME_DATA?.pokemonSkills) {
                            const n = skill.name.toLowerCase().replace(/\s+/g, '');
                            const k = Object.keys(GAME_DATA.pokemonSkills).find(key => key.toLowerCase().replace(/\s+/g, '') === n);
                            if (k) sd = GAME_DATA.pokemonSkills[k];
                        }
                        return (
                            <div
                                key={idx}
                                onClick={() => {
                                    if (showDetail) {
                                        // Try exact match first, then case-insensitive search
                                        let skillData = GAME_DATA?.pokemonSkills?.[skill.name];
                                        if (!skillData && GAME_DATA?.pokemonSkills) {
                                            // Try to find a matching skill name (handles "Mindlock" vs "Mind Lock", etc.)
                                            const normalizedName = skill.name.toLowerCase().replace(/\s+/g, '');
                                            const matchingKey = Object.keys(GAME_DATA.pokemonSkills).find(key =>
                                                key.toLowerCase().replace(/\s+/g, '') === normalizedName
                                            );
                                            if (matchingKey) skillData = GAME_DATA.pokemonSkills[matchingKey];
                                        }
                                        showDetail('pokemonSkill', skill.name, { ...skillData, value: skill.value });
                                    }
                                }}
                                className="skill-display-item detail-tile"
                                style={{
                                    borderTop: `3px solid ${hasValue ? 'var(--skill-value-color)' : 'var(--border-light)'}`,
                                    cursor: showDetail ? 'pointer' : 'default',
                                    opacity: (skill.value === undefined || skill.value === 0) ? 0.65 : 1
                                }}
                            >
                                <span style={{ fontWeight: 'bold', fontSize: '13px' }}>{skill.name}</span>
                                {sd?.type && (
                                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', padding: '1px 5px', borderRadius: '4px', background: 'var(--bg-light)', border: '1px solid var(--border-light)', textTransform: 'capitalize' }}>{sd.type}</span>
                                )}
                                {hasValue && (
                                    <div style={{
                                        padding: '2px 8px',
                                        background: 'var(--skill-value-color)',
                                        color: 'white',
                                        borderRadius: '10px',
                                        fontSize: '12px',
                                        fontWeight: 'bold',
                                        lineHeight: 1
                                    }}>
                                        {skill.value}
                                    </div>
                                )}
                                {sd?.description && (
                                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                                        {sd.description}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default PokemonCardSkillsTab;
