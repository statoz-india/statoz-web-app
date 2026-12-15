import Image from "next/image";

import type { Sport } from "@/config/sports";
import { IMAGES } from "@/config/images";
import {
  BasketballIcon,
  CricketIcon,
  FootballIcon,
  MotorsportIcon,
  type IconProps,
} from "@/lib/icons";

// The home feed has the same lookup, but a feature can't import another's.
const glyphs = {
  football: FootballIcon,
  cricket: CricketIcon,
  basketball: BasketballIcon,
  racing: MotorsportIcon,
} as const;

export function SportGlyph({ sport, ...props }: IconProps & { sport: Sport }) {
  const Glyph = glyphs[sport];
  return <Glyph {...props} />;
}

/**
 * An octagon portrait: the player's avatar, or the default face without one.
 * `ring` tints the edge; it defaults to the border colour.
 */
export function PlayerFace({
  size,
  src,
  ring = "var(--ds-color-border-default)",
}: {
  size: number;
  src?: string;
  ring?: string;
}) {
  return (
    <span
      aria-hidden
      className="relative block shrink-0"
      style={{ width: size, height: size }}
    >
      <span
        className="absolute inset-0 [clip-path:var(--ds-clip-octagon)]"
        style={{ background: ring }}
      />
      <span className="absolute inset-[1.5px] overflow-hidden bg-surface-elevated [clip-path:var(--ds-clip-octagon)]">
        <Image
          src={src ?? IMAGES.profile.defaultMale}
          alt=""
          fill
          // Avatars are full URLs on the image host.
          unoptimized={src !== undefined}
          sizes={`${size}px`}
          className="object-cover object-top"
        />
      </span>
    </span>
  );
}
