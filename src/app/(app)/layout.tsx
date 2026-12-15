import type { CSSProperties } from "react";

import { PlatformPrimaryNav } from "@/lib/layout/platformPrimaryNav";
import { PlatformTopBar } from "@/lib/layout/platformTopBar";
import { PlatformNavigation } from "@/lib/widgets/platformNavigation";

/**
 * The app shell: one command bar on top whose destinations move to a bottom
 * bar on phones. Routes outside this group, such as `/auth`, get the whole
 * screen.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div
      className="flex min-h-dvh w-full min-w-0 flex-col"
      style={
        {
          /**
           * The bottom bar's height, published because the bar is sticky and
           * floats over the page: anything docked above it has to offset by
           * exactly this. The bar below is sized from the same value, so the
           * two cannot drift.
           */
          "--platform-nav-height": "4.5rem",
        } as CSSProperties
      }
    >
      <PlatformTopBar />

      <div className="flex w-full min-w-0 flex-1 flex-col">
        <PlatformNavigation />
        <main className="flex min-h-0 flex-1 flex-col pb-[env(safe-area-inset-bottom)]">
          {children}
        </main>
      </div>

      {/* Bottom bar: below md */}
      <PlatformPrimaryNav
        variant="bottom"
        className="sticky bottom-0 z-40 h-[calc(var(--platform-nav-height)+env(safe-area-inset-bottom))] md:hidden"
      />
    </div>
  );
}
