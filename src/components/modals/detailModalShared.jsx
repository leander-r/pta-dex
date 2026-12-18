// ============================================================
// Detail Modal — Shared Presentational Pieces
// ============================================================
// Used by 2+ of the DetailModal*Details.jsx files.

// Shared styles for info boxes
export const InfoBox = ({ label, icon, children, variant = 'default' }) => {
    const variants = {
        default: { bg: 'var(--bg-section)',       border: 'var(--border-light)',        labelColor: 'var(--text-muted)',        textColor: 'var(--text-primary)' },
        orange:  { bg: 'var(--tint-orange-bg)',   border: 'var(--tint-orange-border)',  labelColor: 'var(--poke-orange-dark)',  textColor: 'var(--text-primary)' },
        purple:  { bg: 'var(--tint-purple-bg)',   border: 'var(--tint-purple-border)',  labelColor: 'var(--color-purple)',      textColor: 'var(--text-primary)' },
        blue:    { bg: 'var(--tint-blue-bg)',     border: 'var(--tint-blue-border)',    labelColor: 'var(--info-text)',         textColor: 'var(--text-primary)' },
        green:   { bg: 'var(--tint-success-bg)',  border: 'var(--success-border)',      labelColor: 'var(--success-text)',      textColor: 'var(--text-primary)' },
        red:     { bg: 'var(--tint-fail-bg)',     border: 'var(--tint-fail-border)',    labelColor: 'var(--color-danger-text)', textColor: 'var(--text-primary)' },
        pink:    { bg: 'var(--tint-pink-bg)',     border: 'var(--tint-pink-border)',    labelColor: 'var(--color-pink)',        textColor: 'var(--text-primary)' },
    };
    const v = variants[variant] || variants.default;
    return (
        <div style={{
            background: v.bg,
            padding: '14px 16px',
            borderRadius: '12px',
            marginBottom: '12px',
            border: `2px solid ${v.border}`,
            position: 'relative'
        }}>
            <div style={{
                fontSize: '11px',
                color: v.labelColor,
                fontWeight: '700',
                marginBottom: '6px',
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
            }}>
                {icon && <span>{icon}</span>}
                {label}
            </div>
            <div style={{ fontSize: '14px', lineHeight: '1.6', color: v.textColor }}>
                {children}
            </div>
        </div>
    );
};

// Stat box for move stats
export const StatBox = ({ label, value, color }) => (
    <div style={{
        background: `linear-gradient(135deg, ${color}15 0%, ${color}08 100%)`,
        padding: '12px',
        borderRadius: '10px',
        textAlign: 'center',
        border: `2px solid ${color}30`,
        transition: 'transform 0.2s ease, box-shadow 0.2s ease'
    }}>
        <div style={{ fontSize: '10px', color: color, fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</div>
        <div style={{ fontSize: '18px', fontWeight: '800', color: color, marginTop: '4px' }}>{value}</div>
    </div>
);

// Badge component for tags
export const DetailBadge = ({ children, color, textColor = 'white' }) => (
    <span style={{
        padding: '5px 14px',
        borderRadius: '20px',
        fontSize: '12px',
        fontWeight: '700',
        background: `linear-gradient(135deg, ${color} 0%, ${color}dd 100%)`,
        color: textColor,
        boxShadow: `0 2px 4px ${color}40`,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px'
    }}>
        {children}
    </span>
);

// Clickable variant of DetailBadge — used to drill into a related class/feature
export const LinkBadge = ({ children, color, onClick }) => (
    <span
        onClick={onClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onClick())}
        style={{ cursor: 'pointer' }}
    >
        <DetailBadge color={color}>{children} ↗</DetailBadge>
    </span>
);
