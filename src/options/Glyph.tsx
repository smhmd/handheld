import { glyphArt } from "../pad/glyph-art.ts";
import { type GlyphName, type PadFamily } from "../pad/glyphs.ts";

interface GlyphProps {
  name: GlyphName;
  family: PadFamily;
  className?: string;
}

export function Glyph({ name, family, className = "h-8" }: GlyphProps) {
  return (
    <span
      className={`block ${className} [&>svg]:h-full`}
      ref={(element) => element?.replaceChildren(glyphArt(name, family, false))}
    />
  );
}
