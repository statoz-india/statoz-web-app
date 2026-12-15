"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

import { IMAGES } from "@/config/images";
import { useScrollLock } from "@/hooks/useScrollLock";
import { Button } from "@/lib/components/button";
import { CloseIcon } from "@/lib/icons";
import { formatInt } from "@/utils";

import { quoteOrder, sharePrice, type Market, type Outcome } from "../adapters";
import styles from "../css/pickDetail.module.css";

// The form sits in the side column from here; below it, in a drawer.
const DESKTOP = "(min-width: 60rem)";
const subscribeDesktop = (change: () => void) => {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};
const isDesktop = () => window.matchMedia(DESKTOP).matches;
const notDesktop = () => false;

/**
 * Make your pick, for one outcome: inline in the side column on desktop, in a
 * drawer on phones. Key it by the outcome so a new one starts a fresh stake.
 */
export function PickOrder({
  market,
  outcome,
  balance,
  trading,
  open,
  onClose,
  onBuy,
}: {
  market: Market;
  outcome: Outcome;
  /** `null` until the session loads it. */
  balance: number | null;
  trading: boolean;
  /** Buy or the phone bar asked for the form. */
  open: boolean;
  onClose: () => void;
  /** Places the bet; resolves to the error to show, or `null`. */
  onBuy: (coins: number) => Promise<string | null>;
}) {
  const desktop = useSyncExternalStore(subscribeDesktop, isDesktop, notDesktop);
  const ref = useRef<HTMLElement>(null);
  // The draft lives here, so it survives moving between column and drawer.
  const order = useOrder(outcome, balance, trading, onBuy);

  // On desktop the form is already showing: Buy just puts the caret in it.
  useEffect(() => {
    if (!open || !desktop) return;
    ref.current?.querySelector("input")?.focus();
    onClose();
  }, [open, desktop, onClose]);

  if (!desktop) {
    return open ? (
      <OrderDrawer market={market} outcome={outcome} order={order} onClose={onClose} />
    ) : null;
  }
  return (
    <section ref={ref} aria-labelledby="market-order-title" className="min-w-0">
      <h2 id="market-order-title" className="text-question leading-tight font-semibold">
        Make your pick
      </h2>
      <p className="my-4 flex items-baseline gap-2">
        <i aria-hidden className="size-2 shrink-0 self-center rounded-pill bg-(--selected-color)" />
        <strong className="text-badge font-semibold wrap-anywhere">{outcome.label}</strong>
      </p>
      <OrderForm order={order} />
    </section>
  );
}

type Order = ReturnType<typeof useOrder>;

function useOrder(
  outcome: Outcome,
  balance: number | null,
  trading: boolean,
  onBuy: (coins: number) => Promise<string | null>,
) {
  const price = sharePrice(outcome);
  const [stake, setStakeTo] = useState(price);
  const [phase, setPhase] = useState<"idle" | "submitting" | "placed">("idle");
  const [failure, setFailure] = useState<string | null>(null);
  const quote = quoteOrder(price, stake, balance ?? 0, trading);
  // Nothing can be checked against a balance that hasn't loaded.
  const error = balance === null ? null : (failure ?? quote.error);

  const setStake = (value: number) => {
    if (phase === "submitting") return;
    setPhase("idle");
    setFailure(null);
    setStakeTo(value);
  };

  const confirm = async () => {
    if (phase !== "idle" || balance === null || quote.error) return;
    setPhase("submitting");
    const failed = await onBuy(stake);
    setPhase(failed ? "idle" : "placed");
    setFailure(failed);
  };

  return { price, stake, setStake, phase, confirm, quote, error, balance };
}

function OrderForm({ order }: { order: Order }) {
  const id = useId();
  const { price, stake, setStake, phase, quote, error, balance } = order;
  const busy = phase === "submitting";
  const presets = [
    { label: "1 share", value: price },
    { label: "5 shares", value: price * 5 },
    { label: "10 shares", value: price * 10 },
    { label: "Max", value: quote.maxStake },
  ];

  return (
    <form
      className="grid min-w-0 gap-3 text-md"
      onSubmit={(event) => {
        event.preventDefault();
        void order.confirm();
      }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="font-semibold">
          Stake
        </label>
        <span className="text-compact text-muted">
          Balance{" "}
          <b className="font-medium text-subtle">
            {balance === null ? "—" : `${formatInt(balance)} Oz`}
          </b>
        </span>
      </div>

      <div className="flex min-h-18 items-center border border-line-strong bg-background focus-within:border-cyan">
        <button
          type="button"
          aria-label={`Lower stake by ${price} Oz`}
          disabled={busy || stake <= price}
          onClick={() => setStake(Math.max(price, stake - price))}
          className="h-12 w-11 shrink-0 text-title text-subtle disabled:text-disabled"
        >
          −
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 text-muted">
          <Image src={IMAGES.icons.ozCoins} alt="" width={20} height={20} className="shrink-0" />
          <input
            id={id}
            inputMode="numeric"
            autoComplete="off"
            value={String(stake)}
            disabled={busy}
            onChange={(event) => setStake(Number(event.target.value.replace(/\D/g, "")) || 0)}
            aria-describedby={`${id}-help${error ? ` ${id}-error` : ""}`}
            aria-invalid={Boolean(error)}
            className="ds-tabular w-full max-w-30 min-w-0 bg-transparent text-center text-3xl font-semibold text-foreground"
          />
          <span>Oz</span>
        </div>
        <button
          type="button"
          aria-label={`Raise stake by ${price} Oz`}
          disabled={busy || balance === null || stake + price > balance}
          onClick={() => setStake(stake + price)}
          className="h-12 w-11 shrink-0 text-title text-subtle disabled:text-disabled"
        >
          +
        </button>
      </div>

      <div role="group" aria-label="Quick stake in shares" className="flex gap-2">
        {presets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            disabled={busy || preset.value <= 0 || preset.value > quote.maxStake}
            aria-pressed={preset.value === stake}
            onClick={() => setStake(preset.value)}
            className={`${styles.cut} ${styles.preset} min-h-11 min-w-0 flex-1 px-1 text-compact font-semibold text-subtle aria-pressed:text-cyan disabled:text-disabled`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <dl className="my-1 grid gap-2.5">
        <div id={`${id}-help`} className="flex justify-between gap-2">
          <dt className="text-muted">Price per share</dt>
          <dd className="ds-tabular text-right font-medium">{price} Oz</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted">Shares</dt>
          <dd className="ds-tabular text-right font-medium">{formatInt(quote.shares)}</dd>
        </div>
        <div className="mt-1 flex items-baseline justify-between gap-2 border-t border-line-subtle pt-4">
          <dt className="text-subtle">Payout if correct</dt>
          <dd className="ds-tabular text-right text-headline leading-none font-bold text-cyan">
            {formatInt(quote.payout)} <small className="text-md">Oz</small>
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted">Profit if correct</dt>
          <dd className="ds-tabular text-right font-medium text-success">
            +{formatInt(quote.profit)} Oz
          </dd>
        </div>
      </dl>

      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-orange">
          {error}
        </p>
      ) : null}

      <Button
        type="submit"
        variant="tonal"
        size="lg"
        fullWidth
        disabled={balance === null || Boolean(quote.error) || phase === "placed"}
        pending={busy}
      >
        {busy ? "Confirming…" : phase === "placed" ? "Pick locked" : "Confirm pick"}
      </Button>
      <p className="text-center text-compact leading-body text-muted">
        {phase === "placed"
          ? "Pick saved. Adjust your stake to place another."
          : "Each winning share pays 100 Oz. Payout includes your stake."}
      </p>
    </form>
  );
}

/** The phone's bottom drawer, a modal dialog: Escape, the focus trap and stacking come from the browser. */
function OrderDrawer({
  market,
  outcome,
  order,
  onClose,
}: {
  market: Market;
  outcome: Outcome;
  order: Order;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useScrollLock();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  // A bet on its way can't be walked away from.
  const close = () => {
    if (order.phase !== "submitting") onClose();
  };

  return (
    <dialog
      ref={ref}
      aria-label="Buy pick"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className={styles.drawer}
    >
      <div className="grid max-h-[90dvh] gap-5 overflow-y-auto p-6 pb-[max(--spacing(6),env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-question font-semibold">Buy pick</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={close}
            className="grid size-9 place-items-center text-muted hover:text-foreground"
          >
            <CloseIcon size={18} />
          </button>
        </div>
        <p className="text-md leading-body text-subtle">{market.question}</p>
        <div className="flex items-baseline justify-between gap-3">
          <strong className="min-w-0 text-badge wrap-anywhere">{outcome.label}</strong>
          <span className="shrink-0 text-md text-cyan">{outcome.percent}% chance</span>
        </div>
        <OrderForm order={order} />
      </div>
    </dialog>
  );
}
