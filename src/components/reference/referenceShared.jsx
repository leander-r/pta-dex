// ============================================================
// Reference Tab — Shared Pagination
// ============================================================
// PokedexSection already had its own paginator (50/page); the other 5 list-based
// sections (Moves/Abilities/Natures/Trainer Classes/Trainer Features) rendered their
// entire filtered result set unpaginated instead, a real scalability gap for the
// larger catalogs. This is that same pattern, extracted so it isn't hand-rolled once
// per section — PokedexSection's own paginator is left as-is rather than migrated,
// to avoid risking a regression in an already-working, well-tested section for no
// functional gain.

import { useState, useRef, useEffect } from 'react';

export const PAGE_SIZE = 30;

/** Pagination state + slicing for a filtered list. Resets to page 0 whenever
    `resetKey` changes (pass a value — or JSON-able object — derived from the active
    filters/search/sort, so changing any of them re-starts from page 1). `justReset`
    is briefly true right after an actual reset (not on initial mount), so callers
    can show a one-line "why did my view change" cue instead of silently snapping
    back to page 1 with no explanation. */
export function usePagination(filteredList, resetKey, pageSize = PAGE_SIZE) {
    const [page, setPage] = useState(0);
    const [justReset, setJustReset] = useState(false);
    const listRef = useRef(null);

    const prevKeyRef = useRef(resetKey);
    if (prevKeyRef.current !== resetKey) {
        prevKeyRef.current = resetKey;
        if (page !== 0) {
            setPage(0);
            setJustReset(true);
        }
    }

    useEffect(() => {
        if (!justReset) return;
        const timer = setTimeout(() => setJustReset(false), 2500);
        return () => clearTimeout(timer);
    }, [justReset]);

    const totalPages = Math.max(1, Math.ceil(filteredList.length / pageSize));
    const pageItems = filteredList.slice(page * pageSize, (page + 1) * pageSize);
    return { page, setPage, totalPages, pageItems, listRef, justReset };
}

/** "X–Y / Z" range label — renders nothing when the list fits on one page. */
export const PageRangeLabel = ({ page, pageSize = PAGE_SIZE, total, justReset }) => {
    if (total <= pageSize) return null;
    return (
        <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span>{page * pageSize + 1}–{Math.min((page + 1) * pageSize, total)} / {total}</span>
            {justReset && (
                <span style={{ color: 'var(--color-purple)', fontStyle: 'italic' }}>— back to page 1 for your new filter</span>
            )}
        </div>
    );
};

/** First/Prev/"Page N of M"/Next/Last controls — renders nothing when the list fits
    on one page. `onPageChange` is optional, for a section to clear its own
    per-item expanded/selected state when the page changes. */
export const Pager = ({ page, setPage, totalPages, total, pageSize = PAGE_SIZE, listRef, onPageChange }) => {
    if (total <= pageSize) return null;

    const goTo = (p) => {
        setPage(p);
        onPageChange?.();
        listRef?.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    const btnStyle = (disabled) => ({
        padding: '7px 12px', borderRadius: '6px', border: '1px solid var(--border-medium)',
        background: 'var(--bg-secondary)', color: 'var(--text-primary)',
        cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.4 : 1, fontSize: '12px'
    });
    const atStart = page === 0;
    const atEnd = page >= totalPages - 1;

    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
            <button onClick={() => goTo(0)} disabled={atStart} aria-label="First page" style={btnStyle(atStart)}>«</button>
            <button onClick={() => goTo(page - 1)} disabled={atStart} aria-label="Previous page" style={btnStyle(atStart)}>‹ Prev</button>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '0 4px' }}>Page {page + 1} of {totalPages}</span>
            <button onClick={() => goTo(page + 1)} disabled={atEnd} aria-label="Next page" style={btnStyle(atEnd)}>Next ›</button>
            <button onClick={() => goTo(totalPages - 1)} disabled={atEnd} aria-label="Last page" style={btnStyle(atEnd)}>»</button>
        </div>
    );
};
