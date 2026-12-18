// ============================================================
// Detail Modal — Trainer Skill Details
// ============================================================

import { InfoBox, DetailBadge } from './detailModalShared.jsx';

// Hex values mirror --stat-* CSS vars (kept as hex for use in gradient template literals)
const getStatColor = (stat) => {
    const colors = {
        HP:   '#4caf50', // --stat-hp
        ATK:  '#f44336', // --stat-atk
        DEF:  '#2196f3', // --stat-def
        SATK: '#9c27b0', // --stat-satk
        SDEF: '#ff9800', // --stat-sdef
        SPD:  '#00bcd4', // --stat-spd
    };
    return colors[stat] || '#667eea'; // --color-purple
};

const SkillDetails = ({ data }) => (
    <div>
        {/* Stat badge with enhanced styling */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '16px', alignItems: 'center' }}>
            {data.stat && (
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 16px',
                    borderRadius: '12px',
                    background: `linear-gradient(135deg, ${getStatColor(data.stat)} 0%, ${getStatColor(data.stat)}dd 100%)`,
                    color: 'white',
                    fontWeight: '700',
                    fontSize: '14px',
                    boxShadow: `0 3px 8px ${getStatColor(data.stat)}40`
                }}>
                    <span style={{ fontSize: '16px' }}>📊</span>
                    Uses {data.stat}
                </div>
            )}
            {data.type && (
                <DetailBadge color="#667eea">
                    {data.type}
                </DetailBadge>
            )}
        </div>

        {/* Roll info */}
        {data.type === 'passive' ? (
            <div style={{
                background: 'var(--tint-purple-bg)',
                padding: '14px 16px',
                borderRadius: '12px',
                marginBottom: '12px',
                border: '2px solid var(--tint-purple-border)',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
            }}>
                <span style={{ fontSize: '24px' }}>✨</span>
                <div>
                    <div style={{ fontSize: '11px', color: 'var(--color-purple-dark)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Passive</div>
                    <div style={{ fontSize: '14px', fontWeight: '700', color: 'var(--color-purple-dark)' }}>No roll — automatic benefit</div>
                </div>
            </div>
        ) : (
            <div style={{
                background: 'var(--tint-blue-bg)',
                padding: '14px 16px',
                borderRadius: '12px',
                marginBottom: '12px',
                border: '2px solid var(--tint-blue-border)',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
            }}>
                <span style={{ fontSize: '24px' }}>🎲</span>
                <div>
                    <div style={{ fontSize: '11px', color: 'var(--info-text)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Roll (1d20)</div>
                    <div style={{ fontSize: '13px', fontWeight: '700', color: 'var(--info-text)' }}>No rank: 1d20 (no modifier)</div>
                    <div style={{ fontSize: '13px', color: 'var(--info-text)' }}>Rank 1: 1d20 + 2 + {data.stat} modifier</div>
                    <div style={{ fontSize: '13px', color: 'var(--info-text)' }}>Rank 2: 1d20 + 4 + 2× {data.stat} modifier</div>
                </div>
            </div>
        )}

        <InfoBox label="Description" icon="📖" variant="default">
            {data.description || 'No description available.'}
        </InfoBox>
    </div>
);

export default SkillDetails;
