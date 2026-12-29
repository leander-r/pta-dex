// ============================================================
// Move Category Icon
// ============================================================
// Pokémon Showdown's category icons have no baked-in text (unlike its type
// badges), so they render identically across platforms — unlike the emoji
// this replaces, which looked different per OS. Single source so the app
// doesn't end up with multiple inconsistent category-icon sets again.

export const CATEGORY_ICON_URLS = {
    Physical: 'https://play.pokemonshowdown.com/sprites/categories/Physical.png',
    Special: 'https://play.pokemonshowdown.com/sprites/categories/Special.png',
    Status: 'https://play.pokemonshowdown.com/sprites/categories/Status.png'
};

const MoveCategoryIcon = ({ category, size = '10px' }) => (
    <img
        src={CATEGORY_ICON_URLS[category] || CATEGORY_ICON_URLS.Status}
        alt=""
        onError={e => { e.target.style.visibility = 'hidden'; }}
        style={{ height: size, width: 'auto', imageRendering: 'pixelated', borderRadius: '2px', verticalAlign: 'middle' }}
    />
);

export default MoveCategoryIcon;
