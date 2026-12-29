// ============================================================
// Card Export Modal Component
// ============================================================
// Modal for exporting trainer/team/pokemon cards as images or text

import React from 'react';
import { getTypeColor } from '../../utils/typeUtils.js';
import { getPokemonDisplayImage } from '../../utils/pokemonSprite.js';
import { copyToClipboard, downloadCardAsImage } from '../../utils/exportUtils.js';
import toast from '../../utils/toast.js';
import useModalKeyboard from '../../hooks/useModalKeyboard.js';
import useTabListKeyboard from '../../hooks/useTabListKeyboard.js';
import { useModal, useConfirmModal, useTrainerContext, usePokemonContext, useData } from '../../contexts/index.js';
import TrainerCard from './CardExportModalTrainerCard.jsx';
import TeamCard from './CardExportModalTeamCard.jsx';
import PokemonCard from './CardExportModalPokemonCard.jsx';

/**
 * CardExportModal - Modal for exporting trainer/team/pokemon cards as images or text
 * Uses UIContext for modal state, TrainerContext for trainer, PokemonContext for pokemon, DataContext for export functions
 */
const CardExportModal = () => {
    // Get from contexts
    const { showCardModal, setShowCardModal, cardType, setCardType, selectedCardPokemon, setSelectedCardPokemon } = useModal();
    const { showConfirm } = useConfirmModal();
    const { trainer } = useTrainerContext();
    const { party, reserve } = usePokemonContext();
    const { exportTrainerText, exportTeamText, exportPokemonText } = useData();

    const [isExporting, setIsExporting] = React.useState(false);
    const handleTabKeyDown = useTabListKeyboard();

    // Combine party and reserve for all pokemon
    const allPokemon = [...(party || []), ...(reserve || [])];

    const handleClose = () => setShowCardModal(false);

    const { modalRef } = useModalKeyboard(showCardModal, handleClose);

    if (!showCardModal) return null;

    const handleCopyText = () => {
        let text = '';
        if (cardType === 'trainer') {
            text = exportTrainerText(trainer);
        } else if (cardType === 'team') {
            text = exportTeamText(trainer, party);
        } else if (selectedCardPokemon) {
            text = exportPokemonText(selectedCardPokemon);
        }
        if (text) copyToClipboard(text);
    };

    const handleDownloadImage = async () => {
        let cardId, filename;
        if (cardType === 'trainer') {
            cardId = 'trainerCardExport';
            filename = `${trainer.name || 'trainer'}-card`;
        } else if (cardType === 'team') {
            cardId = 'teamCardExport';
            filename = `${trainer.name || 'trainer'}-team-card`;
        } else {
            cardId = 'pokemonCardExport';
            filename = `${selectedCardPokemon?.name || 'pokemon'}-card`;
        }
        setIsExporting(true);
        try {
            await downloadCardAsImage(cardId, filename);
            toast.success('Card saved!');
        } catch (err) {
            const cardText = err.cardText || '';
            showConfirm({
                title: 'Export Failed',
                message: 'Image export failed. Would you like to copy the card data as text instead?',
                confirmLabel: 'Copy Text',
                onConfirm: async () => {
                    try {
                        await navigator.clipboard.writeText(cardText);
                        toast.success('Card data copied to clipboard!');
                    } catch {
                        toast.error('Export failed. Try taking a screenshot manually (Print Screen key).');
                    }
                }
            });
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="modal-overlay" onClick={handleClose} role="presentation">
            <div
                ref={modalRef}
                className="modal"
                style={{ maxWidth: `min(calc(100vw - 20px), ${cardType === 'team' ? '680px' : '550px'})`, maxHeight: 'min(90vh, 700px)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
                onClick={e => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="card-export-modal-title"
            >
                <div
                    className="modal-header"
                    style={{
                        background: 'linear-gradient(135deg, var(--poke-orange), var(--poke-orange-light))',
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
                        id="card-export-modal-title"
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
                        <span style={{ fontSize: '22px' }}>📇</span>
                        Export Character Card
                    </h3>
                    <button
                        onClick={handleClose}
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
                            width: '36px',
                            height: '36px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.2s ease',
                            fontWeight: 'bold'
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

                {/* Scrollable content: tabs + card preview */}
                <div className="modal-body" style={{ overflowY: 'auto', flex: 1, padding: '20px 25px' }}>
                    <div role="tablist" className="tabs" onKeyDown={handleTabKeyDown}>
                        <button
                            role="tab"
                            aria-selected={cardType === 'trainer'}
                            tabIndex={cardType === 'trainer' ? 0 : -1}
                            className={`tab ${cardType === 'trainer' ? 'active' : ''}`}
                            onClick={() => setCardType('trainer')}
                        >
                            Trainer
                        </button>
                        <button
                            role="tab"
                            aria-selected={cardType === 'team'}
                            tabIndex={cardType === 'team' ? 0 : -1}
                            className={`tab ${cardType === 'team' ? 'active' : ''}`}
                            onClick={() => setCardType('team')}
                        >
                            Team Card
                        </button>
                        <button
                            role="tab"
                            aria-selected={cardType === 'pokemon'}
                            tabIndex={cardType === 'pokemon' ? 0 : -1}
                            className={`tab ${cardType === 'pokemon' ? 'active' : ''}`}
                            onClick={() => setCardType('pokemon')}
                        >
                            Pokémon
                        </button>
                    </div>

                    {cardType === 'pokemon' && (
                        <div className="mt-10 detail-tile-grid" role="group" aria-label="Select a Pokémon" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))' }}>
                            {allPokemon.map(p => {
                                const isSelected = selectedCardPokemon?.id === p.id;
                                const primaryColor = getTypeColor(p.types?.[0] || 'Normal');
                                return (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => setSelectedCardPokemon(p)}
                                        aria-pressed={isSelected}
                                        className="detail-tile"
                                        style={{
                                            borderTop: `3px solid ${primaryColor}`,
                                            boxShadow: isSelected ? `0 0 0 2px ${primaryColor}, var(--shadow-sm)` : undefined
                                        }}
                                    >
                                        <img
                                            src={getPokemonDisplayImage(p)}
                                            alt=""
                                            style={{ width: '44px', height: '44px', imageRendering: 'pixelated' }}
                                            onError={e => { e.target.style.visibility = 'hidden'; }}
                                        />
                                        <span style={{ fontWeight: 'bold', fontSize: '13px', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {p.name}
                                        </span>
                                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Lv.{p.level}</span>
                                    </button>
                                );
                            })}
                            {allPokemon.length === 0 && (
                                <div style={{ gridColumn: '1 / -1', padding: '12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                                    No Pokémon available.
                                </div>
                            )}
                        </div>
                    )}

                    {/* Card previews */}
                    <div style={{ marginTop: '16px' }}>
                        {cardType === 'trainer' && (
                            <TrainerCard trainer={trainer} pokemon={allPokemon} />
                        )}
                        {cardType === 'team' && (
                            <TeamCard trainer={trainer} party={party} />
                        )}
                        {cardType === 'pokemon' && selectedCardPokemon && (
                            <PokemonCard poke={selectedCardPokemon} />
                        )}
                        {cardType === 'pokemon' && !selectedCardPokemon && (
                            <div className="empty-state">
                                <p>Select a Pokémon above to preview their card</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Action Buttons — pinned footer */}
                <div style={{
                    display: 'flex',
                    gap: '10px',
                    justifyContent: 'flex-end',
                    padding: '12px 25px 20px',
                    borderTop: '1px solid var(--border-color, rgba(0,0,0,0.1))',
                    flexWrap: 'wrap',
                    flexShrink: 0
                }}>
                    <button
                        className="btn btn-secondary"
                        onClick={handleCopyText}
                        disabled={cardType === 'pokemon' && !selectedCardPokemon}
                    >
                        📋 Copy Text
                    </button>
                    <button
                        className="btn btn-primary"
                        onClick={handleDownloadImage}
                        disabled={(cardType === 'pokemon' && !selectedCardPokemon) || isExporting}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                    >
                        {isExporting && (
                            <span aria-hidden="true" style={{
                                width: '14px', height: '14px',
                                border: '2px solid rgba(255,255,255,0.4)',
                                borderTopColor: 'white',
                                borderRadius: '50%',
                                animation: 'spin 0.8s linear infinite',
                                display: 'inline-block'
                            }} />
                        )}
                        {isExporting ? 'Exporting…' : '📷 Download Image'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CardExportModal;
