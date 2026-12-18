// ============================================================
// Detail Modal — Feature Details
// ============================================================

import { InfoBox, DetailBadge } from './detailModalShared.jsx';

const FeatureDetails = ({ data, name }) => {
    // Handle missing data gracefully
    if (!data) {
        return (
            <div style={{
                background: 'var(--bg-section)',
                padding: '24px',
                borderRadius: '12px',
                border: '2px dashed var(--border-medium)',
                textAlign: 'center'
            }}>
                <span style={{ fontSize: '32px', display: 'block', marginBottom: '12px' }}>📋</span>
                <div style={{ fontSize: '14px', lineHeight: '1.6', color: 'var(--text-secondary)' }}>
                    Feature data not found in database.<br />
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>This feature may be custom or from an external source.</span>
                </div>
            </div>
        );
    }

    return (
        <div>
            {/* Badges */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
                {data.category && (
                    <DetailBadge color="#667eea">
                        📁 {data.category}
                    </DetailBadge>
                )}
                {data.isBase && (
                    <DetailBadge color="#ff9800">
                        ⭐ Base Feature
                    </DetailBadge>
                )}
                {data.frequency && (
                    <DetailBadge color="#4caf50">
                        ⏱️ {data.frequency}
                    </DetailBadge>
                )}
            </div>

            {data.prerequisites && (
                <InfoBox label="Prerequisites" icon="🔒" variant="orange">
                    {data.prerequisites}
                </InfoBox>
            )}

            {data.trigger && (
                <InfoBox label="Trigger" icon="⚡" variant="pink">
                    {data.trigger}
                </InfoBox>
            )}

            {data.target && (
                <InfoBox label="Target" icon="🎯" variant="blue">
                    {data.target}
                </InfoBox>
            )}

            {data.effect && (
                <InfoBox label="Effect" icon="✨" variant="purple">
                    {data.effect}
                </InfoBox>
            )}

            {data.description && !data.effect && (
                <InfoBox label="Description" icon="📖" variant="default">
                    {data.description}
                </InfoBox>
            )}
        </div>
    );
};

export default FeatureDetails;
