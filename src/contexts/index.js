// ============================================================
// CONTEXTS INDEX
// ============================================================
// Re-export all context providers and hooks

// AppContext
export { AppContext, useAppContext } from './AppContext.js';

// GameDataContext
import GameDataContext, { GameDataProvider, useGameData } from './GameDataContext.jsx';
export { GameDataContext, GameDataProvider, useGameData };

// PokedexContext
import PokedexContext, { PokedexProvider, usePokedex } from './PokedexContext.jsx';
export { PokedexContext, PokedexProvider, usePokedex };

// UIContext
import UIContext, { UIProvider, useUI } from './UIContext.jsx';
export { UIContext, UIProvider, useUI };

// HelpContext
import HelpContext, { HelpProvider, useHelp } from './HelpContext.jsx';
export { HelpContext, HelpProvider, useHelp };

// ThemeContext
import ThemeContext, { ThemeProvider, useTheme } from './ThemeContext.jsx';
export { ThemeContext, ThemeProvider, useTheme };

// ModalContext
import ModalContext, { ModalProvider, useModal } from './ModalContext.jsx';
export { ModalContext, ModalProvider, useModal };

// ConfirmModalContext
import ConfirmModalContext, { ConfirmModalProvider, useConfirmModal } from './ConfirmModalContext.jsx';
export { ConfirmModalContext, ConfirmModalProvider, useConfirmModal };

// DetailModalContext
import DetailModalContext, { DetailModalProvider, useDetailModal } from './DetailModalContext.jsx';
export { DetailModalContext, DetailModalProvider, useDetailModal };

// FilterContext
import FilterContext, { FilterProvider, useFilter } from './FilterContext.jsx';
export { FilterContext, FilterProvider, useFilter };

// TrainerContext
import TrainerContext, { TrainerProvider, useTrainerContext } from './TrainerContext.jsx';
export { TrainerContext, TrainerProvider, useTrainerContext };

// PokemonContext
import PokemonContext, { PokemonProvider, usePokemonContext } from './PokemonContext.jsx';
export { PokemonContext, PokemonProvider, usePokemonContext };

// DataContext
import DataContext, { DataProvider, useData } from './DataContext.jsx';
export { DataContext, DataProvider, useData };
