/** Sized for a 7-8" screen at arm's length; everything scales from --u. */
export const HOST_STYLES = `
:host { all: initial; }
* { box-sizing: border-box; margin: 0; }
:host(.by-pad) * { cursor: none !important; }
.layer {
  --u: 1px; --bg: #12151cf2; --panel: #1d222d; --text: #f4f6fb; --dim: #a9b2c3; --accent: #4c9dff;
  position: fixed; inset: 0; width: 100vw; height: 100vh; max-width: none; max-height: none;
  padding: 0; border: 0; background: none; overflow: hidden; pointer-events: none;
  font: 500 calc(17 * var(--u))/1.35 system-ui, sans-serif; color: var(--text); color-scheme: dark;
}
dialog.layer { pointer-events: auto; }
dialog.layer::backdrop { background: #05070c8c; }
.bar {
  position: absolute; display: flex; gap: calc(17 * var(--u)); align-items: center; right: calc(10 * var(--u)); bottom: calc(10 * var(--u)); max-width: calc(100vw - 20px);
  padding: calc(7 * var(--u)) calc(13 * var(--u)); border-radius: calc(19 * var(--u));
  background: #0b0d12eb; opacity: 0; transition: opacity 180ms;
}
.bar.on { opacity: 1; }
.status { display: flex; align-items: center; gap: calc(6 * var(--u)); font-size: calc(13.5 * var(--u)); font-weight: 650; font-variant-numeric: tabular-nums; white-space: nowrap; }
.status[hidden] { display: none; }
.status .art { width: 1.15em; height: 1.15em; }
.prompts { display: flex; gap: calc(17 * var(--u)); align-items: center; white-space: nowrap; font-size: calc(13.5 * var(--u)); }
.prompt { display: flex; gap: calc(5 * var(--u)); align-items: center; }
.prompt:has(.ring) { gap: calc(11 * var(--u)); }
.slot { display: block; flex: none; min-width: calc(23 * var(--u)); height: calc(23 * var(--u)); }
.key .slot { height: calc(21 * var(--u)); }
.glyph { display: block; flex: none; height: calc(23 * var(--u)); }
.button { position: relative; }
.ring { position: absolute; inset: 50% auto auto 50%; width: calc(35 * var(--u)); height: calc(35 * var(--u)); translate: -50% -50%; rotate: -90deg; fill: none; stroke-width: 4; }
.ring .track { stroke: #fff3; }
.ring .fill { stroke: #fff; stroke-dasharray: 1; stroke-dashoffset: 1; }
.cursor {
  position: absolute; left: 0; top: 0; width: calc(26 * var(--u)); height: calc(26 * var(--u));
  margin: calc(-13 * var(--u)) 0 0 calc(-13 * var(--u)); border: 3px solid #fff; border-radius: 50%;
  background: #4c9dff59; box-shadow: 0 0 0 2px #0b0d12, 0 0 14px #000a; display: none;
}
.cursor.on { display: block; }
.cursor.over { background: #4c9dffcc; } .cursor.down { scale: 0.78; }
.art { display: block; flex: none; width: 1.35em; height: 1.35em; }
.key { --icon-ground: var(--panel); }
.menu-pos { position: fixed; inset: auto calc(10 * var(--u)) calc(10 * var(--u)) auto; }
.menu, .launcher {
  --icon-ground: #14171f; pointer-events: auto; outline: 0; background: #14171ff7; border-radius: calc(16 * var(--u));
  box-shadow: 0 calc(12 * var(--u)) calc(44 * var(--u)) #000a; scrollbar-width: none; overflow: auto;
}
.menu { width: calc(250 * var(--u)); max-height: calc(100vh - 20px); box-sizing: border-box; padding: calc(7 * var(--u)); animation: appear 100ms; }
@keyframes appear { from { opacity: 0; } }
@keyframes arrive { from { opacity: 0; scale: 0.94; } }
.group { padding: calc(9 * var(--u)) calc(12 * var(--u)) calc(4 * var(--u)); color: var(--dim); font-size: calc(12.5 * var(--u)); font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.item {
  display: flex; align-items: center; gap: calc(12 * var(--u)); padding: calc(8.5 * var(--u)) calc(12 * var(--u)); border-radius: calc(10 * var(--u));
  font-size: calc(16 * var(--u)); cursor: pointer; outline: 0; user-select: none;
}
.item[data-highlighted] { --icon-ground: #f4f6fb; background: #f4f6fb; color: #0d1017; }
.item:active { scale: 0.98; }
.label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.detail { max-width: 45%; color: var(--dim); font-size: calc(13.5 * var(--u)); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.item[data-highlighted] .detail { color: #465066; }
.item button { display: grid; place-items: center; width: calc(28 * var(--u)); height: calc(28 * var(--u)); margin: calc(-4 * var(--u)) 0; padding: 0; border: 0; border-radius: 50%; background: none; color: inherit; cursor: pointer; }
.item button .art { width: 1em; height: 1em; }
.item button + .detail { min-width: 3.2em; margin: 0 calc(-8 * var(--u)); text-align: center; font-variant-numeric: tabular-nums; }
/* As large as fits, so it never has to scroll however large everything else is set. */
.controls {
  --c: min(1.24 * var(--u), 100vw / 1100, 100vh / 600);
  position: absolute; inset: 0; margin: auto; width: fit-content; height: fit-content; max-width: 100vw; max-height: 100vh; overflow: auto; scrollbar-width: none;
  padding: calc(22 * var(--c)) calc(26 * var(--c)) calc(26 * var(--c)); border-radius: calc(20 * var(--c)); outline: 0; pointer-events: auto;
  background: #14171ff7; box-shadow: 0 calc(12 * var(--c)) calc(44 * var(--c)) #000a; animation: arrive 130ms cubic-bezier(.2,.8,.2,1);
}
.controls h2 { margin: 0 0 calc(10 * var(--c)) calc(8 * var(--c)); font-size: calc(24 * var(--c)); font-weight: 680; }
.control-groups { display: flex; gap: calc(34 * var(--c)); align-items: start; }
.control-group { display: grid; grid-template-columns: auto auto; column-gap: calc(8 * var(--c)); grid-auto-rows: calc(56 * var(--c)); align-items: center; }
.control-group.with-holds { grid-template-columns: auto auto auto; }
.control-group > :nth-child(-n + 2), .how { align-self: end; }
.how { padding: 0 calc(12 * var(--c)) calc(10 * var(--c)); color: var(--dim); font-size: calc(16 * var(--c)); font-weight: 650; }
.which { display: flex; align-items: center; font-size: calc(20 * var(--c)); gap: calc(5 * var(--c)); padding: 0 calc(6 * var(--c)); justify-content: center; }
.which .slot, .which .glyph { min-width: 0; height: calc(34 * var(--c)); }
.does { padding: calc(9 * var(--c)) calc(12 * var(--c)); font-size: calc(20 * var(--c)); white-space: nowrap; }
.does.item { border-radius: calc(10 * var(--c)); }
.launcher {
  position: absolute; left: 50%; top: calc(18 * var(--u)); translate: -50% 0; display: flex; flex-direction: column; overflow: hidden;
  width: min(calc(760 * var(--u)), 95vw); max-height: calc(100vh - 36 * var(--u)); animation: arrive 130ms cubic-bezier(.2,.8,.2,1);
}
.launcher.typing { max-height: calc(100vh - 320 * var(--u)); }
.field { display: flex; flex: none; align-items: center; gap: calc(13 * var(--u)); padding: 0 calc(20 * var(--u)); border-bottom: 1px solid #ffffff14; font-size: calc(20 * var(--u)); }
.field input { flex: 1; min-width: 0; padding: calc(16 * var(--u)) 0; border: 0; outline: 0; background: none; color: inherit; font: inherit; }
.launcher-tabs { display: flex; flex: none; gap: calc(6 * var(--u)); padding: calc(10 * var(--u)) calc(14 * var(--u)) calc(4 * var(--u)); border-bottom: 1px solid #ffffff0d; }
.launcher-tab {
  display: inline-flex; align-items: center; gap: calc(7 * var(--u)); padding: calc(6 * var(--u)) calc(13 * var(--u)); border: 0; border-radius: 999px;
  background: transparent; color: var(--dim); font: inherit; font-size: calc(14 * var(--u)); font-weight: 600; cursor: pointer; user-select: none;
}
.launcher-tab:hover { color: var(--ink); background: #ffffff0e; }
.launcher-tab[aria-selected="true"] { background: #f4f6fb; color: #0d1017; }
.launcher-tab .count { font-size: calc(12 * var(--u)); opacity: 0.72; font-variant-numeric: tabular-nums; }
.active-dot { width: calc(7 * var(--u)); height: calc(7 * var(--u)); border-radius: 50%; background: var(--accent); flex: none; }
.results { flex: 1; min-height: 0; overflow: auto; scrollbar-width: none; padding: calc(7 * var(--u)); scroll-padding: calc(30 * var(--u)); outline: 0; }
.results:empty { display: none; }
.favicon { width: calc(20 * var(--u)); height: calc(20 * var(--u)); border-radius: calc(5 * var(--u)); flex: none; }
.clip { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.keyboard {
  position: absolute; left: 50%; bottom: calc(12 * var(--u)); translate: -50% 0; pointer-events: auto;
  width: min(calc(900 * var(--u)), 98vw); padding: calc(12 * var(--u)); border-radius: calc(18 * var(--u));
  background: #12151cfa; box-shadow: 0 -8px 40px #000a; display: grid; gap: calc(6 * var(--u));
}
.keys { display: flex; gap: calc(6 * var(--u)); }
.key { flex: 1; background: var(--panel); cursor: pointer; padding: 0; display: flex; gap: 6px; align-items: center; justify-content: center; height: calc(42 * var(--u)); font-size: calc(19 * var(--u)); border-radius: calc(9 * var(--u)); user-select: none; }
.key.wide { flex: 1.7; font-size: calc(15 * var(--u)); } .key.space { flex: 4; } .key.lit { box-shadow: inset 0 0 0 2px var(--accent); }
.key .glyph { height: calc(21 * var(--u)); }
.key.focus { --icon-ground: #f4f6fb; background: #f4f6fb; color: #0d1017; box-shadow: 0 0 0 3px var(--accent); }
.key.focus .glyph { filter: drop-shadow(0 0 1px #0008); }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
`;
