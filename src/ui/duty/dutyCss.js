// @ts-check
// BUNNYFALL: the Duty Finder's sheet (ui/dutyFinderWindow.js, ui/duty/dutyReady.js): its layout, and the paint of its
// pictures (ui/duty/dutyArt.js) from theme tokens. Each duty has a tone (`--df-tone`) taken from a game colour.
import { mountSheet } from '../kit/kit.js';

export const DUTY_CSS = `
.df { --df-tone: var(--ui-accent); display: flex; flex-direction: column; gap: var(--ui-gap); min-height: 0; }
[data-duty="barrow"] { --df-tone: var(--ui-magicka); }
[data-duty="orcstone"] { --df-tone: var(--ui-fatigue); }
[data-duty="ember"] { --df-tone: var(--ui-health); }
[data-duty="breach"] { --df-tone: color-mix(in srgb, var(--ui-magicka) 55%, var(--ui-health)); }

.df-top { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 14px; padding: 10px 14px;
  border: 1px solid var(--ui-line); background: linear-gradient(90deg, var(--ui-surface-sunk), var(--ui-surface)); }
.dfe { width: 44px; height: 48px; color: var(--ui-accent); filter: drop-shadow(0 2px 2px var(--ui-shadow-soft)); }
.dfe-shield { fill: var(--ui-surface-raised); stroke: var(--ui-accent); stroke-width: 2.5; }
.dfe-line { fill: none; stroke: var(--ui-heading); stroke-width: 2.5; stroke-linecap: square; }
.dfe-dot { fill: var(--ui-accent); }
.df-kicker { margin: 0; font-family: var(--ui-font-title); font-size: var(--ui-fs-xs); color: var(--ui-accent);
  text-transform: uppercase; letter-spacing: 0.18em; }
.df-tag { margin: 2px 0 0; font-size: var(--ui-fs-sm); color: var(--ui-text-dim); }
.df-runs { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
.df-pips { display: flex; gap: 5px; }
.df-pip { width: 11px; height: 11px; transform: rotate(45deg); border: 1px solid var(--ui-accent);
  background: var(--ui-accent); box-shadow: 0 0 6px var(--ui-accent); }
.df-pip[data-used="1"] { background: transparent; box-shadow: none; opacity: 0.45; }
.df-runs-n { font-family: var(--ui-font-data); font-size: var(--ui-fs-sm); color: var(--ui-text); }

.df-search { position: relative; overflow: hidden; display: flex; align-items: center; gap: 12px; padding: 8px 14px;
  border: 1px solid var(--ui-accent); background: var(--ui-surface-sunk); }
.df-search::after { content: ""; position: absolute; inset: 0 auto 0 -30%; width: 30%;
  background: linear-gradient(90deg, transparent, var(--ui-accent-lo), transparent); opacity: 0.5;
  animation: df-sweep 2.4s linear infinite; }
.df-search-txt { flex: 1; margin: 0; font-size: var(--ui-fs-sm); color: var(--ui-text); }
.df-search-time { font-family: var(--ui-font-data); font-size: var(--ui-fs-md); color: var(--ui-accent-hi); }
@keyframes df-sweep { to { left: 100%; } }

.df-main { display: grid; grid-template-columns: 230px 1fr; gap: var(--ui-gap); min-height: 0; }
.df-list { display: flex; flex-direction: column; gap: 6px; }
.df-list-h { margin: 2px 0 4px; }
.df-entry { position: relative; overflow: hidden; display: grid; grid-template-columns: 38px 1fr; align-items: center;
  gap: 0 10px; min-height: 72px; padding: 10px 12px; border: 1px solid var(--ui-line); background: var(--ui-edge-dark);
  color: var(--ui-edge-hi); text-align: left; cursor: pointer; font: inherit; }
.df-entry > .dfa-banner-art { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.85;
  transition: opacity var(--ui-dur) var(--ui-ease), transform var(--ui-dur-slow) var(--ui-ease); }
.df-entry > .df-entry-shade { position: absolute; inset: 0;
  background: linear-gradient(90deg, color-mix(in srgb, var(--ui-edge-dark) 92%, transparent) 30%, transparent); }
.df-entry > :not(.dfa-banner-art):not(.df-entry-shade) { position: relative; }
.df-entry:hover > .dfa-banner-art { opacity: 1; transform: scale(1.05); }
.df-entry[aria-pressed="true"] { border-color: var(--df-tone); box-shadow: inset 4px 0 0 var(--df-tone), 0 0 10px var(--df-tone); }
.df-entry .dfc { grid-row: span 2; width: 36px; height: 36px; filter: drop-shadow(0 0 4px var(--ui-edge-dark)); }
.df-entry-name { font-family: var(--ui-font-title); font-size: var(--ui-fs-md); color: var(--ui-edge-hi); text-shadow: 0 1px 3px var(--ui-edge-dark); }
.df-entry-sub { font-size: var(--ui-fs-xs); color: color-mix(in srgb, var(--df-tone) 35%, var(--ui-edge-hi)); }
.df-entry .dfc-hole { fill: var(--ui-edge-dark); }
.df-rewards { margin-top: 6px; padding: 10px 12px; border: 1px solid var(--ui-line-soft); background: var(--ui-surface-sunk);
  display: flex; flex-direction: column; gap: 6px; }
.df-reward { margin: 0; display: grid; grid-template-columns: 14px 1fr; gap: 8px; align-items: start; font-size: var(--ui-fs-sm); color: var(--ui-text); }
.df-reward::before { content: ""; width: 8px; height: 8px; margin-top: 5px; transform: rotate(45deg); background: var(--ui-accent); }
.dfc-fill { fill: var(--df-tone); }
.dfc-line { fill: none; stroke: var(--df-tone); stroke-width: 2.4; stroke-linecap: round; }
.dfc-hole { fill: var(--ui-surface-sunk); }

.df-detail { display: flex; flex-direction: column; min-width: 0; border: 1px solid var(--ui-line);
  background: var(--ui-surface); box-shadow: 0 4px 14px var(--ui-shadow-soft); }
.df-banner { position: relative; height: 210px; overflow: hidden; border-bottom: 2px solid var(--df-tone); }
.dfa-banner-art { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.df-shade { position: absolute; inset: 40% 0 0;
  background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--ui-edge-dark) 88%, transparent)); }
.df-cap { position: absolute; left: 18px; right: 18px; bottom: 12px; }
.df-cap .df-kicker { color: color-mix(in srgb, var(--df-tone) 30%, var(--ui-edge-hi)); text-shadow: 0 1px 3px var(--ui-edge-dark); }
.df-cap-name { margin: 2px 0 6px; font-family: var(--ui-font-title); font-size: calc(var(--ui-fs-xl) * 1.25); line-height: 1.05;
  color: var(--ui-edge-hi); text-shadow: 0 2px 8px var(--ui-edge-dark); letter-spacing: 0.02em; }
.df-badges { display: flex; flex-wrap: wrap; gap: 6px; }
.df-badge { padding: 2px 8px; font-size: var(--ui-fs-xs); color: var(--ui-edge-hi);
  border: 1px solid color-mix(in srgb, var(--df-tone) 70%, var(--ui-edge-hi));
  background: color-mix(in srgb, var(--df-tone) 30%, var(--ui-edge-dark)); text-transform: uppercase; letter-spacing: 0.08em; }
.df-ribbon { position: absolute; top: 14px; right: -38px; transform: rotate(35deg); padding: 3px 44px;
  font-family: var(--ui-font-title); font-size: var(--ui-fs-xs); text-transform: uppercase; letter-spacing: 0.12em;
  color: var(--ui-on-accent); background: var(--ui-accent); box-shadow: 0 2px 6px var(--ui-shadow); }

.df-info { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 18px; padding: 14px 18px 16px; }
.df-blurb { grid-column: 1 / -1; margin: 0; font-size: var(--ui-fs-md); line-height: var(--ui-lh); color: var(--ui-text);
  font-style: italic; border-left: 3px solid var(--df-tone); padding-left: 10px; }
.df-h { margin: 0 0 8px; font-family: var(--ui-font-title); font-size: var(--ui-fs-xs); color: var(--ui-text-dim);
  text-transform: uppercase; letter-spacing: 0.16em; }
.df-bosses { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.df-boss { display: grid; grid-template-columns: 28px 1fr; align-items: center; gap: 8px; }
.df-num { display: grid; place-items: center; width: 24px; height: 24px; transform: rotate(45deg);
  border: 1px solid var(--df-tone); background: var(--ui-surface-sunk); }
.df-num > span { transform: rotate(-45deg); font-family: var(--ui-font-title); font-size: var(--ui-fs-xs); color: var(--ui-heading); }
.df-boss[data-last="1"] .df-num { background: var(--df-tone); }
.df-boss[data-last="1"] .df-num > span { color: var(--ui-edge-hi); }
.df-boss-name { font-size: var(--ui-fs-md); color: var(--ui-text); }
.df-boss-note { display: block; font-size: var(--ui-fs-xs); color: var(--df-tone); }
.df-seats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
.df-seat { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 2px 4px;
  border: 1px dashed var(--ui-line); background: var(--ui-surface-sunk); }
.df-seat[data-taken="1"] { border-style: solid; border-color: var(--df-tone); }
.dfs-fig { width: 26px; height: 26px; fill: var(--ui-line-soft); }
.dfs-fig[data-taken="1"] { fill: var(--df-tone); filter: drop-shadow(0 0 3px var(--df-tone)); }
.df-seat-l { font-size: var(--ui-fs-xs); color: var(--ui-text-dim); }
.df-notes { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 4px; }

.dfa-s1 { stop-color: color-mix(in srgb, var(--df-tone) 30%, var(--ui-edge-dark)); }
.dfa-s2 { stop-color: color-mix(in srgb, var(--df-tone) 62%, var(--ui-edge-lit)); }
.dfa-g1 { stop-color: color-mix(in srgb, var(--df-tone) 60%, var(--ui-edge-hi)); stop-opacity: 0.75; }
.dfa-g0 { stop-color: var(--df-tone); stop-opacity: 0; }
.dfa-f0 { stop-color: color-mix(in srgb, var(--df-tone) 40%, var(--ui-edge-mid)); }
.dfa-f1 { stop-color: var(--ui-edge-dark); }
.dfa-moon { fill: color-mix(in srgb, var(--df-tone) 12%, var(--ui-edge-hi)); filter: drop-shadow(0 0 10px var(--ui-edge-hi)); }
.dfa-star { fill: var(--ui-edge-hi); opacity: 0.8; animation: df-flicker 2.6s ease-in-out infinite; }
.dfa-far { fill: color-mix(in srgb, var(--df-tone) 45%, var(--ui-edge-mid)); opacity: 0.9; }
.dfa-mid { fill: color-mix(in srgb, var(--df-tone) 28%, var(--ui-edge-lo)); }
.dfa-near { fill: var(--ui-edge-dark); }
.dfa-door { fill: color-mix(in srgb, var(--df-tone) 50%, var(--ui-edge-hi)); animation: df-flicker 3.2s ease-in-out infinite; }
.dfa-ripple, .dfa-moonref { fill: none; stroke: color-mix(in srgb, var(--df-tone) 40%, var(--ui-edge-hi)); stroke-width: 2; opacity: 0.5; }
.dfa-moonref { opacity: 0.8; }
.dfa-mist { fill: color-mix(in srgb, var(--df-tone) 30%, var(--ui-edge-hi)); opacity: 0.16; }
.dfa-banner { fill: var(--df-tone); }
.dfa-pole { fill: none; stroke: var(--ui-edge-dark); stroke-width: 2; }
.dfa-flame { fill: color-mix(in srgb, var(--df-tone) 30%, var(--ui-edge-hi)); animation: df-flicker 1.4s ease-in-out infinite; }
.dfa-ground { fill: color-mix(in srgb, var(--df-tone) 10%, var(--ui-edge-dark)); }
.dfa-crack { fill: none; stroke: var(--df-tone); stroke-width: 2.5; opacity: 0.85; }
.dfa-wall { fill: color-mix(in srgb, var(--df-tone) 16%, var(--ui-edge-mid)); }
.dfa-course { fill: none; stroke: var(--ui-edge-dark); stroke-width: 1.5; opacity: 0.45; }
.dfa-gap { fill: var(--ui-edge-dark); }
.dfa-pale { fill: color-mix(in srgb, var(--df-tone) 20%, var(--ui-edge-hi)); filter: drop-shadow(0 0 6px var(--ui-edge-hi)); animation: df-flicker 3.6s ease-in-out infinite; }
.dfa-ember { fill: color-mix(in srgb, var(--df-tone) 40%, var(--ui-edge-hi)); animation: df-rise 4s linear infinite; }
@keyframes df-flicker { 0%, 100% { opacity: 1; } 50% { opacity: 0.72; } }
@keyframes df-rise { from { transform: translateY(0); opacity: 1; } to { transform: translateY(-150px); opacity: 0; } }

.dfr .df-banner { height: 170px; }
.dfr-body { display: flex; flex-direction: column; gap: 12px; padding: 14px 18px 4px; }
.dfr-time { display: flex; justify-content: space-between; font-size: var(--ui-fs-sm); color: var(--ui-text-dim); }
.dfr-time b { font-family: var(--ui-font-data); font-weight: 400; color: var(--ui-text); }

@media (max-width: 720px) { .df-main { grid-template-columns: 1fr; } .df-info { grid-template-columns: 1fr; } }
[data-ui-motion="reduced"] .df-search::after, [data-ui-motion="reduced"] .dfa-door, [data-ui-motion="reduced"] .dfa-flame,
[data-ui-motion="reduced"] .dfa-ember, [data-ui-motion="reduced"] .dfa-pale { animation: none; }
`;

/** Puts the sheet in the page once. @param {Document} [doc] */
export const mountDutyCss = (doc = globalThis.document) => mountSheet('bf-duty-finder', DUTY_CSS, doc);
