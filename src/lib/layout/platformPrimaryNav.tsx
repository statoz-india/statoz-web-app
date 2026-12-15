"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { navDestinations, type NavDestinationId } from "@/config/navigation";
import { useAuthSession, useRequireAuth } from "@/features/auth";
import { FootballIcon, ShopIcon, TrophyIcon } from "@/lib/icons";

type Variant = "top" | "bottom";

export type PlatformPrimaryNavProps = { variant: Variant; className?: string };

const icons: Record<NavDestinationId, ReactNode> = {
  matches: <FootballIcon size={20} />,
  shop: <ShopIcon size={20} />,
  leaderboard: <TrophyIcon size={20} />,
};

/*
 * A clipped tile whose ::before paints the inside, so the tile's own
 * background shows only as a 1px edge: subtle on hover, violet when current,
 * cyan on keyboard focus. ::after is the current tab's underline.
 */
const itemBase = [
  "relative isolate flex items-center justify-center font-semibold whitespace-nowrap text-muted transition-colors duration-150 motion-reduce:transition-none",
  "[clip-path:var(--ds-clip-field)] hover:bg-line hover:text-foreground focus-visible:bg-cyan focus-visible:text-foreground focus-visible:outline-none",
  "before:absolute before:inset-px before:-z-10 before:bg-background before:[clip-path:var(--ds-clip-field)] before:content-['']",
  "after:absolute after:h-0.5 after:content-['']",
  "aria-[current=page]:bg-[linear-gradient(135deg,color-mix(in_srgb,var(--ds-color-accent-violet)_45%,transparent),var(--ds-color-border-subtle)_65%)] aria-[current=page]:text-foreground",
  "aria-[current=page]:before:bg-[color-mix(in_srgb,var(--ds-color-accent-violet)_9%,var(--ds-color-background-primary))] aria-[current=page]:after:bg-violet aria-[current=page]:[&_svg]:text-violet",
].join(" ");

const variants: Record<Variant, { nav: string; item: string; label: string }> = {
  // Icon-only between md and lg, where the bar has no room for labels. The
  // caller sets `display`, since the top nav is hidden on phones.
  top: {
    nav: "items-center justify-center gap-1 py-1",
    item: "min-h-11 gap-2 text-md after:inset-x-3 after:bottom-1 md:max-lg:w-11 lg:px-3 xl:px-4",
    label: "hidden lg:inline",
  },
  bottom: {
    nav: "grid grid-cols-3 gap-1 border-t border-line bg-background px-2 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_color-mix(in_srgb,var(--ds-color-background-primary)_70%,transparent)]",
    item: "h-full min-w-0 flex-col gap-1 px-0.5 py-1 after:inset-x-3 after:bottom-0.5",
    label: "text-xs leading-body",
  },
};

/** The destination the URL belongs to; profile and others light none. */
function destinationForPath(pathname: string): NavDestinationId | undefined {
  if (pathname === "/" || /^\/(homescreen|match|picks)(\/|$)/.test(pathname)) {
    return "matches";
  }
  if (pathname.startsWith("/shop")) return "shop";
  if (pathname.startsWith("/leaderboard")) return "leaderboard";
  return undefined;
}

/** The same destinations at the top on desktop and at the bottom on phones. */
export function PlatformPrimaryNav(props: PlatformPrimaryNavProps) {
  // While a dynamic route is prerendered the URL isn't known yet, so the nav
  // streams in behind one with no item active.
  return (
    <Suspense fallback={<NavItems {...props} />}>
      <RoutedNav {...props} />
    </Suspense>
  );
}

function RoutedNav(props: PlatformPrimaryNavProps) {
  return <NavItems {...props} activeId={destinationForPath(usePathname())} />;
}

function NavItems({
  variant,
  className,
  activeId,
}: PlatformPrimaryNavProps & { activeId?: NavDestinationId }) {
  const session = useAuthSession();
  const requireAuth = useRequireAuth();
  const styles = variants[variant];

  return (
    <nav
      aria-label="Primary"
      className={`${styles.nav} ${className ?? ""}`}
    >
      {navDestinations.map((destination) => {
        const itemProps = {
          "aria-label": destination.label,
          title: destination.label,
          "aria-current": activeId === destination.id ? ("page" as const) : undefined,
          className: `${itemBase} ${styles.item}`,
        };
        const content = (
          <>
            {icons[destination.id]}
            <span className={styles.label}>{destination.label}</span>
          </>
        );

        // The shop needs a session; until one is confirmed it asks for login.
        if (destination.id === "shop" && session.status !== "authenticated") {
          return (
            <button
              key={destination.id}
              type="button"
              {...itemProps}
              onClick={() => {
                requireAuth({
                  intent: "shop",
                  message: "Log in to visit the shop.",
                  returnTo: destination.href,
                });
              }}
            >
              {content}
            </button>
          );
        }

        return (
          <Link key={destination.id} href={destination.href} {...itemProps}>
            {content}
          </Link>
        );
      })}
    </nav>
  );
}
