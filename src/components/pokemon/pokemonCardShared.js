// ============================================================
// Pokemon Card — Shared Constants
// ============================================================
// Used by 2+ of the PokemonCard* files (collapsed tile, expanded header,
// Info tab) — kept here instead of duplicated so loyalty colors/labels and
// the tile overflow-menu styling can't drift apart between them.

export const LOYALTY_COLORS = ['var(--color-danger-text)', 'var(--poke-orange)', 'var(--loyalty-neutral)', 'var(--color-success-text)', 'var(--poke-blue)'];
export const LOYALTY_LABELS = ['Defiant', 'Wary', 'Neutral', 'Friendly', 'Loyal'];

// Pokemon type colors for filter chips — used by the Info tab's species-type
// filters and the Moves tab's move-type filter.
export const POKEMON_TYPES_LIST = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'];

export const tileMenuStyle = {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: '4px',
    zIndex: 20,
    background: 'var(--species-dropdown-bg)',
    border: '1px solid var(--border-medium)',
    borderRadius: '8px',
    boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
    padding: '4px',
    minWidth: '160px',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
};

export const tileMenuItemStyle = {
    padding: '7px 10px',
    border: 'none',
    borderRadius: '5px',
    background: 'transparent',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: 'bold',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    color: 'var(--collapsed-btn-text)',
    whiteSpace: 'nowrap',
    textAlign: 'left',
    width: '100%'
};
