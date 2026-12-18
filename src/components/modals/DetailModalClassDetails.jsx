// ============================================================
// Detail Modal — Trainer Class Details
// ============================================================

import { GAME_DATA } from '../../data/configs.js';
import { InfoBox, DetailBadge, LinkBadge } from './detailModalShared.jsx';

const ClassDetails = ({ data, name, showDetail }) => {
    if (!data) {
        return (
            <div style={{
                background: 'var(--bg-section)',
                padding: '24px',
                borderRadius: '12px',
                border: '2px dashed var(--border-medium)',
                textAlign: 'center'
            }}>
                <span style={{ fontSize: '32px', display: 'block', marginBottom: '12px' }}>🎓</span>
                <div style={{ fontSize: '14px', lineHeight: '1.6', color: 'var(--text-secondary)' }}>
                    Class data not found in database.
                </div>
            </div>
        );
    }

    const isBase = data.type === 'base';
    const featureEntries = Object.entries(GAME_DATA.features || {}).filter(([, f]) => f.category === name);
    const STAT_LABELS = { hp: 'HP', atk: 'ATK', def: 'DEF', satk: 'SATK', sdef: 'SDEF', spd: 'SPD' };

    return (
        <div>
            {/* Badges */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
                <DetailBadge color={isBase ? '#667eea' : '#9c27b0'}>
                    {isBase ? '🎓 Base Class' : '⭐ Advanced Class'}
                </DetailBadge>
                {isBase && (data.preferredStats || []).map(stat => (
                    <DetailBadge key={stat} color="#4facfe">{STAT_LABELS[stat] || stat.toUpperCase()}</DetailBadge>
                ))}
            </div>

            {data.description && (
                <InfoBox label="Description" icon="📖" variant="default">
                    {data.description}
                </InfoBox>
            )}

            {!isBase && data.baseClass && (
                <InfoBox label="Base Class" icon="🔗" variant="purple">
                    <LinkBadge color="#667eea" onClick={() => showDetail('trainerClass', data.baseClass, GAME_DATA.trainerClasses?.[data.baseClass])}>
                        {data.baseClass}
                    </LinkBadge>
                    <div style={{ marginTop: '8px', fontSize: '13px' }}>
                        Advanced Classes are normally picked up from this Base Class. They can also be taken via
                        Cross-Classing without owning the Base Class first, at a higher barrier of entry.
                    </div>
                </InfoBox>
            )}

            {data.skillPool && data.skillPool.length > 0 && (
                <InfoBox label={`Skill Pool — choose ${data.skillCount || 1}`} icon="🎯" variant="blue">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {data.skillPool.map(skill => (
                            <DetailBadge key={skill} color="#4facfe">{skill}</DetailBadge>
                        ))}
                    </div>
                </InfoBox>
            )}

            {isBase && (data.advancedClasses || []).length > 0 && (
                <InfoBox label="Advanced Classes" icon="🌳" variant="purple">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {data.advancedClasses.map(adv => (
                            <LinkBadge key={adv} color="#9c27b0" onClick={() => showDetail('trainerClass', adv, GAME_DATA.trainerClasses?.[adv])}>
                                {adv}
                            </LinkBadge>
                        ))}
                    </div>
                </InfoBox>
            )}

            {featureEntries.length > 0 && (
                <InfoBox label="Class Features" icon="⚡" variant="green">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {featureEntries.map(([fname, fdata]) => (
                            <LinkBadge key={fname} color={fdata.isBase ? '#ff9800' : '#4caf50'} onClick={() => showDetail('feature', fname, fdata)}>
                                {fname}{fdata.isBase ? ' (Base)' : ''}
                            </LinkBadge>
                        ))}
                    </div>
                </InfoBox>
            )}
        </div>
    );
};

export default ClassDetails;
