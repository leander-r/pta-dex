// ============================================================
// Pokemon Card Component
// ============================================================

import { memo, useState } from 'react';
import { getTypeColor } from '../../utils/typeUtils.js';
import PokemonCardCollapsed from './PokemonCardCollapsed.jsx';
import PokemonCardHeader from './PokemonCardHeader.jsx';
import PokemonCardInfoTab from './PokemonCardInfoTab.jsx';
import PokemonCardStatsTab from './PokemonCardStatsTab.jsx';
import PokemonCardMovesTab from './PokemonCardMovesTab.jsx';
import PokemonCardSkillsTab from './PokemonCardSkillsTab.jsx';
import PokemonCardEvolutionTab from './PokemonCardEvolutionTab.jsx';

// Module-scoped (not per-Pokémon) so a freshly-opened card — one just added, or one
// whose edit view hasn't mounted yet this session — starts on whichever tab the player
// was most recently working in, instead of always resetting to Info.
let lastUsedEditTab = 'info';

const PokemonCard = ({
    // Pokemon-specific props (must be passed per-card)
    pokemon,
    isEditing,
    setEditing,
    updatePokemon,
    restorePokemon,
    deletePokemon,
    isInParty,
    canMoveToParty,
    onMoveToParty,
    onMoveToReserve,
    onMoveUp,
    onMoveDown,
    canMoveUp,
    canMoveDown,
    evolvePokemon,
    devolvePokemon,
    // Drag-and-drop props
    isDragging,
    isDragOver,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    // Compare mode props
    compareMode,
    isCompareSelected,
    onToggleCompare
}) => {
    const [editTab, setEditTabState] = useState(() => lastUsedEditTab);
    const setEditTab = (tab) => { lastUsedEditTab = tab; setEditTabState(tab); };

    const primaryType = pokemon.types?.[0] || 'Normal';
    const secondaryType = pokemon.types?.[1] || null;
    const primaryColor = getTypeColor(primaryType);
    const secondaryColor = secondaryType ? getTypeColor(secondaryType) : primaryColor;

    // Collapsed view
    if (!isEditing) {
        return (
            <PokemonCardCollapsed
                pokemon={pokemon}
                setEditing={setEditing}
                setEditTab={setEditTab}
                isInParty={isInParty}
                canMoveToParty={canMoveToParty}
                onMoveToParty={onMoveToParty}
                onMoveToReserve={onMoveToReserve}
                onMoveUp={onMoveUp}
                onMoveDown={onMoveDown}
                canMoveUp={canMoveUp}
                canMoveDown={canMoveDown}
                isDragging={isDragging}
                isDragOver={isDragOver}
                onDragStart={onDragStart}
                onDragOver={onDragOver}
                onDrop={onDrop}
                onDragEnd={onDragEnd}
                compareMode={compareMode}
                isCompareSelected={isCompareSelected}
                onToggleCompare={onToggleCompare}
            />
        );
    }

    // Expanded/Editing view
    return (
        <div
            className="pokemon-card pokemon-card-expanded"
            style={{
                '--type-primary': primaryColor,
                '--type-secondary': secondaryColor,
                '--type-shadow-color': `${primaryColor}33`,
                borderLeft: `4px solid ${primaryColor}`,
                borderRight: secondaryType ? `4px solid ${secondaryColor}` : 'none'
            }}
        >
            <PokemonCardHeader
                pokemon={pokemon}
                updatePokemon={updatePokemon}
                setEditing={setEditing}
                restorePokemon={restorePokemon}
                editTab={editTab}
                setEditTab={setEditTab}
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
                secondaryType={secondaryType}
            />

            {/* Tab Content — a faint type-tinted wash bleeds down from the header so
                the type identity carries past the 4px side borders, fading to the
                plain surface before it could affect content legibility. */}
            <div style={{
                padding: '15px',
                overflowY: 'auto',
                maxHeight: 'calc(100vh - 240px)',
                background: `linear-gradient(180deg, var(--type-shadow-color) 0%, transparent 140px)`
            }}>

                {editTab === 'info' && (
                    <PokemonCardInfoTab pokemon={pokemon} updatePokemon={updatePokemon} deletePokemon={deletePokemon} />
                )}

                {editTab === 'stats' && (
                    <PokemonCardStatsTab pokemon={pokemon} updatePokemon={updatePokemon} setEditing={setEditing} />
                )}

                {editTab === 'moves' && (
                    <PokemonCardMovesTab pokemon={pokemon} updatePokemon={updatePokemon} isInParty={isInParty} />
                )}

                {editTab === 'skills' && (
                    <PokemonCardSkillsTab pokemon={pokemon} onJumpToInfo={() => setEditTab('info')} />
                )}

                {editTab === 'evolution' && (
                    <PokemonCardEvolutionTab
                        pokemon={pokemon}
                        evolvePokemon={evolvePokemon}
                        devolvePokemon={devolvePokemon}
                        onJumpToInfo={() => setEditTab('info')}
                    />
                )}
            </div>

        </div>
    );
};

export default memo(PokemonCard);
