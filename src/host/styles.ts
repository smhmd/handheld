/** Sized for a 7-8" screen at arm's length; everything scales from --u. */
export const HOST_STYLES = `
:host { all: initial; }
* { box-sizing: border-box; margin: 0; }
.layer {
  --u: 1px; --bg: #12151cf2; --panel: #1d222d; --text: #f4f6fb; --dim: #a9b2c3; --accent: #4c9dff;
  position: fixed; inset: 0; width: 100vw; height: 100vh; max-width: none; max-height: none;
  padding: 0; border: 0; background: none; overflow: hidden; pointer-events: none;
  font: 500 calc(17 * var(--u))/1.35 system-ui, sans-serif; color: var(--text); color-scheme: dark;
}
dialog.layer { pointer-events: auto; }
dialog.layer::backdrop { background: #05070c8c; }
.bar {
  position: absolute; right: calc(10 * var(--u)); bottom: calc(10 * var(--u)); max-width: calc(100vw - 20px);
  padding: calc(5 * var(--u)) calc(11 * var(--u)); border-radius: calc(17 * var(--u));
  background: #0b0d12c7; opacity: 0; transition: opacity 180ms;
}
.bar.on { opacity: 1; }
.prompts { display: flex; gap: calc(13 * var(--u)); align-items: center; white-space: nowrap; font-size: calc(13.5 * var(--u)); }
.prompt { display: flex; gap: calc(5 * var(--u)); align-items: center; }
.glyph { display: block; flex: none; height: calc(23 * var(--u)); }
.toast {
  position: absolute; left: 50%; top: calc(16 * var(--u)); translate: -50% 0; display: flex; gap: 8px; align-items: center;
  max-width: 80vw; padding: calc(7 * var(--u)) calc(15 * var(--u)); border-radius: calc(20 * var(--u));
  background: #0b0d12d9; font-size: calc(14.5 * var(--u)); opacity: 0; transition: opacity 180ms;
}
.toast.on { opacity: 1; }
.hold {
  position: absolute; left: 50%; bottom: calc(56 * var(--u)); translate: -50% 0; overflow: hidden; display: flex; gap: calc(9 * var(--u));
  align-items: center; padding: calc(9 * var(--u)) calc(17 * var(--u)); border-radius: calc(13 * var(--u)); background: #0b0d12e6;
  font-size: calc(16 * var(--u)); opacity: 0; transition: opacity 80ms;
}
.hold.on { opacity: 1; }
.hold .glyph { height: calc(28 * var(--u)); }
.line { position: absolute; inset: auto 0 0; height: calc(4 * var(--u)); background: var(--accent); transform-origin: 0 50%; }
.cursor {
  position: absolute; left: 0; top: 0; width: calc(26 * var(--u)); height: calc(26 * var(--u));
  margin: calc(-13 * var(--u)) 0 0 calc(-13 * var(--u)); border: 3px solid #fff; border-radius: 50%;
  background: #4c9dff59; box-shadow: 0 0 0 2px #0b0d12, 0 0 14px #000a; display: none;
}
.cursor.on { display: block; }
.cursor.over { background: #4c9dffcc; } .cursor.down { scale: 0.78; }
.art { display: block; flex: none; width: 1.35em; height: 1.35em; }
.key { --icon-ground: var(--panel); }
.menu, .launcher, .panel {
  --icon-ground: #14171f; pointer-events: auto; outline: 0; background: #14171ff7; border-radius: calc(16 * var(--u));
  box-shadow: 0 calc(12 * var(--u)) calc(44 * var(--u)) #000a; scrollbar-width: none; overflow: auto;
}
.menu { width: calc(300 * var(--u)); max-height: var(--available-height); padding: calc(7 * var(--u)); transform-origin: 100% 100%; animation: arrive 130ms cubic-bezier(.2,.8,.2,1); }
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
.item button { width: calc(26 * var(--u)); height: calc(26 * var(--u)); padding: 0; border: 0; border-radius: 50%; background: #8883; color: inherit; font: inherit; line-height: 1; cursor: pointer; }
.launcher {
  position: absolute; left: 50%; top: calc(18 * var(--u)); translate: -50% 0; display: flex; flex-direction: column; overflow: hidden;
  width: min(calc(760 * var(--u)), 95vw); max-height: calc(100vh - 36 * var(--u)); animation: arrive 130ms cubic-bezier(.2,.8,.2,1);
}
.launcher.typing { max-height: calc(100vh - 320 * var(--u)); }
.field { display: flex; flex: none; align-items: center; gap: calc(13 * var(--u)); padding: 0 calc(20 * var(--u)); border-bottom: 1px solid #ffffff14; font-size: calc(20 * var(--u)); }
.field input { flex: 1; min-width: 0; padding: calc(16 * var(--u)) 0; border: 0; outline: 0; background: none; color: inherit; font: inherit; }
.results { flex: 1; min-height: 0; overflow: auto; scrollbar-width: none; padding: calc(7 * var(--u)); scroll-padding: calc(30 * var(--u)); outline: 0; }
.results:empty { display: none; }
.results .art { opacity: 0.5; }
.favicon { width: calc(20 * var(--u)); height: calc(20 * var(--u)); border-radius: calc(5 * var(--u)); flex: none; }
.panel { position: absolute; right: calc(14 * var(--u)); bottom: calc(14 * var(--u)); max-width: 94vw; max-height: calc(100vh - 28 * var(--u)); padding: calc(18 * var(--u)) calc(22 * var(--u)); }
.title { font: 700 calc(17 * var(--u))/1.3 system-ui, sans-serif; }
.help { margin-top: calc(10 * var(--u)); font-size: calc(15 * var(--u)); }
.help div { display: flex; align-items: center; gap: calc(16 * var(--u)); padding: calc(4 * var(--u)) 0; }
.help dt { display: flex; gap: calc(5 * var(--u)); justify-content: flex-end; width: calc(74 * var(--u)); }
.dim { color: var(--dim); font-size: calc(14 * var(--u)); }
.clip { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.keyboard {
  position: absolute; left: 50%; bottom: calc(12 * var(--u)); translate: -50% 0; pointer-events: auto;
  width: min(calc(900 * var(--u)), 98vw); padding: calc(12 * var(--u)); border-radius: calc(18 * var(--u));
  background: #12151cfa; box-shadow: 0 -8px 40px #000a; display: grid; gap: calc(6 * var(--u));
}
.preview { padding: calc(8 * var(--u)) calc(14 * var(--u)); border-radius: calc(10 * var(--u)); background: var(--panel); font-size: calc(17 * var(--u)); display: flex; align-items: center; gap: 10px; }
.keys { display: flex; gap: calc(6 * var(--u)); }
.key { flex: 1; background: var(--panel); cursor: pointer; padding: 0; display: flex; gap: 6px; align-items: center; justify-content: center; height: calc(42 * var(--u)); font-size: calc(19 * var(--u)); border-radius: calc(9 * var(--u)); user-select: none; }
.key.wide { flex: 1.7; font-size: calc(15 * var(--u)); } .key.space { flex: 4; } .key.lit { box-shadow: inset 0 0 0 2px var(--accent); }
.key .glyph { height: calc(21 * var(--u)); }
.key.focus { --icon-ground: #f4f6fb; background: #f4f6fb; color: #0d1017; box-shadow: 0 0 0 3px var(--accent); }
.key.focus .glyph { filter: drop-shadow(0 0 1px #0008); }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
`;
