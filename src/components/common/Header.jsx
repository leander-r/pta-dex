// ============================================================
// Header Component
// ============================================================
// App header with trainer selector and menu

import { useState, useRef, useEffect } from 'react';
import { useTrainerContext, useData, useUI, useTheme, useModal, useConfirmModal, usePokedex } from '../../contexts/index.js';
import { copyTrainerToClipboard, copyAllDataToClipboard } from '../../utils/exportUtils.js';
import toast from '../../utils/toast.js';

const MenuItem = ({ id, icon, label, onClick, danger, disabled, hoveredItem, setHoveredItem, title, tint }) => (
    <button
        role="menuitem"
        onClick={onClick}
        disabled={disabled}
        title={title}
        aria-describedby={disabled && title ? `${id}-reason` : undefined}
        onMouseEnter={() => setHoveredItem(id)}
        onMouseLeave={() => setHoveredItem(null)}
        onTouchStart={() => setHoveredItem(id)}
        onTouchEnd={() => setTimeout(() => setHoveredItem(null), 150)}
        className={`header-menu-item ${hoveredItem === id ? 'hovered' : ''} ${danger ? 'danger' : ''}`}
        style={{
            width: '100%',
            padding: '14px 18px',
            border: 'none',
            textAlign: 'left',
            cursor: disabled ? 'not-allowed' : 'pointer',
            fontSize: '14px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            opacity: disabled ? 'var(--disabled-opacity)' : 1,
            transition: 'all 0.15s ease',
            borderLeft: hoveredItem === id && !danger ? '3px solid var(--poke-orange)' : '3px solid transparent',
            WebkitTapHighlightColor: 'transparent',
            touchAction: 'manipulation'
        }}
    >
        <span style={{
            width: '20px',
            display: 'flex',
            justifyContent: 'center',
            // Resting-state tint by action type (export=blue, archive=amber, restore=
            // green) so the menu is scannable without hovering each row; hover still
            // always goes orange, same accent language as the rest of the app.
            color: hoveredItem === id && !danger ? 'var(--poke-orange)' : (danger ? 'inherit' : (tint || 'inherit'))
        }}>{icon}</span>
        <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px', minWidth: 0 }}>
            <span>{label}</span>
            {/* Disabled reason as visible text, not just a title tooltip — invisible on touch devices */}
            {disabled && title && (
                <span id={`${id}-reason`} style={{ fontSize: '11px', fontWeight: 400, color: 'var(--text-muted)', whiteSpace: 'normal', lineHeight: 1.3 }}>
                    {title}
                </span>
            )}
        </span>
    </button>
);

// A MenuItem that expands in place to reveal two SubMenuItems (e.g. "As File" / "To
// Clipboard") instead of performing an action itself — keeps Export/Import down to one
// top-level row each while still offering both transports.
const ExpandableMenuItem = ({ id, icon, label, tint, expanded, onClick, hoveredItem, setHoveredItem }) => (
    <button
        role="menuitem"
        aria-haspopup="true"
        aria-expanded={expanded}
        onClick={onClick}
        onMouseEnter={() => setHoveredItem(id)}
        onMouseLeave={() => setHoveredItem(null)}
        onTouchStart={() => setHoveredItem(id)}
        onTouchEnd={() => setTimeout(() => setHoveredItem(null), 150)}
        className={`header-menu-item ${hoveredItem === id ? 'hovered' : ''}`}
        style={{
            width: '100%',
            padding: '14px 18px',
            border: 'none',
            textAlign: 'left',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            transition: 'all 0.15s ease',
            borderLeft: hoveredItem === id ? '3px solid var(--poke-orange)' : '3px solid transparent',
            WebkitTapHighlightColor: 'transparent',
            touchAction: 'manipulation'
        }}
    >
        <span style={{
            width: '20px',
            display: 'flex',
            justifyContent: 'center',
            color: hoveredItem === id ? 'var(--poke-orange)' : (tint || 'inherit')
        }}>{icon}</span>
        <span style={{ flex: 1 }}>{label}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
            style={{ flexShrink: 0, color: 'var(--text-muted)', transform: expanded ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }}>
            <polyline points="9 18 15 12 9 6"></polyline>
        </svg>
    </button>
);

const SUBMENU_ITEM_STYLE = {
    width: '100%',
    padding: '10px 18px 10px 48px',
    border: 'none',
    textAlign: 'left',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: 500,
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    background: 'var(--bg-secondary, rgba(0,0,0,0.03))',
    transition: 'all 0.15s ease',
    boxSizing: 'border-box',
    WebkitTapHighlightColor: 'transparent',
    touchAction: 'manipulation'
};

// A sub-option under an ExpandableMenuItem (e.g. "To Clipboard") — same look/feel as
// MenuItem, just indented and slightly smaller to read as nested.
const SubMenuItem = ({ id, icon, label, onClick, hoveredItem, setHoveredItem }) => (
    <button
        role="menuitem"
        onClick={onClick}
        onMouseEnter={() => setHoveredItem(id)}
        onMouseLeave={() => setHoveredItem(null)}
        onTouchStart={() => setHoveredItem(id)}
        onTouchEnd={() => setTimeout(() => setHoveredItem(null), 150)}
        className={`header-menu-item ${hoveredItem === id ? 'hovered' : ''}`}
        style={SUBMENU_ITEM_STYLE}
    >
        <span style={{ width: '16px', display: 'flex', justifyContent: 'center', color: 'var(--text-muted)' }}>{icon}</span>
        {label}
    </button>
);

// Same as SubMenuItem, but for the one sub-option that needs a hidden file input
// (Import → From File) instead of a plain onClick.
const SubMenuFileItem = ({ id, icon, label, onFile, hoveredItem, setHoveredItem }) => (
    <label
        role="menuitem"
        onMouseEnter={() => setHoveredItem(id)}
        onMouseLeave={() => setHoveredItem(null)}
        onTouchStart={() => setHoveredItem(id)}
        onTouchEnd={() => setTimeout(() => setHoveredItem(null), 150)}
        className={`header-menu-item ${hoveredItem === id ? 'hovered' : ''}`}
        style={SUBMENU_ITEM_STYLE}
    >
        <span style={{ width: '16px', display: 'flex', justifyContent: 'center', color: 'var(--text-muted)' }}>{icon}</span>
        {label}
        <input
            type="file"
            accept=".json"
            onChange={(e) => { if (e.target.files[0]) onFile(e.target.files[0]); }}
            style={{ display: 'none' }}
        />
    </label>
);

/**
 * Header - App header with trainer selector and character menu
 * Uses TrainerContext for trainer data, DataContext for import/export, UIContext for theme
 */
const Header = () => {
    // Get from contexts
    const {
        trainers,
        trainer,
        activeTrainerId,
        setActiveTrainerId,
        addNewTrainer,
        deleteTrainer,
        duplicateTrainer,
        archiveTrainer,
        unarchiveTrainer
    } = useTrainerContext();
    const { exportSingleTrainer, exportAllData, importData, importDataFromText, restoreAutoBackup, loadDemoTrainer, inventory } = useData();
    const { customSpecies } = usePokedex();
    const { setEditingPokemon } = useUI();
    const { theme, setTheme, compactMode, setCompactMode } = useTheme();
    const { showConfirm } = useConfirmModal();
    const { openSaveLoadModal, setShowCardModal, openPrintSheet } = useModal();

    // Active (non-archived) and archived trainer lists
    const activeTrainers = trainers.filter(t => !t.archived);
    const archivedTrainers = trainers.filter(t => t.archived);

    // Handler for trainer selection that also clears editing state
    const handleTrainerChange = (id) => {
        setActiveTrainerId(id);
        setEditingPokemon(null);
    };
    const [showCharacterMenu, setShowCharacterMenu] = useState(false);
    const [showDataMenu, setShowDataMenu] = useState(false);
    // Which Export/Import row (if any) currently has its File/Clipboard sub-options
    // expanded — 'export-trainer' | 'export-all' | 'import' | null.
    const [expandedDataSubmenu, setExpandedDataSubmenu] = useState(null);
    // Defaults open — un-archiving is a plausible "undo" action and archived
    // rows already read as de-emphasized (dimmed, dashed separator), so there's
    // no clutter cost to skipping the extra disclosure click before Restore.
    const [showArchivedSection, setShowArchivedSection] = useState(true);
    const [hoveredItem, setHoveredItem] = useState(null);
    const [hoveredDataItem, setHoveredDataItem] = useState(null);
    const [isScrolled, setIsScrolled] = useState(false);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 480);
    const [isSmallMobile, setIsSmallMobile] = useState(window.innerWidth < 360);
    const menuRef = useRef(null);
    const dropdownRef = useRef(null);
    const dataMenuRef = useRef(null);
    const dataDropdownRef = useRef(null);

    const toggleTheme = () => {
        setTheme(theme === 'light' ? 'dark' : 'light');
    };

    // Track window size for responsive layout
    useEffect(() => {
        const handleResize = () => {
            setIsMobile(window.innerWidth < 480);
            setIsSmallMobile(window.innerWidth < 360);
        };

        window.addEventListener('resize', handleResize, { passive: true });
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Track scroll position for header effects (with hysteresis to prevent flickering)
    useEffect(() => {
        const handleScroll = () => {
            const scrollY = window.scrollY;
            setIsScrolled(prev => {
                // Use different thresholds for scrolling down vs up to prevent flickering
                if (prev) {
                    // Currently scrolled - only unset when very close to top
                    return scrollY > 5;
                } else {
                    // Currently not scrolled - only set when scrolled further down
                    return scrollY > 30;
                }
            });
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        handleScroll(); // Check initial position

        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // Move focus to the first menu item when the dropdown opens (H3)
    useEffect(() => {
        if (showCharacterMenu && dropdownRef.current) {
            const firstBtn = dropdownRef.current.querySelector('button:not([disabled])');
            if (firstBtn) setTimeout(() => firstBtn.focus(), 50);
        }
    }, [showCharacterMenu]);

    useEffect(() => {
        if (showDataMenu && dataDropdownRef.current) {
            const firstBtn = dataDropdownRef.current.querySelector('button:not([disabled])');
            if (firstBtn) setTimeout(() => firstBtn.focus(), 50);
        }
    }, [showDataMenu]);

    // Close menu when clicking/touching outside, or pressing Escape
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setShowCharacterMenu(false);
            }
        };
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setShowCharacterMenu(false);
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                const buttons = Array.from(dropdownRef.current?.querySelectorAll('button:not([disabled])') || []);
                if (buttons.length === 0) return;
                const idx = buttons.indexOf(document.activeElement);
                const next = event.key === 'ArrowDown'
                    ? buttons[(idx + 1) % buttons.length]
                    : buttons[(idx - 1 + buttons.length) % buttons.length];
                next.focus();
            }
        };

        if (showCharacterMenu) {
            document.addEventListener('mousedown', handleClickOutside);
            document.addEventListener('touchstart', handleClickOutside, { passive: true });
            document.addEventListener('keydown', handleKeyDown);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [showCharacterMenu]);

    // Same outside-click / Escape / arrow-key behavior for the Data menu
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dataMenuRef.current && !dataMenuRef.current.contains(event.target)) {
                setShowDataMenu(false);
            }
        };
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setShowDataMenu(false);
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                const buttons = Array.from(dataDropdownRef.current?.querySelectorAll('button:not([disabled])') || []);
                if (buttons.length === 0) return;
                const idx = buttons.indexOf(document.activeElement);
                const next = event.key === 'ArrowDown'
                    ? buttons[(idx + 1) % buttons.length]
                    : buttons[(idx - 1 + buttons.length) % buttons.length];
                next.focus();
            }
        };

        if (showDataMenu) {
            document.addEventListener('mousedown', handleClickOutside);
            document.addEventListener('touchstart', handleClickOutside, { passive: true });
            document.addEventListener('keydown', handleKeyDown);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [showDataMenu]);

    // Collapse any open Export/Import sub-options whenever the Data menu itself closes,
    // so reopening it always starts from the collapsed top-level list.
    useEffect(() => {
        if (!showDataMenu) setExpandedDataSubmenu(null);
    }, [showDataMenu]);

    const menuItemProps = { hoveredItem, setHoveredItem };
    const dataMenuItemProps = { hoveredItem: hoveredDataItem, setHoveredItem: setHoveredDataItem };

    // Money + trainer selector share markup between the desktop single row and the
    // mobile identity row — only their container's sizing constraints differ.
    const moneyDisplay = (
        <div
            className="header-money-display"
            title={`₽${(trainer.money || 0).toLocaleString()}`}
            aria-label={`₽${(trainer.money || 0).toLocaleString()}`}
            style={{
                padding: isMobile ? '6px 10px' : (isScrolled ? '6px 12px' : '8px 16px'),
                borderRadius: isMobile ? '8px' : '12px',
                fontWeight: 700,
                fontSize: isMobile ? '13px' : (isScrolled ? '13px' : '14px'),
                display: 'flex',
                alignItems: 'center',
                gap: isMobile ? '4px' : '6px',
                boxShadow: 'var(--shadow-sm)',
                transition: 'all 0.25s ease',
                // On mobile this pill now has its own dedicated row (no icon buttons
                // competing for space), so it only needs to shrink enough to leave the
                // trainer selector room, not clamp down to an illegible sliver.
                flexShrink: isMobile ? 0 : 1,
                maxWidth: isMobile ? '45%' : '130px',
                minWidth: isMobile ? 'auto' : '36px',
                overflow: 'hidden'
            }}
        >
            <span style={{ fontWeight: 800, flexShrink: 0 }}>₽</span>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(trainer.money || 0).toLocaleString()}</span>
        </div>
    );

    const trainerSelector = (
        <div
            className="header-trainer-selector"
            style={{
                borderRadius: isMobile ? '8px' : '12px',
                padding: '2px',
                display: 'flex',
                alignItems: 'center',
                boxShadow: 'var(--shadow-sm)',
                transition: 'all 0.25s ease',
                // Mobile: grow to fill the rest of the identity row instead of being
                // capped — that's what actually keeps the trainer name legible.
                flex: isMobile ? '1 1 auto' : '0 1 auto',
                minWidth: isMobile ? 0 : '80px',
                maxWidth: 'none'
            }}
        >
            <select
                value={activeTrainerId || ''}
                onChange={(e) => {
                    if (e.target.value === '__new__') { addNewTrainer(); return; }
                    handleTrainerChange(parseInt(e.target.value, 10));
                }}
                title={trainer ? `${trainer.name || 'Unnamed'} (Lv.${trainer.level})` : undefined}
                aria-label="Select active trainer"
                className="header-trainer-select"
                style={{
                    paddingTop: isMobile ? '6px' : (isScrolled ? '6px' : '8px'),
                    paddingBottom: isMobile ? '6px' : (isScrolled ? '6px' : '8px'),
                    paddingLeft: isMobile ? '10px' : (isScrolled ? '10px' : '12px'),
                    paddingRight: isMobile ? '26px' : '32px',
                    borderRadius: '10px',
                    border: 'none',
                    background: 'transparent',
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontSize: isMobile ? '13px' : (isScrolled ? '13px' : '14px'),
                    minWidth: 0,
                    width: '100%',
                    appearance: 'none',
                    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='%23f5a623' stroke-width='3'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
                    backgroundRepeat: 'no-repeat',
                    backgroundPosition: isMobile ? 'right 8px center' : 'right 10px center',
                    transition: 'all 0.25s ease',
                    textOverflow: 'ellipsis',
                    overflow: 'hidden',
                    whiteSpace: 'nowrap'
                }}
            >
                {activeTrainers.map(t => (
                    <option key={t.id} value={t.id}>
                        {t.name || 'Unnamed'} (Lv.{t.level})
                    </option>
                ))}
                {/* Creating a trainer is the same frequency of action as switching
                    between them — putting it right in the switcher removes a trip
                    to the separate Character Menu for a closely-related action. */}
                <option value="__new__">+ New Trainer...</option>
            </select>
        </div>
    );

    const appTitle = (
        <h1 style={{
            margin: 0,
            fontSize: isMobile ? '16px' : (isScrolled ? '18px' : '22px'),
            fontWeight: 800,
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            gap: isMobile ? '6px' : (isScrolled ? '8px' : '10px'),
            textShadow: '1px 1px 0 rgba(0,0,0,0.2)',
            transition: 'all 0.25s ease',
            flexShrink: 0
        }}>
            {/* Actual Pokéball coloring (red/white/black) instead of a flat white
                outline — brand identity should land immediately, not rely on
                viewer imagination. Fixed colors regardless of theme, same
                treatment as the Shiny badge's fixed gold. */}
            <svg
                width={isMobile ? "20" : (isScrolled ? "22" : "26")}
                height={isMobile ? "20" : (isScrolled ? "22" : "26")}
                viewBox="0 0 24 24"
                style={{ transition: 'all 0.25s ease', flexShrink: 0 }}
            >
                <path d="M2 12a10 10 0 0 1 20 0z" fill="#ee1515" stroke="#1a1a1a" strokeWidth="1.2"/>
                <path d="M2 12a10 10 0 0 0 20 0z" fill="#ffffff" stroke="#1a1a1a" strokeWidth="1.2"/>
                <rect x="2" y="11" width="20" height="2" fill="#1a1a1a"/>
                <circle cx="12" cy="12" r="3.2" fill="#ffffff" stroke="#1a1a1a" strokeWidth="1.2"/>
                <circle cx="12" cy="12" r="1.4" fill="#ffffff" stroke="#1a1a1a" strokeWidth="1"/>
            </svg>
            <span>{isSmallMobile ? 'PTA' : 'PTA Dex'}</span>
        </h1>
    );

    // Theme toggle, data menu, and character menu buttons — grouped so they can be
    // placed next to the title on mobile (row 1) but after the trainer selector on
    // desktop (single row), without duplicating this markup.
    const iconButtons = (
        <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: isMobile ? '6px' : (isScrolled ? '8px' : '12px'),
            flexShrink: 0
        }}>
            {/* Theme Toggle Button */}
            <button
                type="button"
                onClick={toggleTheme}
                className="header-menu-button"
                style={{
                    width: isMobile ? '44px' : (isScrolled ? '40px' : '42px'),
                    height: isMobile ? '44px' : (isScrolled ? '40px' : '42px'),
                    borderRadius: isMobile ? '8px' : '12px',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.25s ease',
                    boxShadow: 'var(--shadow-sm)',
                    WebkitTapHighlightColor: 'transparent',
                    touchAction: 'manipulation',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                    flexShrink: 0
                }}
                title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
                {theme === 'light' ? (
                    <svg
                        width={isMobile ? "18" : (isScrolled ? "18" : "20")}
                        height={isMobile ? "18" : (isScrolled ? "18" : "20")}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="var(--poke-orange)"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ transition: 'all 0.25s ease', pointerEvents: 'none', display: 'block' }}
                    >
                        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
                    </svg>
                ) : (
                    <svg
                        width={isMobile ? "18" : (isScrolled ? "18" : "20")}
                        height={isMobile ? "18" : (isScrolled ? "18" : "20")}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="var(--poke-orange)"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ transition: 'all 0.25s ease', pointerEvents: 'none', display: 'block' }}
                    >
                        <circle cx="12" cy="12" r="5"></circle>
                        <line x1="12" y1="1" x2="12" y2="3"></line>
                        <line x1="12" y1="21" x2="12" y2="23"></line>
                        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                        <line x1="1" y1="12" x2="3" y2="12"></line>
                        <line x1="21" y1="12" x2="23" y2="12"></line>
                        <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                        <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
                    </svg>
                )}
            </button>

            {/* Compact Mode toggle — previously only reachable via Character Menu →
                Preferences, 3 menu-levels deep, with no visible indicator of whether
                it was currently on. A density toggle this useful deserves the same
                one-tap discoverability as the theme toggle right next to it. */}
            <button
                type="button"
                onClick={() => setCompactMode(m => !m)}
                className="header-menu-button"
                aria-pressed={compactMode}
                style={{
                    width: isMobile ? '44px' : (isScrolled ? '40px' : '42px'),
                    height: isMobile ? '44px' : (isScrolled ? '40px' : '42px'),
                    borderRadius: isMobile ? '8px' : '12px',
                    border: compactMode ? '2px solid var(--poke-orange)' : 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.25s ease',
                    boxShadow: 'var(--shadow-sm)',
                    WebkitTapHighlightColor: 'transparent',
                    touchAction: 'manipulation',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                    flexShrink: 0
                }}
                title={compactMode ? 'Switch to comfortable view' : 'Switch to compact view'}
                aria-label={compactMode ? 'Switch to comfortable view' : 'Switch to compact view'}
            >
                <svg
                    width={isMobile ? "18" : (isScrolled ? "18" : "20")}
                    height={isMobile ? "18" : (isScrolled ? "18" : "20")}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="var(--poke-orange)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    style={{ transition: 'all 0.25s ease', pointerEvents: 'none', display: 'block' }}
                >
                    {compactMode ? (
                        <>
                            <line x1="3" y1="7" x2="21" y2="7"></line>
                            <line x1="3" y1="12" x2="21" y2="12"></line>
                            <line x1="3" y1="17" x2="21" y2="17"></line>
                        </>
                    ) : (
                        <>
                            <line x1="3" y1="6" x2="21" y2="6"></line>
                            <line x1="3" y1="18" x2="21" y2="18"></line>
                        </>
                    )}
                </svg>
            </button>

            {/* Data Menu Button — Save/Load, Export, Import, Backup */}
            <div style={{ position: 'relative', flexShrink: 0, zIndex: 101 }} ref={dataMenuRef}>
                <button
                    type="button"
                    onClick={() => { setShowDataMenu(prev => !prev); setShowCharacterMenu(false); }}
                    className={`header-menu-button ${showDataMenu ? 'active' : ''}`}
                    style={{
                        width: isMobile ? '44px' : (isScrolled ? '40px' : '42px'),
                        height: isMobile ? '44px' : (isScrolled ? '40px' : '42px'),
                        borderRadius: isMobile ? '8px' : '12px',
                        border: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.25s ease',
                        boxShadow: 'var(--shadow-sm)',
                        WebkitTapHighlightColor: 'transparent',
                        touchAction: 'manipulation',
                        userSelect: 'none',
                        WebkitUserSelect: 'none'
                    }}
                    title="Data & Export"
                    aria-label="Open data and export menu"
                    aria-haspopup="true"
                    aria-controls="data-menu-dropdown"
                    aria-expanded={showDataMenu}
                >
                    <svg
                        width={isMobile ? "18" : (isScrolled ? "18" : "20")}
                        height={isMobile ? "18" : (isScrolled ? "18" : "20")}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke={showDataMenu ? 'var(--poke-orange-dark)' : 'var(--poke-orange)'}
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ transition: 'all 0.25s ease', pointerEvents: 'none', display: 'block' }}
                    >
                        <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
                        <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path>
                        <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
                    </svg>
                </button>

                {/* Data Dropdown Menu */}
                {showDataMenu && (
                    <div ref={dataDropdownRef} id="data-menu-dropdown" role="menu" className="header-dropdown-menu" style={{
                        position: 'absolute',
                        right: 0,
                        top: 'calc(100% + 8px)',
                        borderRadius: '16px',
                        boxShadow: 'var(--shadow-lg)',
                        minWidth: isMobile ? 'min(85vw, 230px)' : '230px',
                        maxWidth: isMobile ? 'min(95vw, 280px)' : '280px',
                        maxHeight: 'calc(100vh - 90px)',
                        zIndex: 1000,
                        overflowY: 'auto',
                        overflowX: 'hidden',
                        animation: 'fadeIn 0.15s ease-out',
                        border: '2px solid var(--poke-orange, #ffc966)'
                    }}>
                        {/* Header */}
                        <div style={{
                            padding: '14px 18px',
                            background: 'linear-gradient(135deg, var(--poke-orange), var(--poke-orange-dark))',
                            color: 'white',
                            fontSize: '12px',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                            textShadow: '1px 1px 0 rgba(0,0,0,0.15)'
                        }}>
                            Data &amp; Export
                            {/* The split with Character Menu isn't obvious from either label alone —
                                this is "move data in/out"; Character Menu is "manage who's active". */}
                            <div style={{ fontSize: '10px', fontWeight: 400, textTransform: 'none', letterSpacing: 'normal', opacity: 0.85, marginTop: '2px' }}>
                                Save, load, import &amp; export your data
                            </div>
                        </div>

                        <div style={{ padding: '8px 0' }}>
                            <MenuItem {...dataMenuItemProps}
                                id="save-load"
                                icon={
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                                        <polyline points="17 21 17 13 7 13 7 21"></polyline>
                                        <polyline points="7 3 7 8 15 8"></polyline>
                                    </svg>
                                }
                                label="Save / Load"
                                title="Save or load a game state snapshot"
                                onClick={() => {
                                    openSaveLoadModal();
                                    setShowDataMenu(false);
                                }}
                            />
                            <ExpandableMenuItem {...dataMenuItemProps}
                                id="export-trainer"
                                icon={
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                        <polyline points="7 10 12 15 17 10"></polyline>
                                        <line x1="12" y1="15" x2="12" y2="3"></line>
                                    </svg>
                                }
                                label="Export Trainer"
                                tint="var(--poke-blue)"
                                expanded={expandedDataSubmenu === 'export-trainer'}
                                onClick={() => setExpandedDataSubmenu(p => p === 'export-trainer' ? null : 'export-trainer')}
                            />
                            {expandedDataSubmenu === 'export-trainer' && (
                                <>
                                    <SubMenuItem {...dataMenuItemProps}
                                        id="export-trainer-file"
                                        icon={
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                                <polyline points="14 2 14 8 20 8"></polyline>
                                            </svg>
                                        }
                                        label="As File"
                                        onClick={() => {
                                            exportSingleTrainer(trainer);
                                            setShowDataMenu(false);
                                        }}
                                    />
                                    <SubMenuItem {...dataMenuItemProps}
                                        id="export-trainer-clipboard"
                                        icon={
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                                            </svg>
                                        }
                                        label="To Clipboard"
                                        onClick={() => {
                                            copyTrainerToClipboard(trainer, inventory);
                                            setShowDataMenu(false);
                                        }}
                                    />
                                </>
                            )}
                            <ExpandableMenuItem {...dataMenuItemProps}
                                id="export-all"
                                icon={
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                        <polyline points="7 10 12 15 17 10"></polyline>
                                        <line x1="12" y1="15" x2="12" y2="3"></line>
                                    </svg>
                                }
                                label="Export All Data"
                                tint="var(--poke-blue)"
                                expanded={expandedDataSubmenu === 'export-all'}
                                onClick={() => setExpandedDataSubmenu(p => p === 'export-all' ? null : 'export-all')}
                            />
                            {expandedDataSubmenu === 'export-all' && (
                                <>
                                    <SubMenuItem {...dataMenuItemProps}
                                        id="export-all-file"
                                        icon={
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                                <polyline points="14 2 14 8 20 8"></polyline>
                                            </svg>
                                        }
                                        label="As File"
                                        onClick={() => {
                                            exportAllData();
                                            setShowDataMenu(false);
                                        }}
                                    />
                                    <SubMenuItem {...dataMenuItemProps}
                                        id="export-all-clipboard"
                                        icon={
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                                            </svg>
                                        }
                                        label="To Clipboard"
                                        onClick={() => {
                                            copyAllDataToClipboard(trainers, activeTrainerId, inventory, customSpecies);
                                            setShowDataMenu(false);
                                        }}
                                    />
                                </>
                            )}
                            <MenuItem {...dataMenuItemProps}
                                id="export-cards"
                                icon={
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
                                        <line x1="1" y1="10" x2="23" y2="10"></line>
                                    </svg>
                                }
                                label="Export Cards"
                                tint="var(--poke-blue)"
                                title={`Export trainer and Pokémon cards for ${trainer?.name || 'trainer'}`}
                                onClick={() => {
                                    setShowCardModal(true);
                                    setShowDataMenu(false);
                                }}
                            />
                            <MenuItem {...dataMenuItemProps}
                                id="print-sheet"
                                icon={
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="6 9 6 2 18 2 18 9"></polyline>
                                        <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                                        <rect x="6" y="14" width="12" height="8"></rect>
                                    </svg>
                                }
                                label="Print Sheet"
                                title="Print or save a character sheet as PDF"
                                onClick={() => {
                                    openPrintSheet();
                                    setShowDataMenu(false);
                                }}
                            />
                            <MenuItem {...dataMenuItemProps}
                                id="restore-backup"
                                icon={
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <polyline points="1 4 1 10 7 10"></polyline>
                                        <path d="M3.51 15a9 9 0 1 0 .49-3.51"></path>
                                    </svg>
                                }
                                label="Restore Auto-Backup"
                                tint="var(--color-success-text)"
                                onClick={() => {
                                    restoreAutoBackup();
                                    setShowDataMenu(false);
                                }}
                            />
                            <MenuItem {...dataMenuItemProps}
                                id="demo"
                                icon={
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                                    </svg>
                                }
                                label="Load Example Trainer"
                                onClick={() => {
                                    loadDemoTrainer();
                                    setShowDataMenu(false);
                                }}
                            />
                            <ExpandableMenuItem {...dataMenuItemProps}
                                id="import"
                                icon={
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                        <polyline points="17 8 12 3 7 8"></polyline>
                                        <line x1="12" y1="3" x2="12" y2="15"></line>
                                    </svg>
                                }
                                label="Import Data"
                                expanded={expandedDataSubmenu === 'import'}
                                onClick={() => setExpandedDataSubmenu(p => p === 'import' ? null : 'import')}
                            />
                            {expandedDataSubmenu === 'import' && (
                                <>
                                    <SubMenuFileItem {...dataMenuItemProps}
                                        id="import-file"
                                        icon={
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                                <polyline points="14 2 14 8 20 8"></polyline>
                                            </svg>
                                        }
                                        label="From File"
                                        onFile={(file) => {
                                            importData(file);
                                            setShowDataMenu(false);
                                        }}
                                    />
                                    <SubMenuItem {...dataMenuItemProps}
                                        id="import-clipboard"
                                        icon={
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                                            </svg>
                                        }
                                        label="From Clipboard"
                                        onClick={async () => {
                                            try {
                                                const text = await navigator.clipboard.readText();
                                                importDataFromText(text);
                                            } catch {
                                                toast.error('Could not read from clipboard. Please use "From File" instead.');
                                            }
                                            setShowDataMenu(false);
                                        }}
                                    />
                                </>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Character Menu Button */}
            <div style={{ position: 'relative', flexShrink: 0, zIndex: 101 }} ref={menuRef}>
                <button
                    type="button"
                    onClick={() => { setShowCharacterMenu(prev => !prev); setShowDataMenu(false); }}
                    className={`header-menu-button ${showCharacterMenu ? 'active' : ''}`}
                    style={{
                        width: isMobile ? '44px' : (isScrolled ? '40px' : '42px'),
                        height: isMobile ? '44px' : (isScrolled ? '40px' : '42px'),
                        borderRadius: isMobile ? '8px' : '12px',
                        border: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.25s ease',
                        boxShadow: 'var(--shadow-sm)',
                        WebkitTapHighlightColor: 'transparent',
                        touchAction: 'manipulation',
                        userSelect: 'none',
                        WebkitUserSelect: 'none'
                    }}
                    title="Character Menu"
                    aria-label="Open character menu"
                    aria-haspopup="true"
                    aria-controls="character-menu-dropdown"
                    aria-expanded={showCharacterMenu}
                >
                    <svg
                        width={isMobile ? "18" : (isScrolled ? "18" : "20")}
                        height={isMobile ? "18" : (isScrolled ? "18" : "20")}
                        viewBox="0 0 24 24"
                        fill="none"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ stroke: showCharacterMenu ? 'var(--color-purple-dark)' : 'var(--color-purple)', transition: 'all 0.25s ease', pointerEvents: 'none', display: 'block' }}
                    >
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                        <circle cx="12" cy="7" r="4"></circle>
                    </svg>
                </button>

                {/* Dropdown Menu */}
                {showCharacterMenu && (
                    <div ref={dropdownRef} id="character-menu-dropdown" role="menu" className="header-dropdown-menu" style={{
                        position: 'absolute',
                        right: 0,
                        top: 'calc(100% + 8px)',
                        borderRadius: '16px',
                        boxShadow: 'var(--shadow-lg)',
                        minWidth: isMobile ? 'min(85vw, 230px)' : '230px',
                        maxWidth: isMobile ? 'min(95vw, 280px)' : '280px',
                        maxHeight: 'calc(100vh - 90px)',
                        zIndex: 1000,
                        overflowY: 'auto',
                        overflowX: 'hidden',
                        animation: 'fadeIn 0.15s ease-out',
                        border: '2px solid var(--poke-orange, #ffc966)'
                    }}>
                        {/* Header */}
                        <div style={{
                            padding: '14px 18px',
                            background: 'linear-gradient(135deg, var(--poke-orange), var(--poke-orange-dark))',
                            color: 'white',
                            fontSize: '12px',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                            textShadow: '1px 1px 0 rgba(0,0,0,0.15)'
                        }}>
                            Character Menu
                            <div style={{ fontSize: '10px', fontWeight: 400, textTransform: 'none', letterSpacing: 'normal', opacity: 0.85, marginTop: '2px' }}>
                                Create, clone, archive &amp; delete trainers
                            </div>
                        </div>

                        {/* Trainer Section */}
                        <div style={{ padding: '8px 0' }}>
                            <MenuItem {...menuItemProps}
                                id="new"
                                icon={
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <line x1="12" y1="5" x2="12" y2="19"></line>
                                        <line x1="5" y1="12" x2="19" y2="12"></line>
                                    </svg>
                                }
                                label="New Trainer"
                                onClick={() => {
                                    addNewTrainer();
                                    setShowCharacterMenu(false);
                                }}
                            />
                            <MenuItem {...menuItemProps}
                                id="clone"
                                icon={
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                                    </svg>
                                }
                                label="Clone Trainer"
                                onClick={() => {
                                    duplicateTrainer(activeTrainerId);
                                    setShowCharacterMenu(false);
                                }}
                            />
                        </div>

                        <hr style={{ margin: '0 12px', border: 'none', borderTop: '1px solid var(--poke-orange, #ffc966)' }} />

                        {/* Preferences */}
                        <div style={{ padding: '8px 0' }}>
                            <MenuItem {...menuItemProps}
                                id="compact"
                                icon={
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                        <line x1="3" y1="6" x2="21" y2="6"/>
                                        <line x1="3" y1="10" x2="21" y2="10"/>
                                        <line x1="3" y1="14" x2="21" y2="14"/>
                                        <line x1="3" y1="18" x2="21" y2="18"/>
                                    </svg>
                                }
                                label={compactMode ? 'Comfortable View' : 'Compact View'}
                                onClick={() => {
                                    setCompactMode(m => !m);
                                    setShowCharacterMenu(false);
                                }}
                            />
                        </div>

                        <hr style={{ margin: '0 12px', border: 'none', borderTop: '1px solid var(--poke-orange, #ffc966)' }} />

                        {/* Danger Zone */}
                        <div style={{ padding: '8px 0' }}>
                            <MenuItem {...menuItemProps}
                                id="archive"
                                icon={
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <polyline points="21 8 21 21 3 21 3 8"></polyline>
                                        <rect x="1" y="3" width="22" height="5"></rect>
                                        <line x1="10" y1="12" x2="14" y2="12"></line>
                                    </svg>
                                }
                                label="Archive Trainer"
                                tint="var(--poke-orange-dark)"
                                disabled={activeTrainers.length <= 1}
                                title={activeTrainers.length <= 1 ? 'Need at least 2 active trainers to archive one' : 'Move this trainer to the archived list'}
                                onClick={() => {
                                    showConfirm({
                                        title: 'Archive Trainer?',
                                        message: `Archive "${trainer.name || 'Unnamed'}"? They'll move to the Archived section and can be restored later.`,
                                        confirmLabel: 'Archive',
                                        onConfirm: () => {
                                            archiveTrainer(activeTrainerId);
                                            setShowCharacterMenu(false);
                                        }
                                    });
                                }}
                            />
                            <MenuItem {...menuItemProps}
                                id="delete"
                                icon={
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <polyline points="3 6 5 6 21 6"></polyline>
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                    </svg>
                                }
                                label="Delete Trainer"
                                danger
                                disabled={activeTrainers.length <= 1 && archivedTrainers.length === 0}
                                title={activeTrainers.length <= 1 && archivedTrainers.length === 0 ? 'Cannot delete the only trainer' : 'Permanently delete this trainer'}
                                onClick={() => {
                                    deleteTrainer(activeTrainerId);
                                    setShowCharacterMenu(false);
                                }}
                            />
                        </div>

                        {/* Archived Trainers Section */}
                        {archivedTrainers.length > 0 && (
                            <>
                                <hr style={{ margin: '0 12px', border: 'none', borderTop: '1px solid var(--poke-orange, #ffc966)' }} />
                                <div style={{ padding: '4px 0' }}>
                                    <button
                                        onClick={() => setShowArchivedSection(p => !p)}
                                        aria-expanded={showArchivedSection}
                                        style={{
                                            width: '100%',
                                            padding: '10px 18px',
                                            border: 'none',
                                            background: 'none',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            fontSize: '12px',
                                            fontWeight: 700,
                                            color: 'var(--text-muted)',
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.5px'
                                        }}
                                    >
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                                            style={{ transform: showArchivedSection ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }}>
                                            <polyline points="9 18 15 12 9 6"></polyline>
                                        </svg>
                                        Archived ({archivedTrainers.length})
                                    </button>
                                    {showArchivedSection && archivedTrainers.map(t => (
                                        <div key={t.id} style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '6px 18px',
                                            gap: '8px',
                                            opacity: 0.7,
                                            borderTop: '1px dashed var(--border-light)'
                                        }}>
                                            <span style={{ fontSize: '13px', color: 'var(--text-muted)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {t.name || 'Unnamed'} (Lv.{t.level})
                                            </span>
                                            <button
                                                role="menuitem"
                                                onClick={() => {
                                                    unarchiveTrainer(t.id);
                                                    setShowCharacterMenu(false);
                                                }}
                                                style={{
                                                    padding: '3px 10px',
                                                    fontSize: '11px',
                                                    fontWeight: 700,
                                                    background: 'var(--poke-orange)',
                                                    color: 'white',
                                                    border: 'none',
                                                    borderRadius: '4px',
                                                    cursor: 'pointer',
                                                    flexShrink: 0
                                                }}
                                            >
                                                Restore
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <header style={{
            // Scrolled state already applies backdropFilter: blur() below, but an
            // opaque background gives it nothing to blur — it was a no-op. Dropping
            // to 90% opacity while scrolled makes it an actual frosted-glass sticky
            // header instead of a dead filter.
            background: isScrolled
                ? 'linear-gradient(135deg, color-mix(in srgb, var(--poke-orange) 90%, transparent) 0%, color-mix(in srgb, var(--poke-orange-dark) 90%, transparent) 100%)'
                : 'linear-gradient(135deg, var(--poke-orange) 0%, var(--poke-orange-dark) 100%)',
            padding: isMobile
                ? (isScrolled ? '8px 10px' : '10px 12px')
                : (isScrolled ? '10px 20px' : '14px 20px'),
            display: 'flex',
            flexDirection: isMobile ? 'column' : 'row',
            justifyContent: isMobile ? 'flex-start' : 'space-between',
            alignItems: isMobile ? 'stretch' : 'center',
            boxShadow: isScrolled
                ? '0 4px 20px rgba(0,0,0,0.25), 0 2px 8px rgba(245, 166, 35, 0.3)'
                : '0 4px 15px rgba(0,0,0,0.15), inset 0 2px 0 rgba(255,255,255,0.3)',
            position: 'sticky',
            top: 0,
            zIndex: 100,
            borderBottom: isScrolled ? '2px solid var(--poke-orange-dark)' : '3px solid var(--poke-orange-dark)',
            backdropFilter: isScrolled ? 'blur(10px)' : 'none',
            WebkitBackdropFilter: isScrolled ? 'blur(10px)' : 'none',
            transition: 'all 0.25s ease',
            gap: isMobile ? '8px' : '12px'
        }}>
            {isMobile ? (
                <>
                    {/* Row 1: title + icon buttons (theme / data / character menu) */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        {appTitle}
                        {iconButtons}
                    </div>
                    {/* Row 2: money + trainer selector get a dedicated full-width row so both stay legible */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {moneyDisplay}
                        {trainerSelector}
                    </div>
                </>
            ) : (
                <>
                    {appTitle}
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: isScrolled ? '8px' : '12px',
                        transition: 'all 0.25s ease',
                        flexShrink: 1,
                        minWidth: 0
                    }}>
                        {moneyDisplay}
                        {trainerSelector}
                        {iconButtons}
                    </div>
                </>
            )}
        </header>
    );
};

export default Header;
