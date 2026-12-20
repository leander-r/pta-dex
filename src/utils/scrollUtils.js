// ============================================================
// Scroll Utilities
// ============================================================
// Shared "jump to a section" helper used by onboarding steps, the
// character-creation checklist, and quick-stat boxes that link elsewhere
// on the same tab. Without the flash, landing after a smooth-scroll gave
// no visual confirmation of which section was actually the target.

export const scrollToSectionWithFlash = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    el.classList.add('roll-flash');
    setTimeout(() => el.classList.remove('roll-flash'), 700);
};
