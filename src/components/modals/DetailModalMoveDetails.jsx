// ============================================================
// Detail Modal — Move Details
// ============================================================

import { useState, useMemo } from 'react';
import { getTypeColor } from '../../utils/typeUtils.js';
import { parseDice } from '../../utils/dataUtils.js';
import { getSpeciesThatLearnMove } from '../../utils/speciesFields.js';
import toast from '../../utils/toast.js';
import { InfoBox, StatBox, DetailBadge, LinkBadge } from './detailModalShared.jsx';
import MoveCategoryIcon from '../common/MoveCategoryIcon.jsx';

const getContestTypeColor = (contestType) => {
    switch (contestType) {
        case 'Beauty': return '#e91e63';
        case 'Cool': return '#2196f3';
        case 'Cute': return '#ff9800';
        case 'Smart': return '#4caf50';
        case 'Tough': return '#795548';
        default: return '#9c27b0';
    }
};

const MAX_LEARNERS_SHOWN = 16;

const MoveDetails = ({ data, moveName, allSpecies, onViewFullEntry, onJumpToSpecies }) => {
    const [contestRoll, setContestRoll] = useState(null);
    const learnedBy = useMemo(() => getSpeciesThatLearnMove(moveName, allSpecies), [moveName, allSpecies]);

    const rollAppeal = () => {
        if (!data.contestDice) return;
        const { count, sides, bonus } = parseDice(data.contestDice);
        if (!count || !sides) { toast.warning('Could not parse contest dice.'); return; }
        const rolls = [];
        for (let i = 0; i < count; i++) rolls.push(Math.floor(Math.random() * sides) + 1);
        const total = rolls.reduce((a, b) => a + b, 0) + bonus;
        setContestRoll({ rolls, bonus, total });
    };

    const copyResult = () => {
        if (!contestRoll) return;
        const text = `${moveName} (${data.contestType}) ${data.contestDice}: [${contestRoll.rolls.join(', ')}] = ${contestRoll.total}`;
        navigator.clipboard.writeText(text).then(() => toast.success('Result copied!')).catch(() => toast.error('Could not copy to clipboard'));
    };

    const copyDiscord = () => {
        if (!contestRoll) return;
        const lines = [
            `🎭 **Contest Appeal — ${data.contestType}**`,
            `**${moveName}** · ${data.contestDice}`,
            `🎲 [${contestRoll.rolls.join(', ')}] = **${contestRoll.total}**`,
        ];
        if (data.contestEffect) lines.push(`*${data.contestEffect}*`);
        navigator.clipboard.writeText(lines.join('\n')).then(() => toast.success('Discord message copied!')).catch(() => toast.error('Could not copy to clipboard'));
    };

    return (
    <div>
        {/* Type/Category badges */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
            <DetailBadge color={getTypeColor(data.type)}>
                {data.type}
            </DetailBadge>
            <DetailBadge color={data.category === 'Physical' ? '#f44336' : data.category === 'Special' ? '#2196f3' : '#9e9e9e'}>
                <MoveCategoryIcon category={data.category} /> {data.category}
            </DetailBadge>
            {data.frequency && (
                <DetailBadge color="#ff9800">
                    ⏱️ {data.frequency}
                </DetailBadge>
            )}
        </div>

        {/* Stats grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: '10px', marginBottom: '16px' }}>
            {data.damage && (
                <StatBox label="Damage" value={data.damage} color="#f44336" />
            )}
            {data.ac && (
                <StatBox label="Accuracy" value={data.ac} color="#2196f3" />
            )}
            {data.range && (
                <StatBox label="Range" value={data.range} color="#9c27b0" />
            )}
        </div>

        {data.effect && (
            <InfoBox label="Target / Effect" icon="🎯" variant="green">
                {data.effect}
            </InfoBox>
        )}

        {data.description && (
            <InfoBox label="Description" icon="📖" variant="default">
                {data.description}
            </InfoBox>
        )}

        {(data.contestType || data.contestEffect || data.contest) && (
            <InfoBox label="Contest" icon="🎭" variant="pink">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
                    {data.contestType && (
                        <DetailBadge color={getContestTypeColor(data.contestType)}>
                            {data.contestType}
                        </DetailBadge>
                    )}
                    {data.contestDice && (
                        <>
                            <span style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--color-pink)' }}>
                                🎲 {data.contestDice}
                            </span>
                            <button
                                onClick={rollAppeal}
                                style={{
                                    padding: '4px 12px', borderRadius: '8px', border: 'none',
                                    background: 'linear-gradient(135deg, var(--color-pink), #880e4f)',
                                    color: 'white', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer'
                                }}
                            >
                                Roll Appeal
                            </button>
                        </>
                    )}
                </div>
                {contestRoll && (
                    <div style={{
                        padding: '8px 12px', borderRadius: '8px', marginBottom: '8px',
                        background: 'var(--tint-pink-bg)', border: '1px solid var(--tint-pink-border)',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                            <span style={{ fontSize: '22px', fontWeight: '800', color: 'var(--color-pink)' }}>{contestRoll.total}</span>
                            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                                [{contestRoll.rolls.join(', ')}]{contestRoll.bonus !== 0 ? ` ${contestRoll.bonus > 0 ? '+' : ''}${contestRoll.bonus}` : ''}
                            </span>
                            <button onClick={rollAppeal} style={{ marginLeft: 'auto', background: 'none', border: '1px solid var(--tint-pink-border)', borderRadius: '6px', padding: '2px 8px', color: 'var(--color-pink)', fontSize: '11px', cursor: 'pointer' }}>Reroll</button>
                        </div>
                        <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                                onClick={copyResult}
                                title="Copy as plain text for the GM"
                                style={{ flex: 1, padding: '5px 8px', borderRadius: '6px', border: '1px solid var(--tint-pink-border)', background: 'var(--tint-pink-bg)', color: 'var(--color-pink)', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
                            >
                                📋 Copy Result
                            </button>
                            <button
                                onClick={copyDiscord}
                                title="Copy as a Discord-formatted message"
                                style={{ flex: 1, padding: '5px 8px', borderRadius: '6px', border: '1px solid #5865f266', background: 'rgba(88,101,242,0.08)', color: '#5865f2', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
                            >
                                💬 Discord
                            </button>
                        </div>
                    </div>
                )}
                {data.contestEffect && <div>{data.contestEffect}</div>}
                {data.contest && !data.contestType && <div>{data.contest}</div>}
            </InfoBox>
        )}

        {data.notes && (
            <InfoBox label="Notes" icon="📝" variant="orange">
                {data.notes}
            </InfoBox>
        )}

        {learnedBy.length > 0 && (
            <InfoBox label={`Learned by (${learnedBy.length})`} icon="🐾" variant="blue">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {learnedBy.slice(0, MAX_LEARNERS_SHOWN).map(species => (
                        <LinkBadge key={species} color="#2196f3" onClick={() => onJumpToSpecies?.(species)}>
                            {species}
                        </LinkBadge>
                    ))}
                    {learnedBy.length > MAX_LEARNERS_SHOWN && (
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)', alignSelf: 'center' }}>
                            +{learnedBy.length - MAX_LEARNERS_SHOWN} more
                        </span>
                    )}
                </div>
            </InfoBox>
        )}

        {onViewFullEntry && (
            <button
                onClick={onViewFullEntry}
                style={{
                    background: 'none', border: 'none', padding: 0, marginTop: '4px',
                    color: 'var(--color-purple)', fontSize: '13px', fontWeight: 'bold',
                    cursor: 'pointer', textDecoration: 'underline'
                }}
            >
                View full entry in Moves Database →
            </button>
        )}
    </div>
    );
};

export default MoveDetails;
