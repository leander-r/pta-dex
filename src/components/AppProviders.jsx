// ============================================================
// App Providers Component
// ============================================================
// Composes all context providers for the application.
//
// Provider order matters — outer providers are available to inner ones:
//   1. UIProvider           — navigation, save indicator, notifications, Pokemon edit
//   2. ThemeProvider        — theme, compact mode (isolated: Header is always mounted)
//   3. HelpProvider         — help modal topic (isolated: many stable-callback consumers)
//   4. ModalProvider        — remaining modal state (isolated to reduce re-renders)
//   5. ConfirmModalProvider — confirm/prompt dialog (isolated: ~18 stable-callback consumers)
//   6. DetailModalProvider  — info/detail popup (isolated: reference-tab rows + cards)
//   7. FilterProvider       — reference tab filter state
//   8. GameDataProvider     — static GAME_DATA config (isolated: many stable-value consumers)
//   9. PokedexProvider      — Pokédex, custom species
//   10. TrainerProvider     — Trainer state and actions
//   11. DataProvider        — Save/Load/Export; owns inventory
//   12. PokemonProvider     — Pokémon CRUD and move learning

import { UIProvider } from '../contexts/UIContext.jsx';
import { ThemeProvider } from '../contexts/ThemeContext.jsx';
import { HelpProvider } from '../contexts/HelpContext.jsx';
import { ModalProvider } from '../contexts/ModalContext.jsx';
import { ConfirmModalProvider } from '../contexts/ConfirmModalContext.jsx';
import { DetailModalProvider } from '../contexts/DetailModalContext.jsx';
import { FilterProvider } from '../contexts/FilterContext.jsx';
import { GameDataProvider } from '../contexts/GameDataContext.jsx';
import { PokedexProvider } from '../contexts/PokedexContext.jsx';
import { TrainerProvider } from '../contexts/TrainerContext.jsx';
import { PokemonProvider } from '../contexts/PokemonContext.jsx';
import { DataProvider } from '../contexts/DataContext.jsx';

const AppProviders = ({ children }) => (
    <UIProvider>
        <ThemeProvider>
            <HelpProvider>
                <ModalProvider>
                    <ConfirmModalProvider>
                        <DetailModalProvider>
                            <FilterProvider>
                                <GameDataProvider>
                                    <PokedexProvider>
                                        <TrainerProvider>
                                            <DataProvider>
                                                <PokemonProvider>
                                                    {children}
                                                </PokemonProvider>
                                            </DataProvider>
                                        </TrainerProvider>
                                    </PokedexProvider>
                                </GameDataProvider>
                            </FilterProvider>
                        </DetailModalProvider>
                    </ConfirmModalProvider>
                </ModalProvider>
            </HelpProvider>
        </ThemeProvider>
    </UIProvider>
);

export default AppProviders;
