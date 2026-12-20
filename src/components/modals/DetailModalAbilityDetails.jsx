// ============================================================
// Detail Modal — Ability Details
// ============================================================

import { useMemo } from 'react';
import { getSpeciesWithAbility } from '../../utils/speciesFields.js';
import { InfoBox, DetailBadge, LinkBadge } from './detailModalShared.jsx';

const MAX_USERS_SHOWN = 16;

const AbilityDetails = ({ data, name, allSpecies, onViewFullEntry, onJumpToSpecies }) => {
    const description = typeof data === 'string' ? data : data?.effect || data?.description || null;
    const frequency = data?.frequency;
    const trigger = data?.trigger;
    const usableBy = useMemo(() => getSpeciesWithAbility(name, allSpecies), [name, allSpecies]);

    return (
        <div>
            {/* Frequency/Trigger badges if available */}
            {(frequency || trigger) && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
                    {frequency && (
                        <DetailBadge color="#9c27b0">
                            ⏱️ {frequency}
                        </DetailBadge>
                    )}
                    {trigger && (
                        <DetailBadge color="#e91e63">
                            ⚡ Trigger
                        </DetailBadge>
                    )}
                </div>
            )}

            {trigger && (
                <InfoBox label="Trigger" icon="⚡" variant="pink">
                    {trigger}
                </InfoBox>
            )}

            {description ? (
                <InfoBox label="Effect" icon="✨" variant="purple">
                    {description}
                </InfoBox>
            ) : (
                <div style={{
                    background: 'var(--bg-section)',
                    padding: '20px',
                    borderRadius: '12px',
                    border: '2px dashed var(--border-medium)',
                    textAlign: 'center',
                    color: 'var(--text-muted)'
                }}>
                    <span style={{ fontSize: '24px', display: 'block', marginBottom: '8px' }}>📋</span>
                    No description available for this ability.
                </div>
            )}

            {data?.notes && (
                <InfoBox label="Notes" icon="📝" variant="orange">
                    {data.notes}
                </InfoBox>
            )}

            {usableBy.length > 0 && (
                <InfoBox label={`Usable by (${usableBy.length})`} icon="🐾" variant="blue">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {usableBy.slice(0, MAX_USERS_SHOWN).map(species => (
                            <LinkBadge key={species} color="#2196f3" onClick={() => onJumpToSpecies?.(species)}>
                                {species}
                            </LinkBadge>
                        ))}
                        {usableBy.length > MAX_USERS_SHOWN && (
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)', alignSelf: 'center' }}>
                                +{usableBy.length - MAX_USERS_SHOWN} more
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
                    View full entry in Abilities →
                </button>
            )}
        </div>
    );
};

export default AbilityDetails;
