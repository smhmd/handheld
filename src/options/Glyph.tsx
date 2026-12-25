import { glyphArt } from "../pad/glyph-art.ts";
import { type GlyphName, type PadFamily } from "../pad/glyphs.ts";

export function Glyph({ name, family }: { name: GlyphName; family: PadFamily }) {
  return (
    <span
      className="block h-8 [&>svg]:h-full"
      ref={(element) => element?.replaceChildren(glyphArt(name, family, false))}
    />
  );
}
