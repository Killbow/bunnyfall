export const TAVERN_SERVICE_STYLE = `
.ts-window [hidden] { display: none !important; }
.ts-pane .ui-title { white-space: normal; overflow-wrap: anywhere; }
.ts-pane p { margin: 0; }
.ts-pane .ui-btn { min-height: max(44px, var(--ui-control)); white-space: normal; line-height: 1.15; touch-action: manipulation; }
.ts-pane .ui-btn-label { overflow-wrap: anywhere; }
.ts-pane .ui-close { min-width: 44px; min-height: 44px; }
.ts-pane .ui-body { overscroll-behavior: contain; }
.ts-actions, .ts-book-foot, .ts-chore-pads { display: flex; flex-wrap: wrap; width: 100%; gap: var(--ui-gap); }

.ts-order { align-items: flex-start; gap: 2px; padding-block: 10px; }
.ts-order-name { font-family: var(--ui-font-title); font-size: var(--ui-fs-xl); color: var(--ui-heading); line-height: 1.15; }
.ts-points { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--ui-gap); }
.ts-pane .ts-point { position: relative; flex-direction: column; min-width: 0; padding: 10px 6px; }
.ts-point > svg { width: 38px; height: clamp(42px, 9dvh, 68px); flex: none; }
.ts-point .ui-key { position: absolute; inset-block-start: 6px; inset-inline-end: 6px; }
.ts-point[aria-disabled="true"] { cursor: default; }
.ts-amount { font: var(--ui-fs-sm) var(--ui-font); color: inherit; text-transform: none; letter-spacing: normal; }
.ts-tray { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px var(--ui-gap); padding-block: 8px; }
.ts-cup-count { font-weight: 600; }
.ts-dose-slots { display: flex; gap: 6px; }
.ts-dose { display: inline-block; flex: none; width: 20px; aspect-ratio: 1; border: 1px solid var(--ui-line-strong);
  border-radius: 50%; background-color: var(--ts-liquid, var(--ui-surface-sunk)); }
.ts-tray .ts-status { grid-column: 1 / -1; }
.ts-actions > .ui-btn { flex: 1 1 145px; }
.ts-point.ts-pouring svg { animation: ts-tip var(--ui-dur-slow) var(--ui-ease); }
.ts-dose.ts-fresh { animation: ts-drop var(--ui-dur-slow) var(--ui-ease-out); }
@keyframes ts-tip { 45% { transform: translate(-5px, -3px) rotate(-35deg); } }
@keyframes ts-drop { from { transform: translateY(-10px) scale(.7); opacity: 0; } }

.ts-recipes { display: grid; }
.ts-recipe { display: grid; justify-items: start; gap: 5px; padding-block: 10px; border-bottom: 1px solid var(--ui-line-soft); }
.ts-recipe:first-child { border-top: 1px solid var(--ui-line-soft); }
.ts-recipe > .ui-heading { border: 0; padding: 0; }
.ts-recipe-doses { display: flex; flex-wrap: wrap; gap: 4px 8px; }
.ts-measure { display: inline-flex; align-items: center; gap: 4px; padding: 2px 6px; border: 1px solid var(--ui-line-soft);
  background: var(--ui-surface-sunk); font-size: var(--ui-fs-sm); }
.ts-measure .ts-dose { width: 9px; }
.ts-note { font-style: italic; }
.ts-book-foot { align-items: stretch; }
.ts-book-nav { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 6px; flex: 1 1 100%; }
.ts-book-nav .ui-btn { padding-inline: 8px; }
.ts-book-nav .ui-note { text-align: center; }
.ts-book-foot > .ui-btn { flex: 1; }

.ts-window.ts-low { place-items: end center; padding-bottom: 24px; }
.ts-window.ts-low[aria-modal="true"] { background: linear-gradient(transparent 35%, var(--ui-overlay)); }
.ts-window .ts-chore { width: min(520px, 100%); }
.ts-chore .ui-body { gap: 5px; }
.ts-chore .ui-body:focus { outline: none; }
.ts-chore-rule { font-size: var(--ui-fs-md); }
.ts-chore-stage { position: relative; flex: none; height: 110px; }
.ts-chore .ts-status { min-height: 1lh; }
.ts-chore-pads > .ui-btn, .ts-wipe-pads { flex: 1; }
.ts-wipe-pads { display: grid; grid-template-columns: repeat(4, minmax(44px, 1fr)); gap: 6px; }
.ts-wipe-pads .ui-btn { padding-inline: 0; font-size: var(--ui-fs-lg); }
.ts-chore .ts-next { outline: 2px solid var(--ui-accent); outline-offset: -4px; }
.ts-chore .ts-next:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.ts-broom { position: absolute; left: 50%; top: 0; width: 90px; height: 100px; margin-left: -45px; transform-origin: 50% 5%; }
.ts-broom.ts-left { animation: ts-swing-l var(--ui-dur) var(--ui-ease-out); }
.ts-broom.ts-right { animation: ts-swing-r var(--ui-dur) var(--ui-ease-out); }
@keyframes ts-swing-l { 50% { transform: rotate(26deg); } }
@keyframes ts-swing-r { 50% { transform: rotate(-26deg); } }
.ts-pile { position: absolute; left: 50%; bottom: 1px; width: 140px; height: 40px; margin-left: -70px;
  transition: transform var(--ui-dur) var(--ui-ease-out); transform-origin: 50% 80%; }
.ts-puff { position: absolute; bottom: 10px; width: 26px; height: 16px; background: radial-gradient(var(--ui-accent-hi), transparent 70%);
  pointer-events: none; animation: ts-puff var(--ui-dur-slow) var(--ui-ease-out) forwards; }
.ts-puff-left { left: 34%; }
.ts-puff-right { right: 34%; }
.ts-puff-shine { left: 46%; bottom: 22px; }
@keyframes ts-puff { from { transform: scale(.4); opacity: 1; } to { transform: translateY(-34px) scale(1.8); opacity: 0; } }
.ts-cups { position: absolute; inset: 5px 0 auto; display: flex; justify-content: center; gap: 8px; }
.ts-pane .ts-cup { min-width: 52px; padding: 2px 5px;
  transition: transform var(--ui-dur) var(--ui-ease), visibility var(--ui-dur); }
.ts-cup svg { width: 25px; height: 33px; }
.ts-cup .ui-btn-label { display: none; }
.ts-cup.ts-taken { transform: translateY(-10px); visibility: hidden; pointer-events: none; }
.ts-board { position: absolute; left: 50%; bottom: 0; width: 156px; height: 55px; margin-left: -78px; pointer-events: none; }
.ts-stain { transition: opacity var(--ui-dur); }
.ts-rag { position: absolute; left: 50%; bottom: 14px; width: 42px; height: 32px; margin-left: -21px; opacity: 0;
  transform: translate(-22px, 0); transition: transform var(--ui-dur-fast), opacity var(--ui-dur); }
.ts-wiping .ts-rag { opacity: 1; }
.ts-rag[data-q="1"] { transform: translate(0, -9px); }
.ts-rag[data-q="2"] { transform: translate(22px, 0); }
.ts-rag[data-q="3"] { transform: translate(0, 8px); }
.ts-rag.ts-slip { animation: ts-slip var(--ui-dur); }
@keyframes ts-slip { 30% { margin-left: -26px; } 70% { margin-left: -16px; } }
.ts-chore-stage.ts-clean::after { content: '✦'; position: absolute; left: 48%; top: 27%; font-size: 32px;
  color: var(--ui-accent); animation: ts-puff var(--ui-dur-slow) var(--ui-ease-out) forwards; }

@media (max-height: 500px) {
  .ts-window.ts-low { padding-bottom: 12px; }
  .ts-window .ts-pane { max-height: 100%; }
  .ts-pane .ui-body, .ts-pane .ui-foot { padding-block: 6px; }
  .ts-counter .ui-body { gap: 6px; }
  .ts-order { padding-block: 5px; }
  .ts-pane .ts-point { padding-block: 4px; }
  .ts-tray { padding-block: 4px; }
  .ts-book-foot { flex-wrap: nowrap; }
  .ts-book-nav { flex: 1 1 auto; }
}
@media (max-width: 480px) {
  .ts-book-foot { flex-wrap: wrap; }
  .ts-book-nav { flex-basis: 100%; }
}
@media (prefers-reduced-motion: reduce) {
  .ts-point.ts-pouring svg, .ts-dose.ts-fresh, .ts-broom, .ts-rag.ts-slip, .ts-chore-stage.ts-clean::after { animation: none; }
  .ts-cup, .ts-pile, .ts-stain, .ts-rag, .ts-chore .ui-meter-fill { transition: none; }
}
`;
