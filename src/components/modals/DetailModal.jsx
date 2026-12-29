// ============================================================
// Detail Modal Component
// ============================================================
// Shows full info for moves, features, abilities, skills, items.
// The actual per-type layout lives in sibling DetailModal*Details.jsx
// files — this is just the modal chrome + type dispatch.

import { getTypeColor, getTypeIcon } from '../../utils/typeUtils.js';
import useModalKeyboard from '../../hooks/useModalKeyboard.js';
import { useDetailModal, usePokedex, useUI, useFilter } from '../../contexts/index.js';
import MoveDetails from './DetailModalMoveDetails.jsx';
import FeatureDetails from './DetailModalFeatureDetails.jsx';
import ClassDetails from './DetailModalClassDetails.jsx';
import AbilityDetails from './DetailModalAbilityDetails.jsx';
import SkillDetails from './DetailModalSkillDetails.jsx';
import PokemonSkillDetails from './DetailModalPokemonSkillDetails.jsx';
import ItemDetails from './DetailModalItemDetails.jsx';

const DetailModal = () => {
    // Get state from context
    const { detailModal, setDetailModal, showDetail } = useDetailModal();
    const { pokedex, customSpecies } = usePokedex();
    const { setActiveTab, setReferenceTab, setPokedexJumpTarget } = useUI();
    const { setMovesFilter, setAbilitiesFilter } = useFilter();
    const closeModal = () => setDetailModal({ show: false, type: '', name: '', data: null });

    const { modalRef } = useModalKeyboard(detailModal.show, closeModal);

    if (!detailModal.show) return null;

    const allSpecies = [...pokedex, ...(customSpecies || [])];

    // "View full entry" — jumps out of this drill-down popup to the actual Reference
    // sub-section with the search box pre-filled, for when the quick view here isn't
    // enough (e.g. checking a move's contest stats across the whole database).
    const viewFullEntry = (section, name) => {
        if (section === 'moves') setMovesFilter(prev => ({ ...prev, search: name }));
        else setAbilitiesFilter(prev => ({ ...prev, search: name }));
        setReferenceTab(section);
        setActiveTab('reference');
        closeModal();
    };

    // A species name in a "Learned by" / "Usable by" list jumps to its full Pokédex
    // entry — same mechanism as the "View in Pokédex" links used elsewhere in the app.
    const jumpToSpecies = (speciesName) => {
        setPokedexJumpTarget(speciesName);
        setActiveTab('reference');
        closeModal();
    };

    // Moves get a gradient from their actual elemental type (meaningful game data);
    // every other detail type shares the app's one brand gradient rather than each
    // having its own arbitrary one-off hex pair.
    const getHeaderBackground = () => detailModal.type === 'move'
        ? `linear-gradient(135deg, ${getTypeColor(detailModal.data?.type)}, ${getTypeColor(detailModal.data?.type)}dd)`
        : 'var(--gradient-purple)';

    const getIcon = () => {
        switch (detailModal.type) {
            case 'move': return getTypeIcon(detailModal.data?.type) || '⚔️';
            case 'feature': return '⚡';
            case 'trainerClass': return '🎓';
            case 'ability': return '✨';
            case 'skill': return '🎯';
            case 'pokemonSkill': return '🐾';
            case 'item': return '🎒';
            default: return '📋';
        }
    };

    return (
        // DetailModal is a drill-down popup meant to be opened from within any other
        // already-open modal (ComparisonModal, MoveLearnModal, CustomSpeciesModal,
        // etc.) — all modals share the same z-index (2000) and stack by DOM order,
        // so without an explicit bump here DetailModal can render invisibly behind
        // whichever modal is later in ModalsContainer's JSX order.
        <div className="modal-overlay" onClick={closeModal} role="presentation" style={{ zIndex: 10001 }}>
            <div
                ref={modalRef}
                className="modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="detail-modal-title"
                style={{ maxWidth: 'min(95vw, 550px)', width: '100%', maxHeight: 'min(90vh, 700px)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
                onClick={e => e.stopPropagation()}
            >
                <div
                    className="modal-header"
                    style={{
                        background: getHeaderBackground(),
                        color: 'white',
                        margin: '-25px -25px 0 -25px',
                        padding: '18px 20px',
                        borderRadius: '17px 17px 0 0',
                        borderBottom: 'none',
                        position: 'relative',
                        zIndex: 2
                    }}
                >
                    <h3
                        id="detail-modal-title"
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            margin: 0,
                            fontSize: '18px',
                            fontWeight: '800',
                            textShadow: '0 1px 2px rgba(0,0,0,0.2)'
                        }}
                    >
                        <span style={{ fontSize: '22px' }}>{getIcon()}</span>
                        {detailModal.name}
                    </h3>
                    <button
                        onClick={closeModal}
                        aria-label="Close modal"
                        title="Close"
                        className="modal-close-btn"
                        style={{
                            background: 'rgba(255,255,255,0.2)',
                            border: '2px solid rgba(255,255,255,0.3)',
                            fontSize: '18px',
                            cursor: 'pointer',
                            color: 'white',
                            borderRadius: '50%',
                            width: '40px',
                            height: '40px',
                            minWidth: '40px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.2s ease',
                            fontWeight: 'bold',
                            flexShrink: 0
                        }}
                        onMouseEnter={(e) => {
                            e.target.style.background = 'rgba(255,255,255,0.35)';
                            e.target.style.transform = 'rotate(90deg)';
                        }}
                        onMouseLeave={(e) => {
                            e.target.style.background = 'rgba(255,255,255,0.2)';
                            e.target.style.transform = 'rotate(0deg)';
                        }}
                    >
                        ×
                    </button>
                </div>

                <div className="p-20 modal-body" style={{ overflowY: 'auto', flex: 1, padding: '20px 25px' }}>
                    {/* Move Details */}
                    {detailModal.type === 'move' && detailModal.data && (
                        <MoveDetails
                            data={detailModal.data}
                            moveName={detailModal.name}
                            allSpecies={allSpecies}
                            onViewFullEntry={() => viewFullEntry('moves', detailModal.name)}
                            onJumpToSpecies={jumpToSpecies}
                        />
                    )}

                    {/* Feature Details */}
                    {detailModal.type === 'feature' && (
                        <FeatureDetails data={detailModal.data} name={detailModal.name} />
                    )}

                    {/* Trainer Class Details */}
                    {detailModal.type === 'trainerClass' && (
                        <ClassDetails data={detailModal.data} name={detailModal.name} showDetail={showDetail} />
                    )}

                    {/* Ability Details */}
                    {detailModal.type === 'ability' && (
                        <AbilityDetails
                            data={detailModal.data}
                            name={detailModal.name}
                            allSpecies={allSpecies}
                            onViewFullEntry={() => viewFullEntry('abilities', detailModal.name)}
                            onJumpToSpecies={jumpToSpecies}
                        />
                    )}

                    {/* Skill Details */}
                    {detailModal.type === 'skill' && detailModal.data && (
                        <SkillDetails data={detailModal.data} />
                    )}

                    {/* Pokemon Skill Details */}
                    {detailModal.type === 'pokemonSkill' && (
                        <PokemonSkillDetails data={detailModal.data} name={detailModal.name} />
                    )}

                    {/* Item Details */}
                    {detailModal.type === 'item' && detailModal.data && (
                        <ItemDetails data={detailModal.data} />
                    )}
                </div>
            </div>
        </div>
    );
};

export default DetailModal;
