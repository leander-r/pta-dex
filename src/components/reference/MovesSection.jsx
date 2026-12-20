// ============================================================
// Moves Section Component
// ============================================================

import { useMemo } from 'react';
import { GAME_DATA } from '../../data/configs.js';
import { getTypeColor, getContrastTextColor, getTypeIcon } from '../../utils/typeUtils.js';
import { POKEMON_TYPES } from '../../data/typeChart.js';
import { useDetailModal, useFilter } from '../../contexts/index.js';
import { usePagination, PageRangeLabel, Pager } from './referenceShared.jsx';

/**
 * MovesSection - Display and search moves database
 * Uses ModalContext for showDetail, FilterContext for filter state
 */
const MovesSection = () => {
    const { showDetail } = useDetailModal();
    const { movesFilter: filter, setMovesFilter: setFilter } = useFilter();

    const filteredMoves = useMemo(() => {
        return Object.entries(GAME_DATA.moves || {})
            .filter(([name, data]) => {
                const searchLower = filter.search.toLowerCase();
                const matchesSearch = !filter.search ||
                    name.toLowerCase().includes(searchLower) ||
                    (data.effect && data.effect.toLowerCase().includes(searchLower)) ||
                    (data.description && data.description.toLowerCase().includes(searchLower));
                const matchesType = !filter.type || data.type === filter.type;
                const matchesCategory = !filter.category || data.category === filter.category;
                const matchesFrequency = !filter.frequency ||
                    (data.frequency && data.frequency.toLowerCase().includes(filter.frequency.toLowerCase()));
                return matchesSearch && matchesType && matchesCategory && matchesFrequency;
            })
            .sort((a, b) => {
                let cmp;
                switch (filter.sortBy) {
                    case 'type':
                        cmp = a[1].type.localeCompare(b[1].type);
                        break;
                    case 'category':
                        cmp = a[1].category.localeCompare(b[1].category);
                        break;
                    case 'damage': {
                        const getDamageValue = (d) => {
                            if (!d) return 0;
                            const match = d.match(/(\d+)d(\d+)/);
                            return match ? parseInt(match[1]) * parseInt(match[2]) : 0;
                        };
                        cmp = getDamageValue(b[1].damage) - getDamageValue(a[1].damage);
                        break;
                    }
                    default:
                        cmp = a[0].localeCompare(b[0]);
                }
                return filter.sortDir === 'asc' ? cmp : -cmp;
            });
    }, [filter]);

    const totalMoves = Object.keys(GAME_DATA.moves || {}).length;
    const { page, setPage, totalPages, pageItems, listRef, justReset } = usePagination(filteredMoves, filter);

    return (
        <div>
            <h3 style={{ marginBottom: '6px' }}>Moves Database ({totalMoves} moves)</h3>
            <p style={{ marginBottom: '15px', fontSize: '13px', color: 'var(--text-muted)' }}>
                Search and filter all moves. Click a move to see full details.
            </p>

            {/* Search and Filters */}
            <div className="section-card" style={{ marginBottom: '15px' }}>
                <div style={{ marginBottom: '12px' }}>
                    <input
                        type="text"
                        placeholder="Search by name, effect, or description..."
                        value={filter.search}
                        onChange={(e) => setFilter(prev => ({ ...prev, search: e.target.value }))}
                        style={{
                            width: '100%',
                            padding: '10px 15px',
                            borderRadius: '8px',
                            border: '1px solid var(--border-medium)',
                            fontSize: '14px',
                            background: 'var(--input-bg)',
                            color: 'var(--text-primary)'
                        }}
                    />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                    <select
                        value={filter.type}
                        onChange={(e) => setFilter(prev => ({ ...prev, type: e.target.value }))}
                        style={{
                            padding: '8px 12px',
                            borderRadius: '6px',
                            border: '1px solid var(--border-medium)',
                            fontSize: '13px',
                            background: filter.type ? getTypeColor(filter.type) : 'var(--input-bg)',
                            color: filter.type ? 'white' : 'var(--text-primary)'
                        }}
                    >
                        <option value="">All Types</option>
                        {POKEMON_TYPES.map(type => (
                            <option key={type} value={type}>{getTypeIcon(type)} {type}</option>
                        ))}
                    </select>

                    <select
                        value={filter.category}
                        onChange={(e) => setFilter(prev => ({ ...prev, category: e.target.value }))}
                        style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', fontSize: '13px', background: 'var(--input-bg)', color: 'var(--text-primary)' }}
                    >
                        <option value="">All Categories</option>
                        <option value="Physical">Physical (ATK)</option>
                        <option value="Special">Special (SATK)</option>
                        <option value="Status">Status</option>
                    </select>

                    <select
                        value={filter.frequency}
                        onChange={(e) => setFilter(prev => ({ ...prev, frequency: e.target.value }))}
                        style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', fontSize: '13px', background: 'var(--input-bg)', color: 'var(--text-primary)' }}
                    >
                        <option value="">All Frequencies</option>
                        <option value="At-Will">At-Will</option>
                        <option value="EOT">EOT</option>
                        <option value="Battle">Battle</option>
                        <option value="Center">Center</option>
                    </select>

                    <select
                        value={filter.sortBy}
                        onChange={(e) => setFilter(prev => ({ ...prev, sortBy: e.target.value }))}
                        style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', fontSize: '13px', background: 'var(--input-bg)', color: 'var(--text-primary)' }}
                    >
                        <option value="name">Sort: Name</option>
                        <option value="type">Sort: Type</option>
                        <option value="category">Sort: Category</option>
                        <option value="damage">Sort: Damage</option>
                    </select>

                    <button
                        onClick={() => setFilter(prev => ({ ...prev, sortDir: prev.sortDir === 'asc' ? 'desc' : 'asc' }))}
                        style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', cursor: 'pointer', fontSize: '13px', color: 'var(--text-primary)' }}
                    >
                        {filter.sortDir === 'asc' ? '↑ A-Z' : '↓ Z-A'}
                    </button>

                    {(filter.search || filter.type || filter.category || filter.frequency) && (
                        <button
                            onClick={() => setFilter({ search: '', type: '', category: '', frequency: '', sortBy: 'name', sortDir: 'asc' })}
                            style={{ padding: '8px 12px', borderRadius: '6px', border: 'none', background: 'var(--danger-btn-start)', color: 'white', cursor: 'pointer', fontSize: '13px' }}
                        >
                            Clear
                        </button>
                    )}
                </div>
            </div>

            {/* Quick Type Buttons */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '15px' }}>
                {POKEMON_TYPES.map(type => (
                    <button
                        key={type}
                        className={`type-pill-single type-${type.toLowerCase()}`}
                        onClick={() => setFilter(prev => ({ ...prev, type: prev.type === type ? '' : type }))}
                        style={{
                            border: filter.type === type ? '2px solid var(--moves-type-btn-border)' : '2px solid transparent',
                            color: getContrastTextColor(getTypeColor(type)),
                            cursor: 'pointer',
                            opacity: filter.type && filter.type !== type ? 0.5 : 1
                        }}
                    >
                        {getTypeIcon(type)} {type}
                    </button>
                ))}
            </div>

            {/* Results Count */}
            <div style={{ marginBottom: '10px', fontSize: '13px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <span>Showing {filteredMoves.length} of {totalMoves} moves</span>
                <PageRangeLabel page={page} total={filteredMoves.length} justReset={justReset} />
            </div>

            {/* Moves List */}
            <div ref={listRef}>
                {filteredMoves.length === 0 ? (
                    <div className="empty-state">
                        <span className="empty-state-icon">⚔️</span>
                        <p className="empty-state-title">No moves found</p>
                        <p className="empty-state-description">Try adjusting your search or filters.</p>
                    </div>
                ) : (
                    <div className="detail-tile-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', padding: '2px' }}>
                    {pageItems.map(([move, data]) => (
                        <div
                            key={move}
                            className="detail-tile"
                            style={{
                                alignItems: 'stretch',
                                textAlign: 'left',
                                background: 'var(--moves-card-bg)',
                                borderLeft: `4px solid ${getTypeColor(data.type)}`
                            }}
                            onClick={() => showDetail && showDetail('move', move, data)}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <strong style={{ fontSize: '14px', color: 'var(--text-primary)' }}>{move}</strong>
                                    <span
                                        className={`type-pill-single type-${data.type.toLowerCase()}`}
                                        style={{ color: getContrastTextColor(getTypeColor(data.type)) }}
                                    >
                                        {getTypeIcon(data.type)} {data.type}
                                    </span>
                                    <span style={{
                                        padding: '2px 8px',
                                        borderRadius: '4px',
                                        fontSize: '12px',
                                        background: data.category === 'Physical' ? 'var(--moves-category-physical-bg)' : data.category === 'Special' ? 'var(--moves-category-special-bg)' : 'var(--moves-category-status-bg)',
                                        color: data.category === 'Physical' ? 'var(--moves-category-physical-text)' : data.category === 'Special' ? 'var(--moves-category-special-text)' : 'var(--moves-category-status-text)'
                                    }}>
                                        {data.category}
                                    </span>
                                </div>
                                <div style={{ display: 'flex', gap: '12px', fontSize: '12px', color: 'var(--text-secondary)', alignItems: 'center' }}>
                                    {data.damage && (
                                        <span style={{ fontWeight: 'bold', color: 'var(--moves-damage-text)' }}>
                                            {data.damage}
                                        </span>
                                    )}
                                    <span style={{ color: 'var(--moves-frequency-text)' }}>{data.frequency}</span>
                                    {showDetail && <span style={{ color: 'var(--text-muted)', fontSize: '16px', lineHeight: 1 }}>›</span>}
                                </div>
                            </div>
                            {data.range && (
                                <div style={{ fontSize: '12px', color: 'var(--moves-range-text)', marginTop: '4px' }}>
                                    {data.range}
                                </div>
                            )}
                            {data.effect && (
                                <div style={{ fontSize: '12px', color: 'var(--moves-effect-text)', marginTop: '6px', lineHeight: '1.4' }}>
                                    {data.effect.length > 150 ? data.effect.substring(0, 150) + '...' : data.effect}
                                </div>
                            )}
                        </div>
                    ))}
                    </div>
                )}
            </div>

            <Pager page={page} setPage={setPage} totalPages={totalPages} total={filteredMoves.length} listRef={listRef} />
        </div>
    );
};

export default MovesSection;
