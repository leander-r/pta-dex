// ============================================================
// Detail Modal Context
// ============================================================
// Split out of ModalContext: showDetail is called from reference-tab list
// rows (abilities, moves, trainer classes/features, Pokédex entries) plus
// several cards/panels — components that are frequently mounted and only
// need the stable showDetail callback, not the modal's own open/closed
// state. Isolating it here avoids re-rendering all of those on every
// unrelated modal open/close.

import { createContext, useContext, useState, useCallback, useMemo } from 'react';

const DetailModalContext = createContext(null);

export const useDetailModal = () => {
    const context = useContext(DetailModalContext);
    if (!context) {
        throw new Error('useDetailModal must be used within DetailModalProvider');
    }
    return context;
};

export const DetailModalProvider = ({ children }) => {
    const [detailModal, setDetailModal] = useState({
        show: false,
        type: '',
        name: '',
        data: null
    });

    const showDetail = useCallback((type, name, data) => {
        setDetailModal({ show: true, type, name, data });
    }, []);

    const value = useMemo(() => ({
        detailModal,
        setDetailModal,
        showDetail
    }), [detailModal, setDetailModal, showDetail]);

    return (
        <DetailModalContext.Provider value={value}>
            {children}
        </DetailModalContext.Provider>
    );
};

export default DetailModalContext;
