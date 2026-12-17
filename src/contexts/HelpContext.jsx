// ============================================================
// Help Context
// ============================================================
// Split out of UIContext: showHelp is called from 9+ components (battle
// panels, trainer sections, save/load modal) that only need the stable
// callback, not the rest of the app's navigation/Pokemon-edit state. Those
// components were re-rendering on every tab switch, Pokemon selection, and
// level-up notification just because they shared one context value with
// everything else.

import { createContext, useContext, useState, useCallback, useMemo } from 'react';

const HelpContext = createContext(null);

export const useHelp = () => {
    const context = useContext(HelpContext);
    if (!context) {
        throw new Error('useHelp must be used within HelpProvider');
    }
    return context;
};

export const HelpProvider = ({ children }) => {
    const [helpTopic, setHelpTopic] = useState(null);
    const showHelp  = useCallback((topic) => setHelpTopic(topic), []);
    const closeHelp = useCallback(() => setHelpTopic(null), []);

    const value = useMemo(() => ({
        helpTopic,
        showHelp,
        closeHelp
    }), [helpTopic, showHelp, closeHelp]);

    return (
        <HelpContext.Provider value={value}>
            {children}
        </HelpContext.Provider>
    );
};

export default HelpContext;
