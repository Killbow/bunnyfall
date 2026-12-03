// The design tokens: the one vocabulary every interface sheet reads. A theme gives each a value (themes.js); a
// component names what it needs (--ui-text, --ui-surface) and never a colour. A leaf: no imports.
//
// Groups: surface (grounds), text, accent, line (borders and bevels), control (buttons, inputs), state, status,
// game (colours that carry a gameplay meaning and keep it in every theme), type, shape, motion, tone.

const T = (group, note) => Object.freeze({ group, note });

export const TOKENS = Object.freeze({
  // Grounds, from the back of the screen forward.
  '--ui-page': T('surface', 'The page behind everything: the menu backdrop, a full-screen sheet.'),
  '--ui-surface': T('surface', 'A window\'s ground.'),
  '--ui-surface-raised': T('surface', 'A panel or card standing on a window.'),
  '--ui-surface-sunk': T('surface', 'A well: a list, a preview, an item slot.'),
  '--ui-surface-hover': T('surface', 'A row or tile under the pointer or the pad.'),
  '--ui-surface-selected': T('surface', 'The chosen row or tile.'),
  '--ui-rail': T('surface', 'A side rail or sidebar.'),
  '--ui-track': T('surface', 'The channel a bar or slider fills.'),
  '--ui-chip': T('surface', 'A small label or badge, also the HUD\'s tiles over the world.'),
  '--ui-overlay': T('surface', 'The dim laid over the game behind a modal window.'),
  '--ui-texture': T('surface', 'An image laid over a window\'s ground, or none.'),

  '--ui-text': T('text', 'Reading text.'),
  '--ui-text-dim': T('text', 'Secondary text: a note under a title, a unit after a number.'),
  '--ui-text-mute': T('text', 'The faintest text: a placeholder, a disabled word.'),
  '--ui-title': T('text', 'A window\'s title.'),
  '--ui-heading': T('text', 'A section heading inside a window.'),
  '--ui-mark': T('text', 'The chosen word: the option in force, the row you are on.'),
  '--ui-text-edge': T('text', 'The dark edge under light lettering; clear where the page is light.'),
  '--ui-text-shadow': T('text', 'The shadow under titles and headings, or none.'),

  '--ui-accent': T('accent', 'The theme\'s mark: a chosen tab, a focus ring, a rule.'),
  '--ui-accent-hi': T('accent', 'The accent, lit.'),
  '--ui-accent-lo': T('accent', 'The accent, in shade.'),
  '--ui-accent-dark': T('accent', 'The accent at its darkest: the pit of a fitting, a pressed edge.'),
  '--ui-on-accent': T('accent', 'Text set on the accent.'),

  '--ui-line': T('line', 'An ordinary border or rule.'),
  '--ui-line-soft': T('line', 'A faint divider between rows.'),
  '--ui-line-strong': T('line', 'A border meant to be seen.'),
  '--ui-outline': T('line', 'The dark keyline round a raised piece.'),
  '--ui-edge-hi': T('line', 'A bevel\'s brightest edge.'),
  '--ui-edge-lit': T('line', 'A bevel\'s lit edge (top and left of a raised piece).'),
  '--ui-edge-mid': T('line', 'A bevel\'s middle tone.'),
  '--ui-edge-lo': T('line', 'A bevel\'s low tone.'),
  '--ui-edge-dim': T('line', 'A bevel\'s shaded edge (right of a raised piece).'),
  '--ui-edge-dark': T('line', 'A bevel\'s darkest edge (bottom of a raised piece).'),
  '--ui-frame': T('line', 'A window\'s border image, or none.'),
  '--ui-frame-width': T('line', 'How thick a window\'s frame stands.'),

  '--ui-btn': T('control', 'A button at rest.'),
  '--ui-btn-hi': T('control', 'A button under the pointer or the pad.'),
  '--ui-btn-text': T('control', 'A button\'s words.'),
  '--ui-btn-primary': T('control', 'The one button a window most wants pressed.'),
  '--ui-btn-primary-hi': T('control', 'The primary button under the pointer.'),
  '--ui-btn-primary-text': T('control', 'The primary button\'s words.'),
  '--ui-btn-danger': T('control', 'A button whose press costs something or cannot be undone.'),
  '--ui-btn-danger-hi': T('control', 'The danger button under the pointer.'),
  '--ui-btn-danger-text': T('control', 'The danger button\'s words.'),
  '--ui-btn-disabled': T('control', 'A button that cannot be pressed.'),
  '--ui-input': T('control', 'A text field\'s ground.'),
  '--ui-input-line': T('control', 'A text field\'s border.'),
  '--ui-input-text': T('control', 'What is typed in a field.'),
  '--ui-scroll-track': T('control', 'A scrollbar\'s track.'),
  '--ui-scroll-thumb': T('control', 'A scrollbar\'s thumb.'),
  '--ui-tip': T('control', 'A tooltip\'s ground.'),
  '--ui-tip-line': T('control', 'A tooltip\'s border.'),
  '--ui-tip-text': T('control', 'A tooltip\'s words.'),

  '--ui-focus': T('state', 'The ring round the control the keyboard or pad is on.'),
  '--ui-shadow': T('state', 'The drop under a window.'),
  '--ui-shadow-soft': T('state', 'The drop under a panel or button.'),

  '--ui-ok': T('status', 'It worked; you have enough.'),
  '--ui-warn': T('status', 'Take care; you are short.'),
  '--ui-danger': T('status', 'It failed; it will hurt.'),
  '--ui-info': T('status', 'Worth knowing.'),

  '--ui-health': T('game', 'Health.'),
  '--ui-magicka': T('game', 'Magicka.'),
  '--ui-fatigue': T('game', 'Fatigue.'),
  '--ui-hostile': T('game', 'A foe.'),
  '--ui-friendly': T('game', 'An ally.'),
  '--ui-rarity-common': T('game', 'A common item.'),
  '--ui-rarity-magic': T('game', 'A magic item.'),
  '--ui-rarity-rare': T('game', 'A rare item.'),
  '--ui-rarity-legendary': T('game', 'A Legendary item.'),
  '--ui-rarity-aetheric': T('game', 'An Aetheric item.'),
  '--ui-rarity-artifact': T('game', 'An artifact.'),
  '--ui-rarity-gilded': T('game', 'A Gilded item.'),

  '--ui-font': T('type', 'Reading text\'s face.'),
  '--ui-font-title': T('type', 'Titles and headings.'),
  '--ui-font-data': T('type', 'Numbers and tables: every digit the same width.'),
  '--ui-fs-xs': T('type', 'Smallest text: a unit, a key hint.'),
  '--ui-fs-sm': T('type', 'Small text: a note.'),
  '--ui-fs-md': T('type', 'Reading text.'),
  '--ui-fs-lg': T('type', 'A section heading.'),
  '--ui-fs-xl': T('type', 'A window title.'),
  '--ui-lh': T('type', 'Reading text\'s line height.'),
  '--ui-title-case': T('type', 'How titles are cased: uppercase or none.'),
  '--ui-title-track': T('type', 'The letter spacing of titles.'),

  '--ui-radius': T('shape', 'Corner rounding. Zero in every theme that ships: this is a pixel game.'),
  '--ui-pad': T('shape', 'A window\'s inner padding.'),
  '--ui-gap': T('shape', 'The gap between pieces.'),
  '--ui-row': T('shape', 'A list row\'s height.'),
  '--ui-control': T('shape', 'A button\'s or field\'s height.'),

  '--ui-dur-fast': T('motion', 'A press, a hover.'),
  '--ui-dur': T('motion', 'A window opening, a panel unfolding.'),
  '--ui-dur-slow': T('motion', 'A reward shown, a number counting up.'),
  '--ui-ease': T('motion', 'The curve for things arriving.'),
  '--ui-ease-out': T('motion', 'The curve for things leaving.'),

  // A coloured word written for the dark themes stays itself there and is mixed toward the page's ink on parchment:
  // color-mix(in srgb, <colour> var(--ui-tone-keep), var(--ui-tone-base)).
  '--ui-tone-keep': T('tone', 'How much of a coloured word\'s own colour is kept.'),
  '--ui-tone-base': T('tone', 'What a coloured word is mixed toward.'),
  '--ui-wash-keep': T('tone', 'How much of a coloured ground\'s own colour is kept.'),
});

export const TOKEN_NAMES = Object.freeze(Object.keys(TOKENS));

// The older sheets' names, kept as aliases so a sheet not yet moved to the tokens still follows the theme.
// tools/uiCheck.mjs counts their uses and fails when the count grows.
export const LEGACY_ALIASES = Object.freeze({
  '--ink': 'var(--ui-page)',
  '--slate': 'var(--ui-rail)',
  '--iron': 'var(--ui-line)',
  '--bone': 'var(--ui-text)',
  '--dim': 'var(--ui-text-dim)',
  '--brass': 'var(--ui-accent)',
  '--blood': 'var(--ui-danger)',
});

// A coloured word that reads on any theme's ground.
export const toned = (colour) => `color-mix(in srgb, ${colour} var(--ui-tone-keep), var(--ui-tone-base))`;
// A coloured ground that fades to a wash where the page is light.
export const washed = (colour) => `color-mix(in srgb, ${colour} var(--ui-wash-keep), transparent)`;
