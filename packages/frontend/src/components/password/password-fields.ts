// The attributes and styles the Solid password forms share (password/*.solid.tsx, migration-plan.md, A5).
// A name or a code is typed as it is: no capitals, no corrections, no spell check.
export const field = { autocapitalize: 'none', autocorrect: 'off', spellcheck: false } as const
export const codeStyle = { 'letter-spacing': '.14em', 'font-weight': '600', 'text-align': 'center' } as const
export const errStyle = { color: 'var(--red)', 'margin-top': '10px' } as const
