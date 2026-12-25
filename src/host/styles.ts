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
dialog.layer::backdrop { background: #05070cb3; }
.bar {
  position: absolute; left: 50%; bottom: calc(12 * var(--u)); translate: -50% 0; display: flex;
  flex-direction: column; gap: calc(8 * var(--u)); max-width: calc(100vw - 24px);
  padding: calc(8 * var(--u)) calc(16 * var(--u)); border-radius: calc(14 * var(--u));
  background: var(--bg); box-shadow: 0 6px 24px #0008; opacity: 0; transition: opacity 220ms;
}
.bar.on { opacity: 1; }
.prompts { display: flex; gap: calc(18 * var(--u)); align-items: center; justify-content: center; white-space: nowrap; }
.prompt { display: flex; gap: calc(7 * var(--u)); align-items: center; }
.glyph {
  display: inline-grid; place-items: center; min-width: calc(27 * var(--u)); height: calc(27 * var(--u));
  padding: 0 calc(6 * var(--u)); border-radius: calc(14 * var(--u)); background: #3a4254;
  font: 700 calc(14 * var(--u))/1 system-ui, sans-serif; color: #fff;
}
.glyph.wide { border-radius: calc(7 * var(--u)); }
.xbox .g-a { background: #2f9e44; } .xbox .g-b { background: #d6336c; }
.xbox .g-x { background: #1c7ed6; } .xbox .g-y { background: #c98a04; }
.playstation .g-a { color: #9cc0ff; } .playstation .g-b { color: #ff9a9a; }
.playstation .g-x { color: #f5b3e6; } .playstation .g-y { color: #7fe3c4; }
.toast {
  position: absolute; left: 50%; top: calc(24 * var(--u)); translate: -50% 0; display: flex; gap: 10px;
  max-width: 80vw; padding: calc(11 * var(--u)) calc(20 * var(--u)); border-radius: calc(14 * var(--u));
  background: var(--bg); box-shadow: 0 6px 24px #0008; opacity: 0; transition: opacity 180ms;
}
.toast.on { opacity: 1; }
.cursor {
  position: absolute; left: 0; top: 0; width: calc(26 * var(--u)); height: calc(26 * var(--u));
  margin: calc(-13 * var(--u)) 0 0 calc(-13 * var(--u)); border: 3px solid #fff; border-radius: 50%;
  background: #4c9dff59; box-shadow: 0 0 0 2px #0b0d12, 0 0 14px #000a; display: none;
}
.cursor.on { display: block; }
.cursor.over { background: #4c9dffcc; } .cursor.down { scale: 0.78; }
.timeline { display: none; grid-template-columns: auto 1fr auto; gap: 12px; align-items: center; min-width: min(620px, 80vw); font-variant-numeric: tabular-nums; }
.player .timeline { display: grid; }
.track { height: calc(6 * var(--u)); border-radius: 9px; background: #ffffff38; overflow: hidden; }
.fill { height: 100%; width: 0; background: var(--accent); }
.item { cursor: pointer; border-radius: calc(12 * var(--u)); background: var(--panel); outline: 0 solid transparent; }
.item.focus { background: #f4f6fb; color: #0d1017; box-shadow: 0 0 0 4px var(--accent); }
.item.focus .dim { color: #465066; }
.dim { color: var(--dim); font-size: calc(14 * var(--u)); }
.clip { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.panel {
  position: absolute; background: #12151c; border-radius: calc(20 * var(--u)); padding: calc(18 * var(--u));
  box-shadow: 0 18px 60px #000c; overflow: auto; scrollbar-width: none; outline: 0;
}
h2 { font: 700 calc(15 * var(--u))/1.2 system-ui, sans-serif; color: var(--dim); margin: calc(12 * var(--u)) calc(4 * var(--u)) calc(8 * var(--u)); }
.menu { right: calc(20 * var(--u)); top: calc(20 * var(--u)); bottom: calc(76 * var(--u)); width: min(calc(420 * var(--u)), 90vw); }
.menu .item { display: flex; justify-content: space-between; gap: 12px; padding: calc(12 * var(--u)) calc(16 * var(--u)); margin: calc(5 * var(--u)); }
.launcher { left: 50%; translate: -50% 0; top: calc(16 * var(--u)); width: min(calc(1080 * var(--u)), 96vw); max-height: calc(100vh - 92 * var(--u)); }
.launcher.typing { max-height: calc(100vh - 372 * var(--u)); }
.launcher input {
  width: 100%; padding: calc(13 * var(--u)) calc(18 * var(--u)); border: 0; outline: 0; color: inherit;
  font: 500 calc(21 * var(--u))/1.3 system-ui, sans-serif; border-radius: calc(12 * var(--u)); background: var(--panel);
}
.launcher input.focus { box-shadow: 0 0 0 4px var(--accent); }
.row { display: flex; gap: calc(10 * var(--u)); overflow-x: auto; scrollbar-width: none; padding: calc(5 * var(--u)); }
.row .item { flex: 0 0 calc(200 * var(--u)); min-width: 0; padding: calc(12 * var(--u)); }
.list .item { display: flex; gap: 14px; align-items: center; padding: calc(11 * var(--u)) calc(16 * var(--u)); margin: calc(5 * var(--u)); }
.list .item > :last-child { min-width: 0; }
.icon { width: calc(24 * var(--u)); height: calc(24 * var(--u)); border-radius: 5px; flex: none; }
.keyboard {
  position: absolute; left: 50%; bottom: calc(12 * var(--u)); translate: -50% 0; pointer-events: auto;
  width: min(calc(900 * var(--u)), 98vw); padding: calc(12 * var(--u)); border-radius: calc(18 * var(--u));
  background: #12151cfa; box-shadow: 0 -8px 40px #000a; display: grid; gap: calc(6 * var(--u));
}
.preview { padding: calc(8 * var(--u)) calc(14 * var(--u)); border-radius: calc(10 * var(--u)); background: var(--panel); min-height: calc(40 * var(--u)); font-size: calc(19 * var(--u)); white-space: pre; overflow: hidden; display: flex; justify-content: space-between; gap: 12px; }
.caret { display: inline-block; width: 2px; height: 1.1em; background: var(--accent); vertical-align: text-bottom; }
.keys { display: flex; gap: calc(6 * var(--u)); }
.key { flex: 1; display: flex; gap: 6px; align-items: center; justify-content: center; height: calc(42 * var(--u)); font-size: calc(19 * var(--u)); border-radius: calc(9 * var(--u)); user-select: none; }
.key.wide { flex: 1.7; font-size: calc(15 * var(--u)); } .key.space { flex: 4; } .key.lit { box-shadow: inset 0 0 0 2px var(--accent); }
.key .glyph { min-width: calc(20 * var(--u)); height: calc(20 * var(--u)); font-size: calc(11 * var(--u)); padding: 0 4px; }
.help { display: grid; grid-template-columns: auto 1fr; gap: calc(9 * var(--u)) calc(16 * var(--u)); align-items: center; padding: calc(8 * var(--u)); }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
`;
