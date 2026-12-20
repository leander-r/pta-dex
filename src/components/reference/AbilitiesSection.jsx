// ============================================================
// Abilities Section Component
// ============================================================

import { useMemo } from 'react';
import { GAME_DATA } from '../../data/configs.js';
import { useDetailModal, useFilter } from '../../contexts/index.js';
import { usePagination, PageRangeLabel, Pager } from './referenceShared.jsx';

/**
 * AbilitiesSection - Display and search abilities database
 * Uses ModalContext for showDetail, FilterContext for filter state
 */
const AbilitiesSection = () => {
    const { showDetail } = useDetailModal();
    const { abilitiesFilter: filter, setAbilitiesFilter: setFilter } = useFilter();

    const filteredAbilities = useMemo(() => {
        return Object.entries(GAME_DATA.abilities || {})
            .filter(([name, desc]) => {
                const searchLower = filter.search.toLowerCase();
                return !filter.search ||
                    name.toLowerCase().includes(searchLower) ||
                    desc.toLowerCase().includes(searchLower);
            })
            .sort((a, b) => {
                const cmp = a[0].localeCompare(b[0]);
                return filter.sortDir === 'asc' ? cmp : -cmp;
            });
    }, [filter]);

    const totalAbilities = Object.keys(GAME_DATA.abilities || {}).length;
    const { page, setPage, totalPages, pageItems, listRef, justReset } = usePagination(filteredAbilities, filter);

    const quickTerms = ['weather', 'contact', 'stat', 'damage', 'STAB', 'immunity', 'heal', 'status'];
    const quickTermIcons = { weather: '🌦️', contact: '👊', stat: '📊', damage: '💥', STAB: '🔥', immunity: '🛡️', heal: '❤️', status: '⚠️' };

    return (
        <div>
            <h3 style={{ marginBottom: '6px' }}>Abilities Database ({totalAbilities} abilities)</h3>
            <p style={{ marginBottom: '15px', fontSize: '13px', color: 'var(--text-muted)' }}>
                Browse and search all abilities. Click an ability to see full details.
            </p>

            {/* Search and Filters */}
            <div className="section-card" style={{ marginBottom: '15px' }}>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                        type="text"
                        placeholder="Search abilities by name or effect..."
                        value={filter.search}
                        onChange={(e) => setFilter(prev => ({ ...prev, search: e.target.value }))}
                        style={{
                            flex: '1',
                            minWidth: '200px',
                            padding: '10px 15px',
                            borderRadius: '8px',
                            border: '1px solid var(--border-medium)',
                            fontSize: '14px',
                            background: 'var(--input-bg)',
                            color: 'var(--text-primary)'
                        }}
                    />

                    <button
                        onClick={() => setFilter(prev => ({ ...prev, sortDir: prev.sortDir === 'asc' ? 'desc' : 'asc' }))}
                        style={{ padding: '10px 15px', borderRadius: '8px', border: '1px solid var(--border-medium)', background: 'var(--input-bg)', cursor: 'pointer', fontSize: '13px', color: 'var(--text-primary)' }}
                    >
                        {filter.sortDir === 'asc' ? '↑ A-Z' : '↓ Z-A'}
                    </button>

                    {filter.search && (
                        <button
                            onClick={() => setFilter({ search: '', sortDir: 'asc' })}
                            style={{ padding: '10px 15px', borderRadius: '8px', border: 'none', background: 'var(--danger-btn-start)', color: 'white', cursor: 'pointer', fontSize: '13px' }}
                        >
                            Clear
                        </button>
                    )}
                </div>

                {/* Quick Search */}
                <div style={{ marginTop: '10px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', marginRight: '4px' }}>Quick:</span>
                    {quickTerms.map(term => (
                        <button
                            key={term}
                            onClick={() => setFilter(prev => ({ ...prev, search: prev.search === term ? '' : term }))}
                            style={{
                                padding: '3px 8px',
                                borderRadius: '4px',
                                border: filter.search === term ? '2px solid var(--abilities-quick-btn-active-border)' : '1px solid var(--abilities-quick-btn-border)',
                                background: filter.search === term ? 'var(--abilities-quick-btn-active-bg)' : 'var(--abilities-quick-btn-bg)',
                                color: filter.search === term ? 'var(--abilities-quick-btn-active-text)' : 'var(--abilities-quick-btn-text)',
                                cursor: 'pointer',
                                fontSize: '12px'
                            }}
                        >
                            {quickTermIcons[term]} {term}
                        </button>
                    ))}
                </div>
            </div>

            {/* Results Count */}
            <div style={{ marginBottom: '10px', fontSize: '13px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <span>Showing {filteredAbilities.length} of {totalAbilities} abilities</span>
                <PageRangeLabel page={page} total={filteredAbilities.length} justReset={justReset} />
            </div>

            {/* Abilities List */}
            <div ref={listRef}>
                {filteredAbilities.length === 0 ? (
                    <div className="empty-state">
                        <span className="empty-state-icon">🔍</span>
                        <p className="empty-state-title">No abilities found</p>
                        <p className="empty-state-description">Try a different search term.</p>
                    </div>
                ) : (
                    <div className="detail-tile-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', padding: '2px' }}>
                    {pageItems.map(([name, desc]) => (
                        <div
                            key={name}
                            className="detail-tile"
                            style={{
                                alignItems: 'stretch',
                                textAlign: 'left',
                                background: 'var(--abilities-card-bg)',
                                borderLeft: '4px solid var(--abilities-card-border)',
                                cursor: showDetail ? 'pointer' : 'default'
                            }}
                            onClick={() => showDetail && showDetail('ability', name, desc)}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                                <div style={{ fontWeight: 'bold', fontSize: '14px', marginBottom: '4px', color: 'var(--abilities-name-text)' }}>
                                    {name}
                                </div>
                                {showDetail && <span style={{ color: 'var(--text-muted)', fontSize: '16px', lineHeight: 1, flexShrink: 0 }}>›</span>}
                            </div>
                            <div style={{ fontSize: '13px', color: 'var(--abilities-desc-text)', lineHeight: '1.4' }}>
                                {desc}
                            </div>
                        </div>
                    ))}
                    </div>
                )}
            </div>

            <Pager page={page} setPage={setPage} totalPages={totalPages} total={filteredAbilities.length} listRef={listRef} />
        </div>
    );
};

export default AbilitiesSection;
