// ============================================================
// Modal Context
// ============================================================
// Manages the remaining modal state so modal open/close doesn't re-render
// the entire app tree — only components subscribed to ModalContext.
// confirmModal/showConfirm and detailModal/showDetail live in their own
// ConfirmModalContext/DetailModalContext (see those files) since they're
// consumed by far more components than any other modal here and would
// otherwise force those components to re-render on every unrelated modal.

import { createContext, useContext, useState, useCallback, useMemo } from 'react';

const ModalContext = createContext(null);

export const useModal = () => {
    const context = useContext(ModalContext);
    if (!context) {
        throw new Error('useModal must be used within ModalProvider');
    }
    return context;
};

export const ModalProvider = ({ children }) => {
    // Custom Feature Modal
    const [showCustomFeatureModal, setShowCustomFeatureModal] = useState(false);
    const [customFeature, setCustomFeature] = useState({
        name: '',
        category: 'Custom',
        prerequisites: '',
        frequency: '',
        trigger: '',
        target: '',
        effect: ''
    });

    // Custom Move Modal
    const [showCustomMoveModal, setShowCustomMoveModal] = useState(false);
    const [customMove, setCustomMove] = useState({
        name: '',
        type: 'Normal',
        category: 'Physical',
        frequency: 'At-Will',
        damage: '',
        range: 'Melee',
        effect: '',
        description: '',
        source: 'natural'
    });
    const [customMoveForPokemon, setCustomMoveForPokemon] = useState(null);

    // Custom Species Modal
    const [showCustomSpeciesModal, setShowCustomSpeciesModal] = useState(false);
    const [editingCustomSpeciesId, setEditingCustomSpeciesId] = useState(null);

    // Move Learning Modal
    const [showMoveLearnModal, setShowMoveLearnModal] = useState(false);
    const [moveLearnData, setMoveLearnData] = useState(null);
    const [pendingMoveLearn, setPendingMoveLearn] = useState([]);

    // Card Export Modal
    const [showCardModal, setShowCardModal] = useState(false);
    const [cardType, setCardType] = useState('trainer');
    const [selectedCardPokemon, setSelectedCardPokemon] = useState(null);

    // Bulk EXP Modal
    const [showBulkExpModal, setShowBulkExpModal] = useState(false);

    // Comparison Modal
    const [showComparisonModal, setShowComparisonModal] = useState(false);
    const [comparisonIds, setComparisonIds] = useState([]);

    const openComparison = useCallback((id1, id2) => {
        setComparisonIds([id1, id2]);
        setShowComparisonModal(true);
    }, []);

    const closeComparison = useCallback(() => {
        setShowComparisonModal(false);
        setComparisonIds([]);
    }, []);

    // Save/Load Modal
    const [showSaveLoadModal, setShowSaveLoadModal] = useState(false);
    const openSaveLoadModal  = useCallback(() => setShowSaveLoadModal(true),  []);
    const closeSaveLoadModal = useCallback(() => setShowSaveLoadModal(false), []);

    // Print Sheet Modal
    const [showPrintSheetModal, setShowPrintSheetModal] = useState(false);
    const openPrintSheet  = useCallback(() => setShowPrintSheetModal(true),  []);
    const closePrintSheet = useCallback(() => setShowPrintSheetModal(false), []);

    const value = useMemo(() => ({
        // Custom Feature Modal
        showCustomFeatureModal,
        setShowCustomFeatureModal,
        customFeature,
        setCustomFeature,

        // Custom Move Modal
        showCustomMoveModal,
        setShowCustomMoveModal,
        customMove,
        setCustomMove,
        customMoveForPokemon,
        setCustomMoveForPokemon,

        // Custom Species Modal
        showCustomSpeciesModal,
        setShowCustomSpeciesModal,
        editingCustomSpeciesId,
        setEditingCustomSpeciesId,

        // Move Learning Modal
        showMoveLearnModal,
        setShowMoveLearnModal,
        moveLearnData,
        setMoveLearnData,
        pendingMoveLearn,
        setPendingMoveLearn,

        // Card Export Modal
        showCardModal,
        setShowCardModal,
        cardType,
        setCardType,
        selectedCardPokemon,
        setSelectedCardPokemon,

        // Bulk EXP Modal
        showBulkExpModal,
        setShowBulkExpModal,

        // Comparison Modal
        showComparisonModal,
        setShowComparisonModal,
        comparisonIds,
        setComparisonIds,
        openComparison,
        closeComparison,

        // Save/Load Modal
        showSaveLoadModal,
        openSaveLoadModal,
        closeSaveLoadModal,

        // Print Sheet Modal
        showPrintSheetModal,
        openPrintSheet,
        closePrintSheet
    }), [
        showCustomFeatureModal, setShowCustomFeatureModal, customFeature, setCustomFeature,
        showCustomMoveModal, setShowCustomMoveModal, customMove, setCustomMove,
        customMoveForPokemon, setCustomMoveForPokemon,
        showCustomSpeciesModal, setShowCustomSpeciesModal, editingCustomSpeciesId, setEditingCustomSpeciesId,
        showMoveLearnModal, setShowMoveLearnModal, moveLearnData, setMoveLearnData,
        pendingMoveLearn, setPendingMoveLearn,
        showCardModal, setShowCardModal, cardType, setCardType, selectedCardPokemon, setSelectedCardPokemon,
        showBulkExpModal, setShowBulkExpModal,
        showComparisonModal, setShowComparisonModal, comparisonIds, setComparisonIds, openComparison, closeComparison,
        showSaveLoadModal, openSaveLoadModal, closeSaveLoadModal,
        showPrintSheetModal, openPrintSheet, closePrintSheet
    ]);

    return (
        <ModalContext.Provider value={value}>
            {children}
        </ModalContext.Provider>
    );
};

export default ModalContext;
