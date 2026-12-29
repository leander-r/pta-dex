// ============================================================
// Card Export Modal — Shared Design Tokens & Helper Components
// ============================================================
// Used by 2+ of the CardExportModal*Card.jsx files.

import { GAME_DATA } from '../../data/configs.js';

export const CARD_TOKENS = {
    fontSm: '10px',
    fontMd: '12px',
    fontLg: '14px',
    fontXl: '18px',
    radiusSm: '6px',
    radiusMd: '10px',
    radiusLg: '16px',
    statColors: {
        HP: '#ef5350',
        ATK: '#ff7043',
        DEF: '#66bb6a',
        SATK: '#42a5f5',
        SDEF: '#ab47bc',
        SPD: '#26c6da'
    },
    // Pokémon Showdown's category icons (no baked-in text, unlike its type badges) —
    // render identically across platforms, unlike OS-dependent emoji.
    categoryIcons: {
        Physical: 'https://play.pokemonshowdown.com/sprites/categories/Physical.png',
        Special: 'https://play.pokemonshowdown.com/sprites/categories/Special.png',
        Status: 'https://play.pokemonshowdown.com/sprites/categories/Status.png'
    },
    frequencyMap: {
        'At-Will': 'AW',
        'EOT': 'EOT',
        'Scene': 'SC',
        'Scene x2': 'SC×2',
        'Scene x3': 'SC×3',
        'Daily': 'DY',
        'Daily x2': 'DY×2',
        'Daily x3': 'DY×3'
    }
};

/** Horizontal colored bar showing stat magnitude */
export const StatBar = ({ label, value, maxStat, color, indicator }) => {
    const barPercent = Math.min((value / maxStat) * 100, 100);
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
            <span style={{
                fontSize: '10px',
                fontWeight: 700,
                width: '36px',
                textAlign: 'right',
                opacity: 0.95,
                flexShrink: 0
            }}>
                {label}
            </span>
            {indicator && (
                <span style={{
                    fontSize: '10px',
                    fontWeight: 800,
                    width: '14px',
                    textAlign: 'center',
                    color: indicator === '+' ? '#69f0ae' : '#ff8a80',
                    flexShrink: 0
                }}>
                    {indicator}
                </span>
            )}
            {!indicator && <span style={{ width: '14px', flexShrink: 0 }} />}
            <div style={{
                flex: 1,
                height: '10px',
                background: 'rgba(0,0,0,0.3)',
                borderRadius: '5px',
                overflow: 'hidden'
            }}>
                <div style={{
                    height: '100%',
                    width: `${barPercent}%`,
                    background: `linear-gradient(90deg, ${color}cc, ${color})`,
                    borderRadius: '5px',
                    boxShadow: `0 0 6px ${color}66`
                }} />
            </div>
            <span style={{
                fontSize: '11px',
                fontWeight: 800,
                width: '24px',
                textAlign: 'right',
                flexShrink: 0
            }}>
                {value}
            </span>
        </div>
    );
};

/** Rounded pill badge for features/skills */
export const PillTag = ({ text, color }) => (
    <span style={{
        display: 'inline-block',
        background: color || 'rgba(255,255,255,0.15)',
        padding: '3px 10px',
        borderRadius: '20px',
        fontSize: '10px',
        fontWeight: 600,
        margin: '2px 3px',
        border: '1px solid rgba(255,255,255,0.2)',
        whiteSpace: 'nowrap',
        // Safety net for unusually long free-text content (e.g. a long custom ribbon
        // name) so one pill can't stretch wide enough to overflow the card.
        maxWidth: '200px',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        verticalAlign: 'top'
    }}>
        {text}
    </span>
);

/** Uppercase label with decorative gradient line */
export const SectionHeader = ({ label, rightContent, color }) => (
    <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        marginBottom: '8px'
    }}>
        <span style={{
            fontSize: '11px',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '1.5px',
            opacity: 0.95,
            flexShrink: 0,
            color: color || 'inherit'
        }}>
            {label}
        </span>
        <div style={{
            flex: 1,
            height: '2px',
            background: `linear-gradient(90deg, ${color || 'rgba(255,255,255,0.4)'}, transparent)`,
            borderRadius: '1px'
        }} />
        {rightContent && (
            <span style={{
                fontSize: '10px',
                background: 'rgba(255,255,255,0.15)',
                padding: '2px 8px',
                borderRadius: '10px',
                fontWeight: 600,
                flexShrink: 0
            }}>
                {rightContent}
            </span>
        )}
    </div>
);

/** Returns '+' or '-' for nature buff/nerf on a given stat key */
export const getNatureIndicator = (nature, statKey) => {
    if (!nature || !GAME_DATA?.natures) return null;
    const natureData = GAME_DATA.natures[nature];
    if (!natureData) return null;
    if (natureData.buff === statKey) return '+';
    if (natureData.nerf === statKey) return '-';
    return null;
};

// Shared shiny-Pokémon gold-glow treatment — card exports render to a static image
// (not themed CSS), so these stay plain inline-style helpers rather than CSS classes,
// but both CardExportModal*Card.jsx files call the same functions instead of each
// hand-rolling their own near-duplicate glow values.
const SHINY_GOLD = '#ffd54a';

/** Border + boxShadow for a sprite container (e.g. the Pokémon-card avatar box). */
export const getShinyContainerStyle = (shiny) => shiny
    ? { border: `4px solid ${SHINY_GOLD}`, boxShadow: `0 0 20px 4px rgba(255,213,74,0.7), 0 6px 20px rgba(0,0,0,0.3)` }
    : { border: '4px solid rgba(255,255,255,0.5)', boxShadow: '0 6px 20px rgba(0,0,0,0.3)' };

/** CSS filter glow for a bare <img> sprite (no container border). */
export const getShinySpriteFilter = (shiny, baseFilter = '') => shiny
    ? `drop-shadow(0 0 5px ${SHINY_GOLD}) drop-shadow(0 0 2px #fff59d)${baseFilter ? ` ${baseFilter}` : ''}`
    : baseFilter || undefined;

/** Small corner sparkle badge marking a shiny sprite. */
export const ShinySparkleBadge = ({ offset = '-2px', fontSize = '13px' }) => (
    <span aria-hidden="true" style={{ position: 'absolute', top: offset, right: offset, fontSize, filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))', pointerEvents: 'none' }}>
        ✨
    </span>
);

/** Shortens frequency strings: "At-Will" -> "AW", "Battle - 2" -> "B-2", etc. */
export const getFrequencyAbbr = (frequency) => {
    if (!frequency) return '';
    if (CARD_TOKENS.frequencyMap[frequency]) return CARD_TOKENS.frequencyMap[frequency];
    // Handle "Battle - X" pattern
    const battleMatch = frequency.match(/^Battle\s*[-–]\s*(\d+)$/i);
    if (battleMatch) return `B-${battleMatch[1]}`;
    // Handle "Center" or other
    if (frequency.toLowerCase() === 'center') return 'CTR';
    return frequency.length > 4 ? frequency.substring(0, 3) : frequency;
};
