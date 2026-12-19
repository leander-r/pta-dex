// ============================================================
// Contest Ribbon Types
// ============================================================
// Single source of truth for the 5 fixed contest categories — previously
// redefined independently in 6 different files across 3 different shapes
// (object array, [key, icon] tuples, plain key-string array), which had
// already drifted into disagreement between the tuple and plain-array copies.

export const RIBBON_TYPES = [
    { key: 'cool',   icon: '😎', label: 'Cool'   },
    { key: 'beauty', icon: '💎', label: 'Beauty' },
    { key: 'cute',   icon: '🌸', label: 'Cute'   },
    { key: 'smart',  icon: '🔮', label: 'Smart'  },
    { key: 'tough',  icon: '💪', label: 'Tough'  },
];

export const RIBBON_KEYS = RIBBON_TYPES.map(r => r.key);
