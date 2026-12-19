// ============================================================
// Trainer Classes Component
// ============================================================

import { useState } from 'react';
import { useTrainerContext, useGameData, useConfirmModal, useHelp } from '../../contexts/index.js';
import { HELP_BTN_STYLE } from '../common/helpBtnStyle.js';
import toast from '../../utils/toast.js';

/**
 * TrainerClasses - Manage trainer classes
 * Uses contexts for state management
 */
const TrainerClasses = () => {
    const { trainer, setTrainer } = useTrainerContext();
    const { GAME_DATA } = useGameData();
    const { showConfirm } = useConfirmModal();
    const { showHelp } = useHelp();
    const maxClasses = trainer.level < 5 ? 1 : trainer.level < 12 ? 2 : trainer.level < 24 ? 3 : 4;
    const currentClasses = trainer.classes || [];

    // State for skill selection when adding a class
    const [pendingClass, setPendingClass] = useState(null);
    const [selectedClassSkills, setSelectedClassSkills] = useState([]);
    // Start expanded when no class has been picked yet — otherwise a trainer's
    // first required class choice is hidden behind a collapsed panel.
    const [collapsed, setCollapsed] = useState(() => currentClasses.length > 0);

    // Minimal fallback pool when a class has no skillPool defined in game data (PH2 p.14: 8 skills per base class)
    const FALLBACK_SKILL_POOL = ['Browbeat', 'Sprint', 'Concentration', 'Healing', 'Investigate', 'Perception', 'Acrobatics', 'Stealth'];

    // Get skill pool for a class
    const getClassSkillPool = (className) => {
        const classData = GAME_DATA.trainerClasses?.[className];
        if (!classData?.skillPool) {
            return FALLBACK_SKILL_POOL;
        }
        return classData.skillPool;
    };

    // Get how many skills a class grants
    const getSkillCount = (className) => {
        const classData = GAME_DATA.trainerClasses?.[className];
        return classData?.type === 'base' ? 3 : 1;
    };

    // Helper to get skill rank from skills object (handles legacy array format)
    const getSkillRank = (skillName) => {
        const skills = trainer.skills || {};
        if (Array.isArray(skills)) {
            return skills.filter(s => s === skillName).length;
        }
        return skills[skillName] || 0;
    };

    // Check if a skill is already at max (rank 2, except HP skills which cap at rank 1)
    const isSkillMaxed = (skillName) => {
        const rank = getSkillRank(skillName);
        const skillData = GAME_DATA.skills?.[skillName];
        const isHPSkill = skillData?.stat === 'HP';
        return isHPSkill ? rank >= 1 : rank >= 2;
    };

    // Get base features for a class
    // Base classes: features with isBase: true
    // Advanced classes: first 2 features without prerequisites
    const getClassBaseFeatures = (className) => {
        const classData = GAME_DATA.trainerClasses?.[className];
        const isBaseClass = classData?.type === 'base';
        const classFeatures = Object.entries(GAME_DATA.features || {})
            .filter(([_, f]) => f.category === className);

        if (isBaseClass) {
            return classFeatures
                .filter(([_, f]) => f.isBase)
                .map(([name, _]) => name);
        } else {
            // Advanced classes: first 2 features without prerequisites
            return classFeatures
                .filter(([_, f]) => !f.prerequisites)
                .slice(0, 2)
                .map(([name, _]) => name);
        }
    };

    const handleRemoveClass = (cls) => {
        showConfirm({
            title: 'Remove Class',
            message: `Remove ${cls} class? This will also remove associated skills and features.`,
            danger: true,
            onConfirm: () => doRemoveClass(cls)
        });
    };

    const doRemoveClass = (cls) => {
        // Find base features for this class that should be removed
        const baseFeaturesToRemove = getClassBaseFeatures(cls);

        // Get skills that were granted by this class
        const classSkillsToRemove = (trainer.classSkills || {})[cls] || [];

        // Calculate feat point refund — reverse the exact amount this class applied
        // when it was added (recorded in classFeatCosts), so removing the first
        // class correctly reclaims its +2 grant instead of only ever refunding the
        // -1 cost additional classes pay. Classes added before this tracking existed
        // have no recorded cost; fall back to the old best-effort heuristic for those.
        const recordedCost = (trainer.classFeatCosts || {})[cls];
        let featPointRefund;
        if (recordedCost !== undefined) {
            featPointRefund = -recordedCost;
        } else {
            const isFirstClass = currentClasses.indexOf(cls) === 0 && currentClasses.length > 0;
            featPointRefund = (!isFirstClass && currentClasses.length > 1) ? 1 : 0;
        }

        setTrainer(prev => {
            // Handle skills - convert legacy array to object if needed
            let prevSkills = prev.skills || {};
            if (Array.isArray(prevSkills)) {
                prevSkills = prevSkills.reduce((acc, s) => {
                    acc[s] = (acc[s] || 0) + 1;
                    return acc;
                }, {});
            }

            // Remove class skills by reducing rank
            const updatedSkills = { ...prevSkills };
            classSkillsToRemove.forEach(skillToRemove => {
                if (updatedSkills[skillToRemove]) {
                    updatedSkills[skillToRemove] -= 1;
                    if (updatedSkills[skillToRemove] <= 0) {
                        delete updatedSkills[skillToRemove];
                    }
                }
            });

            const newClassSkills = { ...(prev.classSkills || {}) };
            delete newClassSkills[cls];

            const newClassFeatCosts = { ...(prev.classFeatCosts || {}) };
            delete newClassFeatCosts[cls];

            return {
                ...prev,
                classes: (prev.classes || []).filter(c => c !== cls),
                features: (prev.features || []).filter(f => !baseFeaturesToRemove.includes(f)),
                skills: updatedSkills,
                classSkills: newClassSkills,
                classFeatCosts: newClassFeatCosts,
                featPoints: (prev.featPoints || 0) + featPointRefund
            };
        });
    };

    const handleStartAddClass = () => {
        const select = document.getElementById('classSelectCombined');
        if (!select.value) return;

        const cls = select.value;
        const classData = GAME_DATA.trainerClasses[cls];
        const isFirstClass = currentClasses.length === 0;

        // Advanced classes require their base class first (PH2: Advanced Class prerequisites)
        if (classData?.baseClass && !currentClasses.includes(classData.baseClass)) {
            toast.warning(`${cls} requires the ${classData.baseClass} class first!`);
            return;
        }

        // Determine feat point cost
        let featPointChange = 0;
        if (classData?.type === 'base' && isFirstClass) {
            featPointChange = 2; // First base class grants 2 features
        } else if (currentClasses.length >= 1) {
            featPointChange = -1; // Additional classes cost 1 feat point
        }

        // Check if can afford
        if (featPointChange < 0 && (trainer.featPoints || 0) < Math.abs(featPointChange)) {
            toast.warning('Not enough feat points for another class!');
            return;
        }

        // Check max classes
        if (currentClasses.length >= maxClasses) {
            toast.warning(`Maximum ${maxClasses} class(es) at level ${trainer.level}`);
            return;
        }

        // Start skill selection process
        setPendingClass(cls);
        setSelectedClassSkills([]);
        select.value = '';
    };

    const handleToggleSkillSelection = (skillName) => {
        const maxSkills = getSkillCount(pendingClass);

        if (selectedClassSkills.includes(skillName)) {
            setSelectedClassSkills(prev => prev.filter(s => s !== skillName));
        } else if (selectedClassSkills.length < maxSkills) {
            setSelectedClassSkills(prev => [...prev, skillName]);
        }
    };

    const handleConfirmClass = () => {
        if (!pendingClass) return;

        const classData = GAME_DATA.trainerClasses[pendingClass];
        const isBaseClass = classData?.type === 'base';
        const isFirstClass = currentClasses.length === 0;

        // Determine feat point cost
        let featPointChange = 0;
        if (isBaseClass && isFirstClass) {
            featPointChange = 2;
        } else if (currentClasses.length >= 1) {
            featPointChange = -1;
        }

        // Get base features for this class
        const baseFeatures = getClassBaseFeatures(pendingClass);

        setTrainer(prev => {
            // Handle skills - convert legacy array to object if needed
            let prevSkills = prev.skills || {};
            if (Array.isArray(prevSkills)) {
                prevSkills = prevSkills.reduce((acc, s) => {
                    acc[s] = (acc[s] || 0) + 1;
                    return acc;
                }, {});
            }

            // Add selected skills (increment rank or add with rank 1)
            const updatedSkills = { ...prevSkills };
            selectedClassSkills.forEach(skill => {
                updatedSkills[skill] = (updatedSkills[skill] || 0) + 1;
            });

            return {
                ...prev,
                classes: [...(prev.classes || []), pendingClass],
                features: [...(prev.features || []), ...baseFeatures],
                featPoints: (prev.featPoints || 0) + featPointChange,
                skills: updatedSkills,
                classSkills: {
                    ...(prev.classSkills || {}),
                    [pendingClass]: selectedClassSkills
                },
                // Record the exact feat-point delta this class applied, so removal
                // can reverse it precisely regardless of class order at removal time.
                classFeatCosts: {
                    ...(prev.classFeatCosts || {}),
                    [pendingClass]: featPointChange
                }
            };
        });

        setPendingClass(null);
        setSelectedClassSkills([]);
    };

    const handleCancelClass = () => {
        setPendingClass(null);
        setSelectedClassSkills([]);
    };

    return (
        <div id="trainer-classes-section" className="section-card-purple" style={{ marginBottom: '20px' }}>
            <h3 className="section-title-purple" onClick={() => setCollapsed(c => !c)} style={{ cursor: 'pointer', userSelect: 'none' }}>
                <span>🎓</span> Classes
                <button
                    onClick={(e) => { e.stopPropagation(); showHelp('classes'); }}
                    style={HELP_BTN_STYLE}
                    aria-label="Help: Trainer Classes"
                    title="About trainer classes"
                >?</button>
                <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="text-muted" style={{ fontSize: '12px', fontWeight: 'normal' }}>
                        {currentClasses.length === 0 ? 'First class grants +2 feat points!' : `${currentClasses.length}/${maxClasses} classes`}
                    </span>
                    <button
                        onClick={(e) => { e.stopPropagation(); setCollapsed(c => !c); }}
                        aria-label={collapsed ? 'Expand Classes' : 'Collapse Classes'}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px', color: 'inherit' }}
                    >
                        <span style={{ display: 'inline-block', transform: collapsed ? 'rotate(0deg)' : 'rotate(180deg)', transition: 'transform 0.2s', fontSize: '12px' }}>▼</span>
                    </button>
                </span>
            </h3>
            {!collapsed && <>
            <p className="section-description" style={{ fontSize: '12px' }}>
                Classes unlock features and skills. Lv1-4: 1 class | Lv5-11: 2 | Lv12-23: 3 | Lv24+: 4.
                {currentClasses.length >= 1 && ' Additional classes cost 1 feat point.'}
            </p>

            {/* Current Classes */}
            {currentClasses.length > 0 && (
                <div className="detail-tile-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', marginBottom: '15px' }}>
                    {currentClasses.map((cls, index) => (
                        <div key={index} className="detail-tile-filled" style={{ background: 'var(--gradient-purple)', color: 'white', cursor: 'default' }}>
                            <button
                                onClick={() => handleRemoveClass(cls)}
                                className="detail-tile-remove"
                                aria-label={`Remove ${cls}`}
                                title={`Remove ${cls}`}
                            >
                                ×
                            </button>
                            <span className="font-bold">{cls}</span>
                            {GAME_DATA.trainerClasses[cls] && (
                                <span style={{ background: 'rgba(255,255,255,0.2)', padding: '2px 6px', borderRadius: '10px', fontSize: '11px' }}>
                                    {GAME_DATA.trainerClasses[cls].type === 'base' ? 'Base' : 'Adv'}
                                </span>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Skill Selection Modal */}
            {pendingClass && (
                <div style={{
                    marginBottom: '15px',
                    padding: '15px',
                    background: 'var(--skill-picker-bg, linear-gradient(135deg, #f3e5f5, #ede7f6))',
                    borderRadius: '8px',
                    border: '2px solid var(--color-purple)'
                }}>
                    <div style={{ marginBottom: '10px' }}>
                        <strong style={{ fontSize: '14px', color: 'var(--text-primary)' }}>Adding: {pendingClass}</strong>
                        <span style={{
                            marginLeft: '8px',
                            padding: '2px 8px',
                            background: GAME_DATA.trainerClasses[pendingClass]?.type === 'base' ? 'var(--color-purple)' : 'var(--stat-satk)',
                            color: 'white',
                            borderRadius: '10px',
                            fontSize: '11px'
                        }}>
                            {GAME_DATA.trainerClasses[pendingClass]?.type === 'base' ? 'Base' : 'Advanced'}
                        </span>
                    </div>
                    <div style={{ fontSize: '12px', marginBottom: '10px', color: 'var(--text-primary)' }}>
                        Select {getSkillCount(pendingClass)} skill{getSkillCount(pendingClass) > 1 ? 's' : ''} from the class skill pool:
                        <span style={{ color: 'var(--text-muted)', fontSize: '12px', display: 'block', marginTop: '4px' }}>
                            Trained skills add +2 to rolls. Getting the same skill twice adds another +2. HP skills can only be taken once.
                        </span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
                        {getClassSkillPool(pendingClass).map(skillName => {
                            const isSelected = selectedClassSkills.includes(skillName);
                            const isMaxed = isSkillMaxed(skillName);
                            const currentRank = getSkillRank(skillName);
                            const alreadyHas = currentRank > 0;
                            return (
                                <button
                                    key={skillName}
                                    onClick={() => !isMaxed && handleToggleSkillSelection(skillName)}
                                    disabled={isMaxed}
                                    style={{
                                        padding: '8px 14px',
                                        background: isSelected ? 'var(--poke-orange)' : isMaxed ? 'var(--skill-btn-disabled-bg)' : alreadyHas ? 'var(--skill-btn-has-bg)' : 'var(--skill-btn-bg)',
                                        color: isSelected ? 'white' : isMaxed ? 'var(--skill-btn-disabled-text, #999)' : 'var(--skill-btn-text)',
                                        border: `2px solid ${isSelected ? 'var(--poke-orange-dark)' : isMaxed ? 'var(--skill-btn-disabled-border, #bdbdbd)' : alreadyHas ? 'var(--stat-sdef)' : 'var(--skill-btn-border)'}`,
                                        borderRadius: '20px',
                                        cursor: isMaxed ? 'not-allowed' : 'pointer',
                                        fontSize: '12px',
                                        transition: 'background var(--transition-fast), color var(--transition-fast), border-color var(--transition-fast)'
                                    }}
                                >
                                    {skillName}
                                    {alreadyHas && !isMaxed && <span style={{ marginLeft: '4px' }}>+1</span>}
                                    {isMaxed && <span style={{ marginLeft: '4px' }}>(max)</span>}
                                </button>
                            );
                        })}
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <button
                            onClick={handleConfirmClass}
                            disabled={selectedClassSkills.length < getSkillCount(pendingClass)}
                            style={{
                                flex: 1,
                                padding: '10px',
                                background: selectedClassSkills.length >= getSkillCount(pendingClass) ? 'linear-gradient(135deg, var(--poke-orange), var(--poke-orange-dark))' : 'var(--collapsed-btn-bg)',
                                color: selectedClassSkills.length >= getSkillCount(pendingClass) ? 'white' : 'var(--collapsed-btn-text)',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: selectedClassSkills.length >= getSkillCount(pendingClass) ? 'pointer' : 'not-allowed',
                                fontWeight: 'bold',
                                transition: 'background var(--transition-normal), color var(--transition-normal)'
                            }}
                        >
                            Confirm ({selectedClassSkills.length}/{getSkillCount(pendingClass)} selected)
                        </button>
                        <button
                            onClick={handleCancelClass}
                            style={{
                                padding: '10px 20px',
                                background: 'var(--danger-btn-start)',
                                color: 'white',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer'
                            }}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {/* Add Class */}
            {!pendingClass && currentClasses.length >= maxClasses && (
                <p style={{ margin: '0 0 8px 0', fontSize: '12px', color: 'var(--text-muted)', fontStyle: 'italic', textAlign: 'center', padding: '8px', background: 'var(--bg-light)', borderRadius: '6px' }}>
                    Maximum {maxClasses} class{maxClasses > 1 ? 'es' : ''} reached at level {trainer.level}. Level up to unlock more.
                </p>
            )}
            {!pendingClass && currentClasses.length < maxClasses && (
                <div className="input-row input-row-purple">
                    <select id="classSelectCombined" aria-label="Add a class">
                        <option value="">Add a class...</option>
                        <optgroup label="━━ Base Classes ━━">
                            {Object.entries(GAME_DATA.trainerClasses || {})
                                .filter(([_, data]) => data.type === 'base')
                                .map(([cls, _]) => (
                                    <option key={cls} value={cls} disabled={currentClasses.includes(cls)}>{cls}</option>
                                ))}
                        </optgroup>
                        <optgroup label="━━ Advanced Classes ━━">
                            {Object.entries(GAME_DATA.trainerClasses || {})
                                .filter(([_, data]) => data.type === 'advanced')
                                .map(([cls, data]) => {
                                    const missingBase = data.baseClass && !currentClasses.includes(data.baseClass);
                                    return (
                                        <option
                                            key={cls}
                                            value={cls}
                                            disabled={currentClasses.includes(cls) || missingBase}
                                        >
                                            {cls}{missingBase ? ` (requires ${data.baseClass})` : ''}
                                        </option>
                                    );
                                })}
                        </optgroup>
                    </select>
                    <button className="btn btn-primary" onClick={handleStartAddClass}>
                        Add Class
                    </button>
                </div>
            )}
            </>}
            {collapsed && (
                currentClasses.length > 0 ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {currentClasses.map((cls, i) => (
                            <span key={i} style={{
                                padding: '3px 10px', borderRadius: '10px',
                                background: 'var(--gradient-purple)',
                                color: 'white', fontSize: '11px', fontWeight: 'bold'
                            }}>
                                {cls}
                                {GAME_DATA.trainerClasses[cls] && (
                                    <span style={{ opacity: 0.75, marginLeft: '4px', fontSize: '11px' }}>
                                        ({GAME_DATA.trainerClasses[cls].type === 'base' ? 'Base' : 'Adv'})
                                    </span>
                                )}
                            </span>
                        ))}
                    </div>
                ) : (
                    <div className="empty-state" style={{ padding: '16px' }}>
                        <span className="empty-state-icon" style={{ fontSize: '28px' }}>🎓</span>
                        <p className="empty-state-title" style={{ fontSize: '13px' }}>No classes yet</p>
                        <p className="empty-state-description">First class grants +2 feat points!</p>
                    </div>
                )
            )}
        </div>
    );
};

export default TrainerClasses;
