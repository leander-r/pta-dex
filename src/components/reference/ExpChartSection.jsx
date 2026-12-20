// ============================================================
// EXP Chart Section Component
// ============================================================

import { GAME_DATA } from '../../data/configs.js';

const ExpChartSection = () => {
    const expChart = GAME_DATA.pokemonExpChart || {};
    const levels = Object.keys(expChart).map(Number).sort((a, b) => a - b);

    // Growth-curve sparkline — "how much harder each level gets" at a glance,
    // before diving into the exact numbers in the table below.
    const maxExp = Math.max(1, ...levels.map(lvl => expChart[lvl] || 0));
    const sparkW = 600, sparkH = 80, sparkPad = 4;
    const sparkPoints = levels.map((lvl, i) => {
        const x = sparkPad + (i / Math.max(1, levels.length - 1)) * (sparkW - sparkPad * 2);
        const y = sparkH - sparkPad - ((expChart[lvl] || 0) / maxExp) * (sparkH - sparkPad * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');

    return (
        <div>
            <h3>Pokémon Experience Chart</h3>
            <p style={{ marginBottom: '15px', fontSize: '13px', color: 'var(--text-muted)' }}>
                Experience points required to reach each level.
            </p>

            {levels.length > 1 && (
                <div style={{ marginBottom: '15px', padding: '10px 12px', background: 'var(--tint-purple-bg)', borderRadius: '8px', border: '1px solid var(--tint-purple-border)' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-purple)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>
                        Growth Curve — Lv.{levels[0]} to Lv.{levels[levels.length - 1]}
                    </div>
                    <svg viewBox={`0 0 ${sparkW} ${sparkH}`} style={{ width: '100%', height: '70px', display: 'block' }} preserveAspectRatio="none">
                        <polyline points={sparkPoints} fill="none" stroke="var(--color-purple)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                    </svg>
                </div>
            )}

            <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <thead>
                        <tr style={{ background: 'var(--color-purple)', color: 'white' }}>
                            <th style={{ padding: '8px', textAlign: 'center', width: '60px' }}>Level</th>
                            <th style={{ padding: '8px', textAlign: 'right' }}>Total EXP</th>
                            <th style={{ padding: '8px', textAlign: 'center', width: '60px' }}>Level</th>
                            <th style={{ padding: '8px', textAlign: 'right' }}>Total EXP</th>
                            <th style={{ padding: '8px', textAlign: 'center', width: '60px' }}>Level</th>
                            <th style={{ padding: '8px', textAlign: 'right' }}>Total EXP</th>
                        </tr>
                    </thead>
                    <tbody>
                        {Array.from({ length: Math.ceil(levels.length / 3) }).map((_, rowIdx) => {
                            const colSize = Math.ceil(levels.length / 3);
                            const level1 = levels[rowIdx];
                            const level2 = levels[rowIdx + colSize];
                            const level3 = levels[rowIdx + colSize * 2];

                            return (
                                <tr key={rowIdx} style={{ background: rowIdx % 2 === 0 ? 'var(--bg-light)' : 'var(--input-bg)' }}>
                                    {level1 !== undefined && (
                                        <>
                                            <td style={{ padding: '6px', textAlign: 'center', fontWeight: 'bold' }}>{level1}</td>
                                            <td style={{ padding: '6px', textAlign: 'right' }}>{(expChart[level1] || 0).toLocaleString()}</td>
                                        </>
                                    )}
                                    {level1 === undefined && <><td></td><td></td></>}

                                    {level2 !== undefined && (
                                        <>
                                            <td style={{ padding: '6px', textAlign: 'center', fontWeight: 'bold', borderLeft: '2px solid var(--border-medium)' }}>{level2}</td>
                                            <td style={{ padding: '6px', textAlign: 'right' }}>{(expChart[level2] || 0).toLocaleString()}</td>
                                        </>
                                    )}
                                    {level2 === undefined && <><td style={{ borderLeft: '2px solid var(--border-medium)' }}></td><td></td></>}

                                    {level3 !== undefined && (
                                        <>
                                            <td style={{ padding: '6px', textAlign: 'center', fontWeight: 'bold', borderLeft: '2px solid var(--border-medium)' }}>{level3}</td>
                                            <td style={{ padding: '6px', textAlign: 'right' }}>{(expChart[level3] || 0).toLocaleString()}</td>
                                        </>
                                    )}
                                    {level3 === undefined && <><td style={{ borderLeft: '2px solid var(--border-medium)' }}></td><td></td></>}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Quick Reference */}
            <div style={{ marginTop: '20px', padding: '15px', background: 'var(--tint-purple-bg)', borderRadius: '8px' }}>
                <h4 style={{ marginBottom: '10px', color: 'var(--text-primary)' }}>Key Milestones</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '10px' }}>
                    {[10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(level => (
                        <div key={level} style={{ padding: '8px', background: 'var(--input-bg)', borderRadius: '6px', textAlign: 'center' }}>
                            <div style={{ fontWeight: 'bold', color: 'var(--color-purple)' }}>Level {level}</div>
                            <div style={{ fontSize: '12px' }}>{(expChart[level] || 0).toLocaleString()} EXP</div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default ExpChartSection;
