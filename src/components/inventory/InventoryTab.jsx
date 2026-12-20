// ============================================================
// Inventory Tab Component
// ============================================================

import { useState, useMemo, useRef, useCallback, Fragment } from 'react';
import { GAME_DATA } from '../../data/configs.js';
import { useData, useConfirmModal, useDetailModal, useTrainerContext, usePokemonContext } from '../../contexts/index.js';
import { calculatePokemonHP, parseDice, parseHealFormula, parseReviveAmount, parseStatusCure } from '../../utils/dataUtils.js';
import { STATUS_CONDITIONS } from '../../data/statusConditions.js';
import toast from '../../utils/toast.js';

const statusLabel = (key) => STATUS_CONDITIONS.find(c => c.key === key)?.label || key;

// Roll a heal formula and return { amount, desc }
const rollHealFormula = (formula, maxHP) => {
    if (formula.type === 'dice') {
        const { count, sides, bonus } = parseDice(formula.formula);
        const rolls = [];
        for (let i = 0; i < count; i++) rolls.push(Math.floor(Math.random() * sides) + 1);
        const total = rolls.reduce((a, b) => a + b, 0) + bonus;
        return { amount: total, desc: `${formula.formula}: [${rolls.join(', ')}]${bonus > 0 ? `+${bonus}` : ''} = ${total}` };
    }
    if (formula.type === 'fraction') {
        const amount = Math.floor(maxHP * formula.num / formula.denom);
        return { amount, desc: `${formula.num}/${formula.denom} of ${maxHP} = ${amount} HP` };
    }
    return { amount: 0, desc: '' };
};

/**
 * InventoryTab - Inventory management interface
 * Uses DataContext for inventory state
 */
const InventoryTab = () => {
    const { inventory, setInventory } = useData();
    const { showConfirm } = useConfirmModal();
    const { setDetailModal } = useDetailModal();
    const { party } = useTrainerContext();
    const { updatePokemon } = usePokemonContext();
    const [filter, setFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    // Defaults visible — every sibling Reference section (Moves/Abilities/Natures/
    // Pokédex) shows its search inline with no extra toggle-click first; Inventory
    // was the one place "find an item fast" cost an extra step for no stated reason.
    // The toggle itself stays available for anyone who wants to collapse it.
    const [showSearch, setShowSearch] = useState(true);
    const [showAddItem, setShowAddItem] = useState(false);
    const [itemSearch, setItemSearch] = useState('');
    const [addQuantity, setAddQuantity] = useState(1);
    const [inventorySort, setInventorySort] = useState('');
    const [groupByCategory, setGroupByCategory] = useState(false);
    // New states for add item panel
    const [addItemFilter, setAddItemFilter] = useState('all');
    const [addItemSort, setAddItemSort] = useState('name'); // 'name', 'price-low', 'price-high', 'type'
    // Heal panel state
    const [healPanel, setHealPanel] = useState(null); // { itemName } or null
    const [healTargetId, setHealTargetId] = useState('');

    // Ref for the add-item panel — used to scroll it into view on open
    const addPanelRef = useRef(null);
    // Callback ref: scrolls the heal panel into view whenever it mounts
    const healPanelRef = useCallback(node => {
        if (node) setTimeout(() => node.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
    }, []);

    // Opens the add-item panel and scrolls it into view
    const openAddPanel = () => {
        setShowAddItem(true);
        setTimeout(() => addPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    };

    // Get unique item types from GAME_DATA dynamically
    const availableTypes = useMemo(() => {
        const types = new Set(['all']);
        Object.values(GAME_DATA.items || {}).forEach(item => {
            if (item.type) {
                types.add(item.type.toLowerCase());
            }
        });
        // Also include types from current inventory
        inventory.forEach(item => {
            if (item.type) {
                types.add(item.type.toLowerCase());
            }
        });
        return Array.from(types).sort((a, b) => {
            if (a === 'all') return -1;
            if (b === 'all') return 1;
            return a.localeCompare(b);
        });
    }, [inventory]);

    // Get type color — always CSS-var-backed so dark-mode overrides can apply.
    const getTypeColor = (type) => {
        const t = (type || '').toLowerCase();
        const colors = {
            'healing':   'var(--stat-hp)',
            'medicine':  'var(--stat-hp)',
            'ball':      'var(--item-ball)',
            'pokeball':  'var(--item-ball)',
            'battle':    'var(--poke-orange)',
            'berry':     'var(--item-berry)',
            'held':      'var(--stat-spd)',
            'hold item': 'var(--stat-spd)',
            'evolution': 'var(--item-evolution)',
            'key':       'var(--item-key)',
            'tm':        'var(--item-tm)',
            'hm':        'var(--item-tm)',
            'food':      'var(--item-food)',
            'misc':      'var(--color-purple)',
        };
        return colors[t] || 'var(--color-purple)';
    };

    // Small glyph per item category, next to the type pill/label
    const getTypeIcon = (type) => {
        const t = (type || '').toLowerCase();
        const icons = {
            'healing':   '💊',
            'medicine':  '💊',
            'ball':      '⚾',
            'pokeball':  '⚾',
            'battle':    '⚔️',
            'berry':     '🍓',
            'held':      '🔗',
            'hold item': '🔗',
            'evolution': '🌟',
            'key':       '🔑',
            'tm':        '📀',
            'hm':        '📀',
            'food':      '🍖',
            'misc':      '📦',
        };
        return icons[t] || '📦';
    };

    // Filtered inventory (sorting is done via sortInventory action, not here)
    const filteredInventory = useMemo(() => {
        let result = [...inventory];

        if (filter !== 'all') {
            result = result.filter(item => {
                const itemType = (item.type || 'misc').toLowerCase();
                return itemType === filter;
            });
        }

        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            result = result.filter(item =>
                item.name.toLowerCase().includes(query) ||
                (item.effect || '').toLowerCase().includes(query)
            );
        }

        return result;
    }, [inventory, filter, searchQuery]);

    // When grouping is on, render items sorted by category (with section headers
    // inserted at each boundary below) instead of filteredInventory's own order —
    // makes a large, varied inventory far faster to scan than filtering one
    // category at a time.
    const displayList = useMemo(() => {
        if (!groupByCategory) return filteredInventory;
        return [...filteredInventory].sort((a, b) =>
            (a.type || 'misc').localeCompare(b.type || 'misc') || a.name.localeCompare(b.name)
        );
    }, [filteredInventory, groupByCategory]);

    // Sort inventory action - sorts the actual data
    const sortInventory = (sortBy) => {
        if (!sortBy) return;
        setInventory(prev => {
            const sorted = [...prev].sort((a, b) => {
                switch (sortBy) {
                    case 'name':
                        return a.name.localeCompare(b.name);
                    case 'type':
                        return (a.type || 'misc').localeCompare(b.type || 'misc') || a.name.localeCompare(b.name);
                    case 'quantity':
                        return (b.quantity || 1) - (a.quantity || 1);
                    default:
                        return 0;
                }
            });
            return sorted;
        });
    };

    // Available items from game data with filtering and sorting
    const availableItems = useMemo(() => {
        let items = Object.entries(GAME_DATA.items || {});

        // Apply type filter
        if (addItemFilter !== 'all') {
            items = items.filter(([_, data]) => {
                const itemType = (data.type || 'misc').toLowerCase();
                return itemType === addItemFilter;
            });
        }

        // Apply search filter
        if (itemSearch) {
            const search = itemSearch.toLowerCase();
            items = items.filter(([name, data]) =>
                name.toLowerCase().includes(search) ||
                (data.effect || '').toLowerCase().includes(search)
            );
        }

        // Apply sorting
        items.sort((a, b) => {
            const [nameA, dataA] = a;
            const [nameB, dataB] = b;
            switch (addItemSort) {
                case 'name':
                    return nameA.localeCompare(nameB);
                case 'price-low':
                    return (dataA.price || 0) - (dataB.price || 0);
                case 'price-high':
                    return (dataB.price || 0) - (dataA.price || 0);
                case 'type':
                    return (dataA.type || 'misc').localeCompare(dataB.type || 'misc') || nameA.localeCompare(nameB);
                default:
                    return nameA.localeCompare(nameB);
            }
        });

        return items.slice(0, 100); // Increased limit
    }, [itemSearch, addItemFilter, addItemSort]);

    const handleAddItem = (itemName, itemData = {}, quantity = 1) => {
        const qty = Math.max(1, parseInt(quantity) || 1);
        setInventory(prev => {
            const existingIndex = prev.findIndex(i =>
                i.name.toLowerCase() === itemName.toLowerCase()
            );

            if (existingIndex >= 0) {
                const newInventory = [...prev];
                const existing = newInventory[existingIndex];
                newInventory[existingIndex] = {
                    ...existing,
                    quantity: (existing.quantity || 1) + qty,
                    // Refresh metadata from the incoming item data when it actually has some —
                    // otherwise a custom stub added first (type:'misc', no effect) stays stranded
                    // forever once the real catalog item is added under the same name.
                    type: itemData.type || existing.type,
                    effect: itemData.effect || existing.effect,
                    price: itemData.price ?? existing.price,
                };
                return newInventory;
            } else {
                return [...prev, {
                    name: itemName,
                    quantity: qty,
                    type: itemData.type || 'misc',
                    effect: itemData.effect || '',
                    price: itemData.price || 0
                }];
            }
        });
        // intentionally not resetting addQuantity — user may want to add more at the same qty
    };

    const decrementQty = (itemName) => {
        setInventory(prev => {
            const idx = prev.findIndex(item =>
                item.name.toLowerCase() === itemName.toLowerCase()
            );
            if (idx === -1) return prev;

            const newInventory = [...prev];
            const currentQty = newInventory[idx].quantity || 1;

            if (currentQty <= 1) {
                newInventory.splice(idx, 1);
            } else {
                newInventory[idx] = {
                    ...newInventory[idx],
                    quantity: currentQty - 1
                };
            }
            return newInventory;
        });
    };

    const handleRemoveItem = (itemName) => {
        const invItem = inventory.find(item => item.name.toLowerCase() === itemName.toLowerCase());
        const currentQty = invItem?.quantity || 1;

        // Decrementing from 1 removes the row entirely — confirm, same as the explicit Delete button.
        if (currentQty <= 1) {
            showConfirm({
                title: 'Remove Item',
                message: `Remove "${itemName}" from inventory? This is the last one.`,
                danger: true,
                onConfirm: () => decrementQty(itemName)
            });
            return;
        }
        decrementQty(itemName);
    };

    const handleDeleteItem = (itemName) => {
        showConfirm({
            title: 'Delete Item',
            message: `Delete all "${itemName}" from inventory?`,
            danger: true,
            onConfirm: () => setInventory(prev => prev.filter(item =>
                item.name.toLowerCase() !== itemName.toLowerCase()
            ))
        });
    };

    const handleUseItem = (itemName) => {
        const invItem = inventory.find(i => i.name.toLowerCase() === itemName.toLowerCase());
        const itemType = (invItem?.type || '').toLowerCase();
        if (itemType === 'healing' || itemType === 'berry' || itemType === 'status') {
            const effect = invItem?.effect || '';
            const hasEffect = parseHealFormula(effect).type !== 'none'
                || parseReviveAmount(effect) !== null
                || parseStatusCure(effect) !== null;
            if (hasEffect) {
                setHealPanel({ itemName });
                setHealTargetId('');
                return;
            }
            // No recognized effect text — consume directly
        }
        setInventory(prev => {
            const idx = prev.findIndex(item =>
                item.name.toLowerCase() === itemName.toLowerCase()
            );
            if (idx === -1) return prev;
            const currentQty = prev[idx].quantity || 1;
            if (currentQty <= 1) {
                toast.info(`Used last ${itemName}`);
                return prev.filter((_, i) => i !== idx);
            }
            const newInventory = [...prev];
            newInventory[idx] = { ...newInventory[idx], quantity: currentQty - 1 };
            toast.info(`Used ${itemName} (${currentQty - 1} remaining)`);
            return newInventory;
        });
    };

    const consumeHealItem = (itemName) => {
        setInventory(prev => {
            const idx = prev.findIndex(item => item.name.toLowerCase() === itemName.toLowerCase());
            if (idx === -1) return prev;
            const currentQty = prev[idx].quantity || 1;
            if (currentQty <= 1) return prev.filter((_, i) => i !== idx);
            const newInventory = [...prev];
            newInventory[idx] = { ...newInventory[idx], quantity: currentQty - 1 };
            return newInventory;
        });
    };

    const handleApplyHeal = () => {
        if (!healTargetId) {
            toast.warning('Select a Pokémon first.');
            return;
        }
        const target = party.find(p => String(p.id) === healTargetId);
        if (!target) return;
        const itemName = healPanel.itemName;
        const invItem = inventory.find(i => i.name.toLowerCase() === itemName.toLowerCase());
        const effect = invItem?.effect || '';
        const maxHP = calculatePokemonHP(target);
        const name = target.name || target.species;

        const reviveHp = parseReviveAmount(effect);
        if (reviveHp !== null) {
            const isFainted = maxHP - (target.currentDamage || 0) <= 0;
            if (!isFainted) {
                toast.warning(`${name} isn't fainted — ${itemName} wasn't used.`);
                return;
            }
            updatePokemon(target.id, { currentDamage: Math.max(0, maxHP - reviveHp) });
            consumeHealItem(itemName);
            toast.success(`${name} revived to ${reviveHp} HP! — ${itemName} used`);
            setHealPanel(null);
            setHealTargetId('');
            return;
        }

        const statusCure = parseStatusCure(effect);
        if (statusCure !== null) {
            const conditions = target.statusConditions || {};
            const keysToClear = statusCure === 'all'
                ? Object.keys(conditions).filter(k => conditions[k])
                : statusCure.filter(k => conditions[k]);
            if (keysToClear.length === 0) {
                toast.warning(`${name} doesn't have a status ${itemName} cures.`);
                return;
            }
            const newConditions = { ...conditions };
            keysToClear.forEach(k => { newConditions[k] = false; });
            updatePokemon(target.id, { statusConditions: newConditions });
            consumeHealItem(itemName);
            const label = keysToClear.map(statusLabel).join(', ');
            toast.success(`${name} cured of ${label}! — ${itemName} used`);
            setHealPanel(null);
            setHealTargetId('');
            return;
        }

        const formula = parseHealFormula(effect);
        const { amount, desc } = rollHealFormula(formula, maxHP);
        if (amount === 0 && !desc) {
            toast.warning(`${itemName} has no HP formula — cannot determine heal amount.`);
            setHealPanel(null);
            setHealTargetId('');
            return;
        }
        // A fraction formula floors to 0 on a low-maxHP target — the UI disables this via
        // wouldHealZero above, but guard here too so the item is never consumed for nothing.
        if (amount === 0) {
            toast.warning(`${itemName} would heal 0 HP (${desc}) — not used.`);
            setHealPanel(null);
            setHealTargetId('');
            return;
        }
        const newDamage = Math.max(0, (target.currentDamage || 0) - amount);
        updatePokemon(target.id, { currentDamage: newDamage });
        setInventory(prev => {
            const idx = prev.findIndex(item => item.name.toLowerCase() === itemName.toLowerCase());
            if (idx === -1) return prev;
            const currentQty = prev[idx].quantity || 1;
            if (currentQty <= 1) {
                toast.success(`${name} healed ${amount} HP! (${desc}) — ${itemName} used up`);
                return prev.filter((_, i) => i !== idx);
            }
            const newInventory = [...prev];
            newInventory[idx] = { ...newInventory[idx], quantity: currentQty - 1 };
            toast.success(`${name} healed ${amount} HP! (${desc}) — ${currentQty - 1} left`);
            return newInventory;
        });
        setHealPanel(null);
        setHealTargetId('');
    };

    const handleSetQuantity = (itemName, quantity) => {
        // Allow empty string while typing — show blank without touching the real
        // quantity yet. Previously this wrote quantity: 0 straight into state, so
        // clearing the field and blurring/navigating away before typing a new
        // number silently collapsed the stock to 1 with no way back.
        const raw = String(quantity).trim();
        if (raw === '') {
            setInventory(prev => prev.map(item => {
                if (item.name.toLowerCase() === itemName.toLowerCase()) {
                    return { ...item, _editing: true };
                }
                return item;
            }));
            return;
        }
        const qty = Math.min(Math.max(parseInt(quantity) || 1, 1), 9999);

        setInventory(prev => prev.map(item => {
            if (item.name.toLowerCase() === itemName.toLowerCase()) {
                return { ...item, quantity: qty, _editing: undefined };
            }
            return item;
        }));
    };

    // Commit quantity on blur — if the field was left blank, the real quantity
    // was never touched (see handleSetQuantity), so this just clears the
    // "show blank" flag and restores the display.
    const handleQuantityBlur = (itemName) => {
        setInventory(prev => prev.map(item => {
            if (item.name.toLowerCase() === itemName.toLowerCase()) {
                return { ...item, quantity: Math.max(item.quantity || 1, 1), _editing: undefined };
            }
            return item;
        }));
    };

    const totalItems = inventory.reduce((sum, item) => sum + (item.quantity || 1), 0);
    const totalValue = inventory.reduce((sum, item) => sum + ((item.price || 0) * (item.quantity || 1)), 0);

    return (
        <div>
            <h2 className="section-title">Inventory</h2>
            <p className="section-description">
                Track items, medicine, Poké Balls, and equipment. Tap an item for details or to adjust quantity.
            </p>

            <div className="section-card-purple">
                <h3 className="section-title-purple">
                    <span>🎒</span> Items
                    <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                            onClick={() => setShowSearch(s => !s)}
                            aria-pressed={showSearch}
                            title={showSearch ? 'Hide search & filters' : 'Search & filter inventory'}
                            style={{
                                background: showSearch ? 'var(--gradient-purple)' : 'none',
                                border: showSearch ? 'none' : '1px solid var(--border-medium)',
                                borderRadius: '6px',
                                color: showSearch ? 'white' : 'var(--text-secondary)',
                                cursor: 'pointer',
                                padding: '4px 10px',
                                fontSize: '13px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                            }}
                        >
                            🔍 Filter{(searchQuery || filter !== 'all') && <span style={{ background: 'var(--poke-orange)', color: 'white', borderRadius: '8px', padding: '0 5px', fontSize: '10px', fontWeight: 700 }}>{[searchQuery, filter !== 'all'].filter(Boolean).length}</span>}
                        </button>
                        <button
                            onClick={() => showAddItem ? setShowAddItem(false) : openAddPanel()}
                            title={showAddItem ? 'Close Add Item' : 'Add Item to inventory'}
                            style={{
                                padding: '5px 14px',
                                fontSize: '13px',
                                background: showAddItem ? 'var(--border-medium)' : 'var(--gradient-purple)',
                                color: showAddItem ? 'var(--text-primary)' : 'white',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                            }}
                        >
                            {showAddItem ? '✕ Close' : '+ Add Item'}
                        </button>
                    </span>
                </h3>
                {inventory.length > 0 && (
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '12px', paddingLeft: '2px' }}>
                        {totalItems} total · {inventory.length} unique{totalValue > 0 ? ` · ₽${totalValue.toLocaleString()}` : ''}
                    </div>
                )}

                {/* Search and Filter */}
                {showSearch && <div style={{ display: 'flex', gap: '10px', marginBottom: '15px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                        type="text"
                        placeholder="Search inventory..."
                        aria-label="Search inventory"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        style={{
                            flex: 1,
                            minWidth: '150px',
                            padding: '8px 12px',
                            borderRadius: '6px',
                            border: '1px solid var(--border-medium)',
                            background: 'var(--input-bg)',
                            color: 'var(--text-primary)'
                        }}
                    />
                    {(searchQuery || filter !== 'all') && (
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)', alignSelf: 'center', whiteSpace: 'nowrap' }}>
                            {filteredInventory.length} item{filteredInventory.length !== 1 ? 's' : ''}
                        </span>
                    )}
                    <select
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                        aria-label="Filter inventory by type"
                        style={{
                            padding: '8px 12px',
                            borderRadius: '6px',
                            border: '1px solid var(--border-medium)',
                            background: filter !== 'all' ? getTypeColor(filter) : 'var(--input-bg)',
                            color: filter !== 'all' ? 'white' : 'var(--text-primary)'
                        }}
                    >
                        {availableTypes.map(cat => (
                            <option key={cat} value={cat}>
                                {cat === 'all' ? 'All Items' : `${getTypeIcon(cat)} ${cat.charAt(0).toUpperCase() + cat.slice(1)}`}
                            </option>
                        ))}
                    </select>
                    <select
                        value={inventorySort}
                        onChange={(e) => { setInventorySort(e.target.value); sortInventory(e.target.value); }}
                        title="Sorting permanently reorders the list"
                        style={{
                            padding: '8px 12px',
                            borderRadius: '6px',
                            border: inventorySort ? `2px solid var(--color-purple)` : '1px solid var(--border-medium)',
                            background: inventorySort ? 'var(--input-bg-hover, var(--input-bg))' : 'var(--input-bg)',
                            color: 'var(--text-primary)'
                        }}
                    >
                        <option value="">Sort by...</option>
                        <option value="name">↑ Name (A→Z)</option>
                        <option value="type">↑ Type (A→Z)</option>
                        <option value="quantity">↓ Quantity (High→Low)</option>
                    </select>
                    {inventorySort && (
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)', alignSelf: 'center', whiteSpace: 'nowrap' }}>sorted</span>
                    )}
                    <button
                        onClick={() => setGroupByCategory(v => !v)}
                        aria-pressed={groupByCategory}
                        title={groupByCategory ? 'Show as one flat list' : 'Group items by category'}
                        style={{
                            padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold',
                            border: groupByCategory ? '2px solid var(--color-purple)' : '1px solid var(--border-medium)',
                            background: groupByCategory ? 'var(--color-purple)' : 'var(--input-bg)',
                            color: groupByCategory ? 'white' : 'var(--text-primary)',
                        }}
                    >
                        🗂️ Group by Category
                    </button>
                </div>}

                {/* Add Item Panel */}
                {showAddItem && (
                    <div ref={addPanelRef} className="add-item-panel" style={{ marginBottom: '15px' }}>
                        {/* Search and Quantity Row */}
                        <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', alignItems: 'center' }}>
                            <div style={{ flex: 1, position: 'relative' }}>
                                <input
                                    type="text"
                                    placeholder="Search items by name or effect..."
                                    aria-label="Search items by name or effect"
                                    value={itemSearch}
                                    onChange={(e) => setItemSearch(e.target.value)}
                                    autoFocus
                                    style={{
                                        width: '100%',
                                        padding: '10px 12px',
                                        paddingRight: itemSearch ? '32px' : '12px',
                                        borderRadius: '6px',
                                        border: '1px solid var(--border-medium)',
                                        background: 'var(--input-bg)',
                                        color: 'var(--text-primary)',
                                        boxSizing: 'border-box'
                                    }}
                                />
                                {itemSearch && (
                                    <button
                                        onClick={() => setItemSearch('')}
                                        style={{
                                            position: 'absolute',
                                            right: '8px',
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            background: 'var(--text-muted)',
                                            color: 'white',
                                            border: 'none',
                                            borderRadius: '50%',
                                            width: '20px',
                                            height: '20px',
                                            cursor: 'pointer',
                                            fontSize: '12px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}
                                        aria-label="Clear item search"
                                    >✕</button>
                                )}
                            </div>
                            <div className="quantity-input-group" style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)' }}>
                                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Qty:</span>
                                <input
                                    type="number"
                                    value={addQuantity}
                                    onChange={(e) => setAddQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                                    min="1"
                                    style={{ width: '50px', padding: '4px', borderRadius: '4px', border: '1px solid var(--border-medium)', textAlign: 'center', fontWeight: 'bold', background: 'var(--input-bg)', color: 'var(--text-primary)' }}
                                />
                            </div>
                        </div>

                        {/* Filter and Sort Row */}
                        <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                            {/* Type Filter */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)' }}>Type:</span>
                                <select
                                    value={addItemFilter}
                                    onChange={(e) => setAddItemFilter(e.target.value)}
                                    aria-label="Filter items by type"
                                    style={{
                                        padding: '6px 10px',
                                        borderRadius: '6px',
                                        border: '1px solid var(--border-medium)',
                                        background: addItemFilter !== 'all' ? getTypeColor(addItemFilter) : 'var(--input-bg)',
                                        color: addItemFilter !== 'all' ? 'white' : 'var(--text-primary)',
                                        fontWeight: 'bold',
                                        fontSize: '12px',
                                        cursor: 'pointer',
                                        textTransform: 'capitalize'
                                    }}
                                >
                                    {availableTypes.map(cat => (
                                        <option key={cat} value={cat}>
                                            {cat === 'all' ? 'All Types' : `${getTypeIcon(cat)} ${cat.charAt(0).toUpperCase() + cat.slice(1)}`}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Sort */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)' }}>Sort:</span>
                                <select
                                    value={addItemSort}
                                    onChange={(e) => setAddItemSort(e.target.value)}
                                    style={{
                                        padding: '6px 10px',
                                        borderRadius: '6px',
                                        border: '1px solid var(--border-medium)',
                                        background: 'var(--input-bg)',
                                        color: 'var(--text-primary)',
                                        fontWeight: 'bold',
                                        fontSize: '12px',
                                        cursor: 'pointer'
                                    }}
                                >
                                    <option value="name">↑ Name (A→Z)</option>
                                    <option value="type">↑ Type (A→Z)</option>
                                </select>
                            </div>

                            {/* Results count */}
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)', marginLeft: 'auto' }}>
                                {availableItems.length} items
                            </span>
                        </div>

                        <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                            {availableItems.map(([name, data]) => {
                                return (
                                    <div
                                        key={name}
                                        className="item-list-card"
                                        style={{
                                            marginBottom: '6px',
                                            borderRadius: '8px',
                                            borderLeft: `4px solid ${getTypeColor(data.type)}`,
                                            overflow: 'hidden'
                                        }}
                                    >
                                        <div
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                padding: '10px 12px',
                                                gap: '8px'
                                            }}
                                        >
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontWeight: 'bold', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                    {name}
                                                    <span style={{
                                                        padding: '2px 6px',
                                                        background: getTypeColor(data.type),
                                                        color: 'white',
                                                        borderRadius: '10px',
                                                        fontSize: '11px',
                                                        textTransform: 'capitalize'
                                                    }}>
                                                        {getTypeIcon(data.type)} {data.type || 'misc'}
                                                    </span>
                                                </div>
                                                {data.effect && (
                                                    <div title={data.effect} style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                                                        {data.effect}
                                                    </div>
                                                )}
                                            </div>
                                            <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                                                <button
                                                    onClick={() => setDetailModal({ show: true, type: 'item', name, data })}
                                                    title={`View ${name} details`}
                                                    aria-label={`View details for ${name}`}
                                                    className="quantity-btn"
                                                    style={{ background: 'none', border: '1px solid var(--border-medium)', borderRadius: '50%', width: '28px', height: '28px', fontSize: '13px', cursor: 'pointer', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                                                >ℹ</button>
                                                <button
                                                    onClick={() => handleAddItem(name, data, addQuantity)}
                                                    style={{
                                                        padding: '6px 14px',
                                                        background: 'var(--stat-hp)',
                                                        color: 'white',
                                                        border: 'none',
                                                        borderRadius: '6px',
                                                        cursor: 'pointer',
                                                        fontSize: '13px',
                                                        fontWeight: 'bold',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: '4px'
                                                    }}
                                                >
                                                    {addQuantity > 1 ? `Add ×${addQuantity}` : 'Add'}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}

                            {/* Custom Item */}
                            {itemSearch && !availableItems.some(([name]) => name.toLowerCase() === itemSearch.toLowerCase()) && (
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        padding: '12px',
                                        background: 'var(--bg-light)',
                                        borderRadius: '8px',
                                        marginTop: '8px',
                                        border: '2px dashed var(--stat-hp)'
                                    }}
                                >
                                    <div>
                                        <div style={{ fontWeight: 'bold', fontSize: '14px' }}>Add Custom: "{itemSearch}"</div>
                                        <div className="text-muted" style={{ fontSize: '12px' }}>Not in database — will be added as misc item</div>
                                    </div>
                                    <button
                                        onClick={() => handleAddItem(itemSearch, { type: 'misc' }, addQuantity)}
                                        style={{
                                            padding: '6px 14px',
                                            background: 'var(--color-purple)',
                                            color: 'white',
                                            border: 'none',
                                            borderRadius: '6px',
                                            cursor: 'pointer',
                                            fontSize: '13px',
                                            fontWeight: 'bold'
                                        }}
                                    >
                                        +{addQuantity} Custom
                                    </button>
                                </div>
                            )}

                            {availableItems.length === 0 && (
                                <div className="empty-state" style={{ padding: '24px' }}>
                                    <span className="empty-state-icon" style={{ fontSize: '32px' }}>🔍</span>
                                    <p className="empty-state-title" style={{ fontSize: '14px' }}>
                                        {itemSearch || addItemFilter !== 'all'
                                            ? 'No items match your search'
                                            : 'Search for items'}
                                    </p>
                                    <p className="empty-state-description" style={{ fontSize: '12px' }}>
                                        {itemSearch || addItemFilter !== 'all'
                                            ? 'Try a different search term or change the filter.'
                                            : 'Use the search box or filters above to find items.'}
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Inventory List */}
                {filteredInventory.length === 0 ? (
                    <div className="empty-state">
                        <span className="empty-state-icon">{inventory.length === 0 ? '🎒' : '🔍'}</span>
                        <p className="empty-state-title">
                            {inventory.length === 0 ? 'Inventory is empty' : 'No items found'}
                        </p>
                        <p className="empty-state-description">
                            {inventory.length === 0
                                ? 'Add items from the item database to track your supplies.'
                                : 'Try adjusting your search or filter.'}
                        </p>
                        {inventory.length === 0 && (
                            <button
                                className="btn btn-primary"
                                onClick={openAddPanel}
                                style={{ marginTop: '16px' }}
                            >
                                + Add Items
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="detail-tile-grid inventory-tile-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
                        {displayList.map((item, index) => {
                            const itemType = (item.type || 'misc').toLowerCase();
                            const showHealPanel = healPanel?.itemName === item.name;
                            const prevType = groupByCategory && index > 0 ? (displayList[index - 1].type || 'misc').toLowerCase() : null;
                            const isNewGroup = groupByCategory && itemType !== prevType;
                            const groupCount = isNewGroup
                                ? displayList.filter(i => (i.type || 'misc').toLowerCase() === itemType).length
                                : 0;
                            return (
                                <Fragment key={`${item.name}-${index}`}>
                                {isNewGroup && (
                                    <div style={{
                                        gridColumn: '1 / -1', marginTop: index > 0 ? '8px' : 0,
                                        padding: '4px 2px', fontSize: '12px', fontWeight: 700,
                                        color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px',
                                        borderBottom: `2px solid ${getTypeColor(itemType)}`,
                                    }}>
                                        {getTypeIcon(itemType)} {itemType} ({groupCount})
                                    </div>
                                )}
                                <div
                                    className="detail-tile inventory-item-card"
                                    style={{
                                        alignItems: 'stretch',
                                        textAlign: 'left',
                                        cursor: 'default',
                                        gap: '8px',
                                        borderTop: `3px solid ${getTypeColor(itemType)}`,
                                        gridColumn: showHealPanel ? '1 / -1' : undefined
                                    }}
                                >
                                    {/* Low-stock corner flag — the qty input's own color already
                                        signals this, but it's easy to miss scanning a full grid of
                                        cards; this surfaces it from the card itself. */}
                                    {(item.quantity || 1) <= 2 && (
                                        <span
                                            aria-hidden="true"
                                            title={(item.quantity || 1) <= 1 ? 'Last one!' : 'Running low'}
                                            style={{
                                                position: 'absolute', top: '-1px', right: '10px',
                                                padding: '2px 8px', borderRadius: '0 0 6px 6px',
                                                fontSize: '10px', fontWeight: 800, color: 'white',
                                                background: (item.quantity || 1) <= 1 ? 'var(--color-danger-text)' : 'var(--poke-orange)',
                                                letterSpacing: '0.3px', textTransform: 'uppercase'
                                            }}
                                        >
                                            {(item.quantity || 1) <= 1 ? 'Last one' : 'Low'}
                                        </span>
                                    )}
                                    {/* Main row: item info + quantity controls */}
                                    <div className="inventory-main-row" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    {/* Item Info */}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontWeight: 'bold', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                            {item.name}
                                            <span style={{
                                                padding: '2px 6px',
                                                background: getTypeColor(itemType),
                                                color: 'white',
                                                borderRadius: '10px',
                                                fontSize: '11px',
                                                textTransform: 'capitalize'
                                            }}>
                                                {getTypeIcon(itemType)} {itemType}
                                            </span>
                                            <button
                                                onClick={() => setDetailModal({ show: true, type: 'item', name: item.name, data: { type: item.type, price: item.price, effect: item.effect } })}
                                                title={`View ${item.name} details`}
                                                aria-label={`View details for ${item.name}`}
                                                className="quantity-btn"
                                                style={{ background: 'none', border: '1px solid var(--border-medium)', borderRadius: '50%', width: '28px', height: '28px', fontSize: '13px', cursor: 'pointer', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0, flexShrink: 0 }}
                                            >ℹ</button>
                                        </div>
                                        {item.effect && (
                                            <div title={item.effect} style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                                                {item.effect}
                                            </div>
                                        )}
                                    </div>

                                    {/* Quantity Controls */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                        {/* −/qty/+ group */}
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        <button
                                            onClick={() => handleRemoveItem(item.name)}
                                            className="quantity-btn"
                                            aria-label={(item.quantity || 1) <= 1 ? 'Remove item' : 'Decrease quantity'}
                                            title={(item.quantity || 1) <= 1 ? 'Remove item' : 'Decrease quantity'}
                                            style={{
                                                width: '32px',
                                                height: '32px',
                                                borderRadius: '4px',
                                                cursor: 'pointer',
                                                fontSize: '16px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            }}
                                        >
                                            −
                                        </button>
                                        <input
                                            type="number"
                                            className="qty-input"
                                            value={item._editing ? '' : (item.quantity || 1)}
                                            onChange={(e) => handleSetQuantity(item.name, e.target.value)}
                                            onBlur={() => handleQuantityBlur(item.name)}
                                            min="1"
                                            max="9999"
                                            aria-label={`Quantity of ${item.name}`}
                                            title={(item.quantity || 1) <= 1 ? 'Last one!' : (item.quantity || 1) <= 2 ? 'Running low' : undefined}
                                            style={{
                                                width: '50px',
                                                textAlign: 'center',
                                                padding: '4px',
                                                border: `1px solid ${(item.quantity || 1) <= 1 ? 'var(--color-danger-text)' : (item.quantity || 1) <= 2 ? 'var(--poke-orange)' : 'var(--border-medium)'}`,
                                                borderRadius: '4px',
                                                fontSize: '14px',
                                                fontWeight: 'bold',
                                                background: 'var(--input-bg)',
                                                color: (item.quantity || 1) <= 1 ? 'var(--color-danger-text)' : (item.quantity || 1) <= 2 ? 'var(--poke-orange-text)' : 'var(--text-primary)'
                                            }}
                                        />
                                        <button
                                            onClick={() => handleAddItem(item.name, item, 1)}
                                            className="quantity-btn"
                                            aria-label="Increase quantity"
                                            title="Increase quantity"
                                            style={{
                                                width: '32px',
                                                height: '32px',
                                                borderRadius: '4px',
                                                cursor: 'pointer',
                                                fontSize: '16px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center'
                                            }}
                                        >
                                            +
                                        </button>
                                        </div>
                                        {/* Use/delete group */}
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        {!['held', 'hold item', 'tm', 'hm', 'key', 'evolution'].includes(itemType) && (
                                        <button
                                            onClick={() => handleUseItem(item.name)}
                                            className="btn btn-primary"
                                            style={{ padding: '4px 10px', fontSize: '13px' }}
                                            title={`Use one ${item.name}`}
                                        >
                                            Use
                                        </button>
                                        )}
                                        <button
                                            onClick={() => handleDeleteItem(item.name)}
                                            title={`Delete all ${item.name}`}
                                            aria-label={`Delete all ${item.name}`}
                                            className="quantity-btn"
                                            style={{
                                                width: '28px',
                                                height: '28px',
                                                background: 'none',
                                                color: 'var(--color-danger-text)',
                                                border: '1px solid var(--color-danger-text)',
                                                borderRadius: '4px',
                                                cursor: 'pointer',
                                                fontSize: '13px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                padding: 0,
                                                flexShrink: 0
                                            }}
                                        >
                                            ✕
                                        </button>
                                        </div>
                                    </div>
                                    </div>{/* end main row */}

                                    {/* Heal panel — shown for healing/berry items */}
                                    {showHealPanel && (
                                        <div ref={healPanelRef} style={{
                                            padding: '10px 12px',
                                            background: 'var(--input-bg)',
                                            borderRadius: '6px',
                                            border: '1px solid var(--stat-hp)',
                                            display: 'flex',
                                            flexWrap: 'wrap',
                                            gap: '8px',
                                            alignItems: 'center'
                                        }}>
                                            <div style={{ width: '100%', fontSize: '12px', fontWeight: 700, color: 'var(--stat-hp)', marginBottom: '2px' }}>
                                                Use {healPanel.itemName} on:
                                            </div>
                                            {party.length === 0 ? (
                                                <span style={{ fontSize: '13px', color: 'var(--text-muted)', flex: 1 }}>
                                                    No Pokémon in your party.
                                                </span>
                                            ) : null}
                                            {party.length > 0 && (
                                            <select
                                                value={healTargetId}
                                                onChange={(e) => setHealTargetId(e.target.value)}
                                                style={{
                                                    flex: 1,
                                                    minWidth: '120px',
                                                    padding: '6px 8px',
                                                    borderRadius: '4px',
                                                    border: '1px solid var(--border-medium)',
                                                    background: 'var(--input-bg)',
                                                    color: 'var(--text-primary)',
                                                    fontSize: '13px'
                                                }}
                                            >
                                                <option value="">— Pick Pokémon —</option>
                                                {party.map(p => {
                                                    const maxHP = calculatePokemonHP(p);
                                                    const currentHP = maxHP - (p.currentDamage || 0);
                                                    return (
                                                        <option key={p.id} value={String(p.id)}>
                                                            {p.name || p.species} ({currentHP}/{maxHP} HP)
                                                        </option>
                                                    );
                                                })}
                                            </select>
                                            )}
                                            {party.length > 0 && (() => {
                                                const invItem = inventory.find(i => i.name.toLowerCase() === healPanel.itemName.toLowerCase());
                                                const effect = invItem?.effect || '';
                                                const reviveHp = parseReviveAmount(effect);
                                                const statusCure = parseStatusCure(effect);
                                                const formula = parseHealFormula(effect);
                                                const target = party.find(p => String(p.id) === healTargetId);
                                                const targetMaxHP = target ? calculatePokemonHP(target) : 0;
                                                const targetConditions = target?.statusConditions || {};

                                                let label, applyLabel, disabled, disabledReason;
                                                if (reviveHp !== null) {
                                                    label = `💫 Revive to ${reviveHp} HP`;
                                                    applyLabel = 'Apply';
                                                    const isFainted = target && targetMaxHP - (target.currentDamage || 0) <= 0;
                                                    disabled = !target || !isFainted;
                                                    disabledReason = target && !isFainted ? 'Only usable on a fainted Pokémon' : undefined;
                                                } else if (statusCure !== null) {
                                                    const applicable = target && (statusCure === 'all'
                                                        ? Object.values(targetConditions).some(Boolean)
                                                        : statusCure.some(k => targetConditions[k]));
                                                    label = statusCure === 'all' ? '✨ Cures any status' : `✨ Cures ${statusCure.map(statusLabel).join('/')}`;
                                                    applyLabel = 'Apply';
                                                    disabled = !target || !applicable;
                                                    disabledReason = target && !applicable ? "Pokémon doesn't have a status this cures" : undefined;
                                                } else {
                                                    const healsHP = formula.type === 'dice' || formula.type === 'fraction';
                                                    label = formula.type === 'dice' ? `🎲 ${formula.formula}`
                                                        : formula.type === 'fraction' ? `📊 ${formula.num}/${formula.denom} Max HP`
                                                        : '✨ Status';
                                                    applyLabel = 'Roll & Apply';
                                                    const isFullHP = target && (target.currentDamage || 0) <= 0;
                                                    // A fraction formula floors — on a low-maxHP target it can round down to 0
                                                    // even when not at full HP, which would still consume the item for nothing.
                                                    const wouldHealZero = target && formula.type === 'fraction'
                                                        && Math.floor(targetMaxHP * formula.num / formula.denom) === 0;
                                                    disabled = !target || (healsHP && (isFullHP || wouldHealZero));
                                                    disabledReason = !target ? undefined
                                                        : isFullHP && healsHP ? 'Already at full HP'
                                                        : wouldHealZero ? `Would heal 0 HP at ${targetMaxHP} Max HP — item would be wasted`
                                                        : undefined;
                                                }

                                                return (
                                                    <>
                                                        <span style={{
                                                            padding: '6px 8px',
                                                            borderRadius: '4px',
                                                            border: '1px solid var(--border-medium)',
                                                            background: 'var(--input-bg)',
                                                            color: 'var(--text-primary)',
                                                            fontSize: '13px',
                                                            fontWeight: 'bold',
                                                            whiteSpace: 'nowrap'
                                                        }}>
                                                            {label}
                                                        </span>
                                                        <button
                                                            onClick={handleApplyHeal}
                                                            disabled={disabled}
                                                            title={disabledReason}
                                                            style={{
                                                                padding: '6px 12px',
                                                                background: !disabled ? 'var(--stat-hp)' : 'var(--collapsed-btn-bg)',
                                                                color: !disabled ? 'white' : 'var(--collapsed-btn-text)',
                                                                border: 'none',
                                                                borderRadius: '4px',
                                                                cursor: !disabled ? 'pointer' : 'not-allowed',
                                                                fontSize: '12px',
                                                                fontWeight: 'bold'
                                                            }}
                                                        >
                                                            {applyLabel}
                                                        </button>
                                                    </>
                                                );
                                            })()}
                                            <button
                                                onClick={() => setHealPanel(null)}
                                                style={{
                                                    padding: '6px 10px',
                                                    background: 'var(--bg-light)',
                                                    color: 'var(--text-primary)',
                                                    border: '1px solid var(--border-medium)',
                                                    borderRadius: '4px',
                                                    cursor: 'pointer',
                                                    fontSize: '12px'
                                                }}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    )}
                                </div>
                                </Fragment>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default InventoryTab;
