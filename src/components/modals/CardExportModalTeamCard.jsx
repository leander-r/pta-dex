// ============================================================
// Card Export Modal — Team Card
// ============================================================

import { getTypeColor } from '../../utils/typeUtils.js';
import { getPokemonDisplayImage } from '../../utils/pokemonSprite.js';
import { getActualStats, calculatePokemonHP } from '../../utils/dataUtils.js';
import { RIBBON_KEYS } from '../../data/ribbons.js';
import { CARD_TOKENS, getShinySpriteFilter, ShinySparkleBadge } from './cardExportModalShared.jsx';

// ============================================================
// Team Pokemon Slot Sub-component (horizontal layout)
// ============================================================
const TeamPokemonSlot = ({ poke, idx }) => {
    const pokeStats = getActualStats(poke);
    const maxHP = calculatePokemonHP(poke);
    const currentHP = maxHP - (poke.currentDamage || 0);
    const hpPercent = (currentHP / maxHP) * 100;
    const primaryType = poke.types?.[0] || 'Normal';
    const secondaryType = poke.types?.[1];
    const genderIcon = poke.gender === 'male' ? '♂' : poke.gender === 'female' ? '♀' : '';
    const bgGradient = secondaryType
        ? `linear-gradient(145deg, ${getTypeColor(primaryType)}cc, ${getTypeColor(secondaryType)}cc)`
        : `linear-gradient(145deg, ${getTypeColor(primaryType)}cc, ${getTypeColor(primaryType)}66)`;

    // All abilities — legacy pre-refactor saves store extras in ability2/ability3
    const abilities = poke.abilities && poke.abilities.length > 0
        ? poke.abilities
        : [poke.ability, poke.ability2, poke.ability3].filter(Boolean);

    return (
        <div style={{
            background: bgGradient,
            borderRadius: '12px',
            padding: '10px 10px 8px',
            position: 'relative',
            boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '6px'
        }}>
            {/* Slot number badge */}
            <div style={{
                position: 'absolute',
                top: '-8px',
                left: '-8px',
                width: '22px',
                height: '22px',
                background: 'linear-gradient(135deg, var(--poke-orange), var(--poke-orange-dark))',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '11px',
                fontWeight: 'bold',
                border: '2px solid #1a1a1a',
                boxShadow: '0 2px 6px rgba(0,0,0,0.3)'
            }}>
                {idx + 1}
            </div>

            {/* Sprite */}
            {(() => {
                const img = getPokemonDisplayImage(poke);
                return img
                    ? (
                        <div style={{ position: 'relative' }}>
                            <img
                                src={img}
                                alt={poke.name}
                                onError={e => { e.currentTarget.style.display = 'none'; }}
                                style={{
                                    width: '64px',
                                    height: '64px',
                                    objectFit: 'contain',
                                    filter: getShinySpriteFilter(poke.shiny, 'drop-shadow(0 3px 6px rgba(0,0,0,0.4))')
                                }}
                            />
                            {poke.shiny && <ShinySparkleBadge />}
                        </div>
                    )
                    : <div style={{ width: '64px', height: '64px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '32px', opacity: 0.6 }}>🎴</div>;
            })()}

            {/* Name + level */}
            <div style={{ textAlign: 'center', width: '100%' }}>
                <div style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    textShadow: '0 1px 3px rgba(0,0,0,0.5)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                }}>
                    {poke.name || poke.species || 'Unknown'}{genderIcon ? ` ${genderIcon}` : ''}
                </div>
                <div style={{ fontSize: '10px', opacity: 0.85, fontWeight: 600, marginTop: '1px' }}>
                    Lv.{poke.level}
                </div>
            </div>

            {/* Abilities */}
            {abilities.length > 0 && (
                <div style={{ display: 'flex', gap: '3px', justifyContent: 'center', flexWrap: 'wrap' }}>
                    {abilities.map((ab, i) => (
                        <span key={i} style={{
                            padding: '1px 6px',
                            borderRadius: '8px',
                            fontSize: '9px',
                            fontWeight: 600,
                            background: 'rgba(255,255,255,0.15)',
                            border: '1px solid rgba(255,255,255,0.25)',
                            fontStyle: 'italic'
                        }}>
                            {ab}
                        </span>
                    ))}
                </div>
            )}

            {/* Type pills */}
            <div style={{ display: 'flex', gap: '3px', justifyContent: 'center', flexWrap: 'wrap' }}>
                {poke.types?.map(type => (
                    <span key={type} style={{
                        padding: '1px 7px',
                        borderRadius: '8px',
                        fontSize: '9px',
                        fontWeight: 'bold',
                        background: 'rgba(0,0,0,0.35)',
                        border: `1px solid ${getTypeColor(type)}`
                    }}>
                        {type}
                    </span>
                ))}
            </div>

            {/* HP bar */}
            <div style={{ width: '100%' }}>
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '9px',
                    fontWeight: 700,
                    marginBottom: '2px',
                    opacity: 0.9
                }}>
                    <span>HP</span>
                    <span>{currentHP}/{maxHP}</span>
                </div>
                <div style={{ height: '6px', background: 'rgba(0,0,0,0.4)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{
                        height: '100%',
                        width: `${hpPercent}%`,
                        background: hpPercent > 50 ? 'linear-gradient(90deg, #4caf50, #8bc34a)' :
                            hpPercent > 25 ? 'linear-gradient(90deg, #ff9800, #ffc107)' : 'linear-gradient(90deg, #f44336, #e91e63)',
                        borderRadius: '3px'
                    }} />
                </div>
            </div>

            {/* Stat chips */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px', justifyContent: 'center' }}>
                {[
                    { label: 'HP', value: pokeStats.hp, color: CARD_TOKENS.statColors.HP },
                    { label: 'AT', value: pokeStats.atk, color: CARD_TOKENS.statColors.ATK },
                    { label: 'DF', value: pokeStats.def, color: CARD_TOKENS.statColors.DEF },
                    { label: 'SA', value: pokeStats.satk, color: CARD_TOKENS.statColors.SATK },
                    { label: 'SD', value: pokeStats.sdef, color: CARD_TOKENS.statColors.SDEF },
                    { label: 'SP', value: pokeStats.spd, color: CARD_TOKENS.statColors.SPD }
                ].map(stat => (
                    <span key={stat.label} style={{
                        fontSize: '9px',
                        fontWeight: 700,
                        background: `${stat.color}99`,
                        padding: '1px 4px',
                        borderRadius: '3px'
                    }}>
                        {stat.label} {stat.value}
                    </span>
                ))}
            </div>
        </div>
    );
};

// ============================================================
// Empty Slot Sub-component
// ============================================================
const EmptySlot = () => (
    <div style={{
        background: 'rgba(255,255,255,0.03)',
        borderRadius: '12px',
        padding: '16px 10px',
        border: '2px dashed rgba(255,255,255,0.15)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '130px',
        flexDirection: 'column',
        gap: '6px'
    }}>
        <div style={{
            width: '32px',
            height: '32px',
            borderRadius: '50%',
            border: '2px dashed rgba(255,255,255,0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '14px',
            opacity: 0.3
        }}>
            +
        </div>
        <span style={{ opacity: 0.25, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px' }}>Empty Slot</span>
    </div>
);

const TeamCard = ({ trainer, party }) => {
    const totalRibbons = RIBBON_KEYS.reduce((s, key) => s + (trainer.ribbons?.[key] || 0), 0)
        + (trainer.customRibbons || []).reduce((s, r) => s + (r.count || 0), 0);

    return (
    <div
        id="teamCardExport"
        style={{
            background: 'linear-gradient(160deg, #2d2d2d 0%, #1a1a1a 100%)',
            borderRadius: '20px',
            padding: '24px',
            color: 'white',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            boxShadow: '0 12px 40px rgba(0,0,0,0.5)',
            position: 'relative',
            overflow: 'hidden',
            minWidth: '520px',
        }}
    >
        {/* Background gradient overlay */}
        <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '120px',
            background: 'linear-gradient(180deg, rgba(245, 166, 35, 0.15) 0%, transparent 100%)',
            pointerEvents: 'none'
        }} />

        {/* Header - Trainer Info */}
        <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            marginBottom: '18px',
            position: 'relative',
            zIndex: 1,
            background: 'linear-gradient(135deg, rgba(245, 166, 35, 0.2), rgba(232, 148, 28, 0.1))',
            borderRadius: '14px',
            padding: '14px',
            border: '1px solid rgba(245, 166, 35, 0.3)'
        }}>
            <div style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: trainer.avatar ? `url(${trainer.avatar}) center/cover` : 'linear-gradient(135deg, #f5a623 0%, #e8941c 100%)',
                border: '3px solid rgba(245, 166, 35, 0.6)',
                boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '26px',
                flexShrink: 0
            }}>
                {!trainer.avatar && '👤'}
            </div>
            <div style={{ flex: 1 }}>
                <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 700, textShadow: '0 2px 4px rgba(0,0,0,0.4)', color: 'white' }}>
                    {trainer.name || 'Unnamed Trainer'}
                    <span style={{ marginLeft: '8px', fontSize: '18px', opacity: 0.8 }}>
                        {trainer.gender === 'male' ? '♂' : trainer.gender === 'female' ? '♀' : ''}
                    </span>
                </h2>
                <div style={{
                    display: 'inline-block',
                    background: 'rgba(0,0,0,0.25)',
                    padding: '4px 12px',
                    borderRadius: '20px',
                    marginTop: '6px',
                    fontSize: '12px',
                    fontWeight: 600
                }}>
                    Level {trainer.level} • {(trainer.classes && trainer.classes.length > 0) ? trainer.classes.slice(0, 2).join(' / ') : 'Trainer'}
                </div>
            </div>
            <div style={{
                textAlign: 'right',
                fontSize: '11px',
                background: 'rgba(0,0,0,0.3)',
                padding: '8px 12px',
                borderRadius: '8px'
            }}>
                <div style={{ color: '#ffd700', fontWeight: 600 }}>₽{(trainer.money || 0).toLocaleString()}</div>
                <div style={{ opacity: 0.7, marginTop: '2px' }}>{trainer.badges?.length || 0} Badges</div>
                {totalRibbons > 0 && <div style={{ opacity: 0.7, marginTop: '2px' }}>🏆 {totalRibbons} Ribbons</div>}
            </div>
        </div>

        {/* Party Section Title */}
        <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '14px',
            position: 'relative',
            zIndex: 1
        }}>
            <span style={{
                fontSize: '13px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '2px',
                color: '#f5a623'
            }}>
                Active Party
            </span>
            <div style={{ flex: 1, height: '2px', background: 'linear-gradient(90deg, #f5a623, transparent)', borderRadius: '1px' }} />
            <span style={{
                fontSize: '12px',
                background: 'rgba(245, 166, 35, 0.2)',
                padding: '4px 10px',
                borderRadius: '10px',
                fontWeight: 600
            }}>{party.length}/6</span>
        </div>

        {/* Party Pokemon Grid - 3 columns (2 rows of 3 = full team) */}
        <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '10px',
            position: 'relative',
            zIndex: 1
        }}>
            {party.length > 0 ? party.map((poke, idx) => (
                <TeamPokemonSlot key={poke.id} poke={poke} idx={idx} />
            )) : (
                Array(6).fill(null).map((_, idx) => (
                    <EmptySlot key={idx} />
                ))
            )}
            {/* Fill remaining slots if party < 6 */}
            {party.length > 0 && party.length < 6 && Array(6 - party.length).fill(null).map((_, idx) => (
                <EmptySlot key={`empty-${idx}`} />
            ))}
        </div>

        {/* Footer */}
        <div style={{
            marginTop: '18px',
            paddingTop: '12px',
            borderTop: '1px solid rgba(255,255,255,0.1)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '10px',
            position: 'relative',
            zIndex: 1
        }}>
            <span style={{ color: '#f5a623', fontWeight: 600, letterSpacing: '1px' }}>PTA DEX</span>
            <span style={{ opacity: 0.5 }}>{new Date().toLocaleDateString()}</span>
        </div>
    </div>
    );
};

export default TeamCard;
