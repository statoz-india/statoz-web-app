"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense } from "react";

import { IMAGES } from "@/config/images";
import { useAuthSession, useCurrentUser } from "@/features/auth";
import { LockIcon } from "@/lib/icons";
import { formatInt, isGooglePhoto } from "@/utils";

import { PlatformPrimaryNav } from "./platformPrimaryNav";

const utility =
  "flex min-h-11 min-w-11 items-center justify-center gap-1.5 text-sm text-foreground hover:bg-violet/10";

/** The command bar: brand, the primary destinations, and the player's wallet and profile. */
export function PlatformTopBar() {
  return (
    <header className="sticky top-0 z-30 grid h-16 shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-line-subtle bg-background/94 px-3 backdrop-blur-lg md:grid-cols-[auto_1fr_auto] md:gap-3 md:px-8 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] xl:gap-6 xl:px-16">
      <Link
        href="/"
        aria-label="StatOz home"
        className="flex min-h-11 items-center gap-2.5 justify-self-start text-foreground"
      >
        <Image src={IMAGES.icons.appLogo} alt="" width={30} height={30} />
        <span className="font-display text-lg leading-none font-black tracking-tight xl:text-xl">
          StatOz
          <small className="mt-1 block font-sans text-2xs leading-none font-bold tracking-ultra text-cyan">
            SPORTS
          </small>
        </span>
      </Link>
      <PlatformPrimaryNav variant="top" className="hidden md:flex" />
      <div className="flex items-center gap-1.5 justify-self-end md:gap-3">
        <Account />
      </div>
    </header>
  );
}

/** Wallet and avatar once signed in, a login button for a guest. */
function Account() {
  const { status } = useAuthSession();
  const user = useCurrentUser();
  const router = useRouter();

  if (status === "guest") {
    return (
      <button
        type="button"
        // Straight to login, returning to wherever the guest was.
        onClick={() => {
          const returnTo = `${window.location.pathname}${window.location.search}`;
          router.push(`/auth?returnTo=${encodeURIComponent(returnTo)}`);
        }}
        className={`${utility} px-2.5 font-display font-bold whitespace-nowrap text-cyan`}
      >
        <LockIcon size={18} />
        <span>Log in</span>
      </button>
    );
  }

  if (status !== "authenticated") {
    return (
      <span className={`${utility} text-muted`} aria-hidden="true">
        <LockIcon size={20} />
      </span>
    );
  }

  const coins = user ? formatInt(user.coins) : "—";
  // A Google photo counts as none, matching the profile page.
  const avatarSrc =
    user?.avatarUrl && !isGooglePhoto(user.avatarUrl)
      ? user.avatarUrl
      : IMAGES.profile.defaultMale;

  return (
    <>
      <Link
        href="/shop"
        aria-label={user ? `${coins} Oz Coins. Add coins` : "Oz Coins loading"}
        className={`${utility} ds-tabular`}
      >
        <Image src={IMAGES.icons.ozCoins} alt="" width={18} height={18} />
        <b>{coins}</b>
        <span aria-hidden="true" className="text-xl text-cyan">
          +
        </span>
      </Link>
      <Suspense fallback={<ProfileLink avatarSrc={avatarSrc} />}>
        <RoutedProfileLink avatarSrc={avatarSrc} />
      </Suspense>
    </>
  );
}

function RoutedProfileLink({ avatarSrc }: { avatarSrc: string }) {
  const current = usePathname().startsWith("/profile");
  return <ProfileLink avatarSrc={avatarSrc} current={current} />;
}

function ProfileLink({ avatarSrc, current = false }: { avatarSrc: string; current?: boolean }) {
  return (
    <Link
      href="/profile"
      aria-label="Open profile"
      aria-current={current ? "page" : undefined}
      className={`${utility} ml-1 aria-[current=page]:bg-violet/15`}
    >
      <span className="relative size-8 overflow-hidden rounded-full ring-1 ring-violet">
        <Image
          src={avatarSrc}
          alt=""
          fill
          sizes="32px"
          unoptimized={/^https?:/.test(avatarSrc)}
          className="object-cover object-top"
        />
      </span>
    </Link>
  );
}
