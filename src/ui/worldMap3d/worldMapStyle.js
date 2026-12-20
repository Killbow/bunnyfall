// @ts-check
// The World Map's sheet, every class under .wm- so nothing leaks either way. Its short colour names (--ink, --slate,
// --iron, --bone, --brass, --dim) are re-pointed at the interface tokens on .wm, so the map wears the active theme
// (docs/UI.md) like every other window.
export const WORLD_MAP_CSS = `
.wm-host { position: fixed; inset: 0; z-index: 13; }
.wm { --ink: var(--ui-rail); --slate: var(--ui-surface-raised); --iron: var(--ui-line-soft); --bone: var(--ui-text); --brass: var(--ui-accent);
  --dim: var(--ui-text-dim); --display: var(--ui-font-title); --data: var(--ui-font-data);
  position: absolute; inset: 0; display: grid; grid-template-columns: 300px minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr);
  gap: 1px; background: var(--ui-line-soft); color: var(--ui-text); font: 15px/1.4 var(--ui-font-data); }
body:has(> .wm-host) #bf-tutorial-ask { display: none; }
.wm button { font: inherit; color: inherit; }
.wm [hidden] { display: none !important; }
.wm :focus-visible { outline: 2px solid var(--brass, var(--ui-accent)); outline-offset: 2px; }
.wm-top { grid-column: 1 / -1; grid-row: 1; background: var(--ink); display: flex; align-items: center; gap: 14px; flex-wrap: wrap; padding: 10px 16px;
  border-bottom: 1px solid var(--ui-line); position: relative; z-index: var(--ui-z-menu); }
.wm-topacts { margin-left: auto; display: flex; gap: 8px; flex-wrap: wrap; }
/* the filter chips: they filter the list and the pins together */
.wm-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.wm-fc { display: inline-flex; align-items: center; gap: 7px; background: none; border: 1px solid var(--ui-line-soft); border-radius: var(--ui-radius);
  padding: 5px 11px; cursor: pointer; font-size: var(--ui-fs-sm, 14px); color: var(--ui-text-dim); }
.wm-fc:hover { color: var(--ui-text); border-color: var(--ui-line); }
.wm-fc b { font-weight: 600; color: var(--ui-text); font-variant-numeric: tabular-nums; }
.wm-fc i { width: 9px; height: 9px; border-radius: 50%; display: inline-block; }
.wm-fc[aria-pressed="true"] { border-color: var(--ui-accent); background: var(--ui-surface-selected); color: var(--ui-text); }
.wm-eyebrow { display: block; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--brass, var(--ui-accent)); margin-bottom: 3px; }
.wm-search { position: relative; flex: 0 1 340px; min-width: 220px; }
.wm-search input { box-sizing: border-box; width: 100%; background: var(--ui-input); border: 1px solid var(--ui-line); color: var(--ui-text); font: 16px var(--ui-font-data);
  padding: 9px 12px 9px 36px; border-radius: var(--ui-radius); }
.wm-search input::placeholder { color: var(--ui-text-mute); }
.wm-search input:focus { border-color: var(--ui-accent); outline: none; }
.wm-search > svg { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); width: 15px; height: 15px; stroke: var(--ui-text-dim); fill: none; stroke-width: 1.6; }
.wm-sugg { position: absolute; top: calc(100% + 4px); left: 0; right: 0; margin: 0; padding: 4px; list-style: none; background: var(--ui-rail);
  border: 1px solid var(--ui-line); border-radius: var(--ui-radius); box-shadow: var(--ui-shadow); max-height: 60vh; overflow: auto; }
.wm-sugg .wm-sh { padding: 6px 8px 2px; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--ui-text-mute); }
.wm-sugg button { width: 100%; display: grid; grid-template-columns: 20px 1fr auto; gap: 10px; align-items: center; background: none; border: 0; padding: 7px 8px;
  text-align: left; cursor: pointer; border-radius: var(--ui-radius); }
.wm-sugg button[aria-selected="true"], .wm-sugg button:hover { background: var(--ui-surface-selected); }
.wm-sugg svg { width: 16px; height: 16px; fill: none; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.wm-sugg .wm-sn { font-size: 15px; line-height: 1.2; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wm-sugg .wm-sn mark { background: none; color: var(--ui-accent); font-weight: 700; }
.wm-sugg .wm-sm { font-size: 12.5px; color: var(--ui-text-dim); white-space: nowrap; }
.wm-sugg .wm-snone { padding: 8px; color: var(--ui-text-dim); font-size: var(--ui-fs-sm, 14px); }
.wm-act { background: var(--slate, var(--ui-rail)); border: 1px solid var(--iron, var(--ui-line)); padding: 7px 12px; border-radius: 3px; cursor: pointer; display: inline-flex; gap: 6px; align-items: center; }
.wm-act svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.wm-act.wm-primary { background: var(--brass, var(--ui-accent)); color: var(--ink, #0e1013); border-color: var(--brass, var(--ui-accent)); font-weight: 600; }
.wm-layers { position: absolute; left: 12px; top: 12px; width: 290px; max-height: calc(100% - 80px); overflow: auto; background: var(--ui-surface); border: 1px solid var(--ui-line);
  box-shadow: var(--ui-shadow); padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 10px; z-index: var(--ui-z-menu); }
.wm-layb[aria-expanded="true"] { border-color: var(--ui-accent); background: var(--ui-surface-selected); }
.wm-h { font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--dim, var(--ui-text-dim)); margin: 0 0 6px; font-weight: 500; }
.wm-presets { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.wm-preset { background: var(--slate, var(--ui-rail)); border: 1px solid var(--iron, var(--ui-line)); padding: 7px 8px; border-radius: 3px; text-align: left; cursor: pointer; font-size: var(--ui-fs-sm, 14px); line-height: 1.15; }
.wm-preset small { display: block; color: var(--dim, var(--ui-text-dim)); font-size: var(--ui-fs-xs, 12px); margin-top: 2px; }
.wm-preset[aria-pressed="true"] { border-color: var(--ui-accent); background: var(--ui-surface-selected); }
.wm-group { display: flex; flex-direction: column; gap: 1px; padding-bottom: 4px; }
.wm-groups { display: flex; flex-direction: column; gap: 2px; }
.wm-gh { width: 100%; display: flex; align-items: center; gap: 8px; background: none; border: 0; border-top: 1px solid var(--ui-line-soft); padding: 9px 4px 7px;
  cursor: pointer; text-align: left; font: 500 11px/1.3 var(--ui-font-data); letter-spacing: .12em; text-transform: uppercase; color: var(--ui-text-dim); white-space: nowrap; }
.wm-gh:hover { color: var(--ui-text); }
.wm-gh svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; transition: transform var(--ui-dur-fast); }
.wm-gh[aria-expanded="true"] svg { transform: rotate(90deg); }
.wm-gh .wm-gn { margin-left: auto; letter-spacing: 0; text-transform: none; font-size: var(--ui-fs-xs, 12px); color: var(--ui-text-mute); font-variant-numeric: tabular-nums; }
.wm-lt { display: grid; grid-template-columns: 22px 1fr auto 26px; align-items: center; gap: 8px; background: none; border: 0; padding: 5px 4px; cursor: pointer; text-align: left; border-radius: 3px; }
.wm-lt:hover { background: var(--slate, var(--ui-rail)); }
.wm-lt svg { width: 18px; height: 18px; fill: none; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.wm-lt .wm-n { color: var(--dim, var(--ui-text-dim)); font-size: 13px; font-variant-numeric: lining-nums tabular-nums; }
.wm-sw { width: 26px; height: 14px; border-radius: 7px; background: var(--iron, var(--ui-line)); position: relative; }
.wm-sw::after { content: ""; position: absolute; top: 2px; left: 2px; width: 10px; height: 10px; border-radius: 50%; background: var(--dim, #9a9486); transition: transform .15s; }
.wm-lt[aria-pressed="true"] .wm-sw { background: var(--ui-accent-lo); }
.wm-lt[aria-pressed="true"] .wm-sw::after { transform: translateX(12px); background: var(--brass, var(--ui-accent)); }
.wm-lt[aria-pressed="false"] .wm-ln, .wm-lt[aria-pressed="false"] svg { opacity: .45; }
.wm-stage { position: relative; overflow: hidden; background: linear-gradient(#5a87bd, #9dbad6 45%, #c7d6e3 75%); touch-action: none; min-height: 0; }
.wm-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: grab; }
.wm-canvas.wm-drag { cursor: grabbing; }
.wm-fx { position: absolute; inset: 0; width: 100%; height: 100%; display: block; pointer-events: none; }
.wm-ov { position: absolute; inset: 0; pointer-events: none; }
.wm-ov > * { position: absolute; left: 0; top: 0; }
.wm-ov > .wm-route { width: 100%; height: 100%; overflow: visible; }
.wm-lbl { pointer-events: auto; background: none; border: 0; padding: 0 2px; cursor: pointer; white-space: nowrap; line-height: 1;
  font-family: var(--display, 'Cormorant', Georgia, serif); font-weight: 700; color: #fff6df;
  text-shadow: -1.5px -1.5px 0 #23170c, 1.5px -1.5px 0 #23170c, -1.5px 1.5px 0 #23170c, 1.5px 1.5px 0 #23170c, 0 1.5px 0 #23170c, 0 -1.5px 0 #23170c, 1.5px 0 0 #23170c, -1.5px 0 0 #23170c, 0 2px 4px rgba(0,0,0,.5); }
.wm-lbl.wm-city { font-size: 18px; color: #ffe9a8; } .wm-lbl.wm-town { font-size: 15px; } .wm-lbl.wm-village { font-size: var(--ui-fs-sm, 14px); font-style: italic; font-weight: 600; }
.wm-lbl.wm-dungeon, .wm-lbl.wm-site { font-size: 13.5px; color: #d9d6e8; font-weight: 600; }
.wm-site svg { width: 12px; height: 12px; margin-right: 4px; vertical-align: -2px; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.wm-lbl:hover, .wm-lbl.wm-sel { color: #ffb38a; }
.wm-rgn { font: 500 21px var(--display, serif); letter-spacing: .18em; text-transform: uppercase; color: rgba(255,246,223,.92); white-space: nowrap;
  text-shadow: -1.5px -1.5px 0 rgba(35,23,12,.85), 1.5px -1.5px 0 rgba(35,23,12,.85), -1.5px 1.5px 0 rgba(35,23,12,.85), 1.5px 1.5px 0 rgba(35,23,12,.85); }
/* Under .wm, so the inherited colour and font of '.wm button' do not wash the chip's dark words out on its yellow. */
.wm .wm-chip { pointer-events: auto; cursor: pointer; font: 700 12px/1 var(--data, sans-serif); color: #3b2a0c; background: #ffd970; border: 2px solid #23170c; padding: 2px 6px; border-radius: 10px; white-space: nowrap; }
.wm-mk { pointer-events: auto; cursor: pointer; width: 28px; height: 28px; margin: -14px 0 0 -14px; border-radius: 50%; display: grid; place-items: center; border: 2.5px solid #23170c; box-shadow: 0 3px 0 rgba(0,0,0,.35); padding: 0; }
.wm-mk svg { width: 16px; height: 16px; fill: none; stroke: #fff; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.wm-mk.wm-you { width: 34px; height: 34px; margin: -17px 0 0 -17px; background: #c0392b; }
.wm-mk.wm-you svg { fill: #fff3c4; stroke: none; width: 19px; height: 19px; }
.wm-mk.wm-hot::before { content: ""; position: absolute; inset: -8px; border-radius: 50%; border: 3px solid currentColor; animation: wm-pulse 1.6s ease-out infinite; }
/* A quest pin carries its quest's name; crowded pins join one numbered pin (worldMapEvents.js clusterUnits). */
.wm-mkl { position: absolute; left: 34px; top: 50%; transform: translateY(-50%); white-space: nowrap; pointer-events: none;
  font: 700 15px var(--display, serif); color: var(--ui-text); text-shadow: var(--ui-text-shadow); }
.wm-mk.wm-clu { background: var(--ui-rail); border-color: var(--ui-accent); color: var(--ui-text); font: 700 14px var(--ui-font-data); width: 32px; height: 32px; margin: -16px 0 0 -16px; }
.wm-mk.wm-hl, .wm-mk.wm-clu:hover { scale: 1.25; }
.wm-dimmed { opacity: .2; pointer-events: none !important; }
@keyframes wm-pulse { from { transform: scale(.6); opacity: 1; } to { transform: scale(1.5); opacity: 0; } }
/* The ring sits where layout() translates it; only its dashed border turns (a rotate on the ring itself swung it round the map's corner). */
.wm-selring { width: 40px; height: 40px; margin: -20px 0 0 -20px; filter: drop-shadow(0 0 2px #23170c); }
.wm-selring::before { content: ""; position: absolute; inset: 0; border-radius: 50%; border: 3px dashed #ffe08a; box-shadow: 0 0 0 2px rgba(35,23,12,.75), inset 0 0 0 2px rgba(35,23,12,.75); animation: wm-spin 8s linear infinite; }
@keyframes wm-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .wm-mk.wm-hot::before, .wm-selring::before { animation: none; } }
/* A dot on the place itself, in the gap PLACE_LABEL's dx leaves left of the name (worldMapWindow.js). */
.wm-lbl.wm-city::before, .wm-lbl.wm-town::before, .wm-lbl.wm-village::before, .wm-lbl.wm-dungeon::before { content: ""; position: absolute; top: 50%; border: 2px solid #23170c; box-shadow: 0 1px 2px rgba(0,0,0,.5); }
.wm-lbl.wm-city::before { width: 10px; height: 10px; left: -20px; margin-top: -7px; border-radius: 50%; background: #ffe9a8; }
.wm-lbl.wm-town::before { width: 8px; height: 8px; left: -15px; margin-top: -6px; border-radius: 50%; background: #fff6df; }
.wm-lbl.wm-village::before { width: 5px; height: 5px; left: -11.5px; margin-top: -4px; border-radius: 50%; background: #e3c48a; border-width: 1.5px; }
.wm-lbl.wm-dungeon::before { width: 6px; height: 6px; left: -13px; margin-top: -4.5px; background: #b7b3c9; transform: rotate(45deg); border-width: 1.5px; }
.wm-ctrl { position: absolute; left: 12px; bottom: 12px; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; max-width: calc(100% - 100px); }
.wm-seg { display: flex; background: var(--ui-rail); border: 1px solid var(--ui-line); border-radius: var(--ui-radius); overflow: hidden; margin-left: 6px; }
.wm-seg button { background: none; border: 0; padding: 7px 12px; cursor: pointer; font-size: var(--ui-fs-sm, 14px); }
.wm-seg button[aria-pressed="true"] { background: var(--ui-accent); color: var(--ui-rail); font-weight: 600; }
.wm-ib { background: var(--ui-rail); border: 1px solid var(--ui-line); border-radius: var(--ui-radius); width: 34px; height: 34px; display: grid; place-items: center; cursor: pointer; padding: 0; }
.wm-ib svg { width: 16px; height: 16px; fill: none; stroke: var(--ui-text); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.wm-compass { position: absolute; right: 14px; bottom: 14px; width: 56px; height: 56px; cursor: pointer; }
.wm-note { position: absolute; left: 50%; top: 12px; transform: translateX(-50%); font-size: 13px; color: var(--ui-text-dim); background: var(--ui-rail); border: 1px solid var(--ui-line-soft); padding: 5px 12px; white-space: nowrap; pointer-events: none; }
.wm-tip { position: absolute; pointer-events: none; background: #fff3d6; color: #2e2012; border: 2.5px solid #23170c; border-radius: 8px; padding: 8px 11px; font-size: var(--ui-fs-sm, 14px); max-width: 260px; z-index: 5; }
.wm-tip b { font: 700 18px var(--display, serif); display: block; margin-bottom: 2px; }
.wm-tip .wm-l { color: #5a4528; }
.wm-loading { position: absolute; inset: 0; display: grid; place-items: center; color: #23170c; font: 500 22px var(--display, serif); text-align: center; padding: 24px; }
.wm-list { background: var(--ink); overflow: auto; padding: 4px 8px 16px; border-right: 1px solid var(--ui-line); }
.wm-sec { display: flex; justify-content: space-between; margin: 14px 6px 2px; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--ui-text-mute); }
.wm-sec span:last-child { letter-spacing: 0; font-variant-numeric: tabular-nums; }
.wm-card { position: absolute; right: 12px; top: 12px; width: 340px; max-height: calc(100% - 90px); overflow: auto; background: var(--ui-surface); border: 1px solid var(--ui-line);
  box-shadow: var(--ui-shadow); padding: 14px 16px 16px; }
.wm-card h2 { font: 400 26px/1.05 var(--display, serif); margin: 0; }
.wm-evwhen { margin: 6px 0 0; color: var(--ui-text-dim); font-size: var(--ui-fs-sm, 14px); }
.wm-evwhen.wm-hotw { color: var(--ui-danger); }
.wm-evlines { margin-top: 10px; padding: 6px 10px; background: var(--ui-surface-sunk); border-left: 3px solid var(--ui-accent); }
.wm-evlines p { margin: 3px 0; font-size: var(--ui-fs-sm, 14px); }
.wm-sub { color: var(--dim, var(--ui-text-dim)); font-size: var(--ui-fs-sm, 14px); margin-top: 4px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.wm-tag { display: inline-flex; align-items: center; gap: 4px; font-size: 12.5px; padding: 1px 7px; border-radius: 10px; border: 1px solid; background: none; }
.wm-tag svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.8; }
.wm-ways { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 6px; margin: 12px 0 8px; }
.wm-way { background: var(--slate); border: 1px solid var(--iron); border-radius: var(--ui-radius); padding: 7px 8px; min-width: 0; }
.wm-way .wm-k { font-size: 11px; white-space: nowrap; color: var(--dim, var(--ui-text-dim)); text-transform: uppercase; letter-spacing: .1em; }
.wm-way .wm-v { font: 600 18px/1.15 var(--display, serif); white-space: nowrap; font-variant-numeric: lining-nums tabular-nums; }
.wm-opt { display: flex; align-items: center; gap: 8px; font-size: var(--ui-fs-sm, 14px); color: var(--dim, var(--ui-text-dim)); margin: 6px 0 2px; cursor: pointer; }
.wm-legs { list-style: none; margin: 12px 0 0; padding: 0; }
.wm-legs li { position: relative; padding: 0 0 10px 22px; font-size: var(--ui-fs-sm, 14px); }
.wm-legs li::before { content: ""; position: absolute; left: 6px; top: 6px; bottom: -6px; width: 2px; background: var(--iron, var(--ui-line)); }
.wm-legs li:last-child::before { display: none; }
.wm-legs li::after { content: ""; position: absolute; left: 2px; top: 4px; width: 10px; height: 10px; border-radius: 50%; background: var(--ink, #0e1013); border: 2px solid var(--dim, #9a9486); }
.wm-legs li.wm-quiet::after { width: 6px; height: 6px; left: 4px; top: 6px; border-width: 1px; }
.wm-legs li.wm-dest::after { border-color: var(--brass, var(--ui-accent)); background: var(--brass, var(--ui-accent)); }
.wm-legs .wm-nm { font-weight: 500; }
.wm-legs .wm-w { display: flex; gap: 6px; align-items: flex-start; margin-top: 3px; font-size: 13.5px; }
.wm-legs .wm-w svg, .wm-row svg { width: 14px; height: 14px; flex: none; margin-top: 2px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.wm-meta { color: var(--dim, var(--ui-text-dim)); font-size: 13px; }
.wm-box { background: var(--slate, var(--ui-rail)); border: 1px solid var(--iron, var(--ui-line)); border-radius: 3px; padding: 10px 12px; margin-top: 12px; display: flex; flex-direction: column; gap: 6px; }
.wm-row { display: flex; gap: 8px; align-items: flex-start; font-size: var(--ui-fs-sm, 14px); }
.wm-acts { display: flex; gap: 8px; margin-top: 14px; flex-wrap: wrap; }
.wm-feed { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
.wm-fi { width: 100%; display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; gap: 10px; align-items: center; background: none; border: 0; text-align: left; padding: 7px 6px; border-radius: var(--ui-radius); cursor: pointer; }
.wm-fi:hover, .wm-fi.wm-hl { background: var(--ui-surface-hover); }
.wm-fi.wm-on { background: var(--ui-surface-selected); box-shadow: inset 3px 0 0 var(--ui-accent); }
.wm-fi .wm-dot { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; border: 2px solid #000; }
.wm-fi .wm-dot svg { width: 14px; height: 14px; fill: none; stroke: #fff; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.wm-fi .wm-t { font-size: 14.5px; line-height: 1.2; min-width: 0; }
.wm-fi .wm-t small { display: block; color: var(--dim, var(--ui-text-dim)); font-size: 13px; }
.wm-fi .wm-when { font-size: 13px; color: var(--ui-text-dim); text-align: right; max-width: 110px; }
.wm-fi .wm-when.wm-hotw { color: var(--ui-danger); }
.wm-empty { color: var(--ui-text-dim); font-size: var(--ui-fs-sm, 14px); padding: 14px 6px; }
@media (max-width: 980px) {
  .wm { display: flex; flex-direction: column; overflow: auto; }
  .wm-stage { height: 62vh; min-height: 340px; flex: none; order: 2; }
  .wm-list { order: 3; overflow: visible; }
  .wm-card { position: relative; right: auto; top: auto; width: auto; max-height: none; order: 4; }
  .wm-search { margin-left: 0; width: 100%; } .wm-search input { width: 100%; } .wm-note { display: none; }
}`;
