import { accentVar, feedbackVar } from "@/styles";

import { marketTimestamp, type Market, type Tag } from "../adapters";

const KIND: Record<Market["kind"], string> = {
  match: "MATCH",
  future: "FUTURE",
  event: "EVENT",
};

const STATUS: Record<Tag, { label: string; tone: string }> = {
  open: { label: "OPEN", tone: accentVar("gold") },
  live: { label: "LIVE", tone: feedbackVar("danger") },
  unresolved: { label: "UNRESOLVED", tone: accentVar("orange") },
  settled: { label: "SETTLED", tone: feedbackVar("success") },
  void: { label: "VOID", tone: "var(--ds-color-text-muted)" },
};

/** League, type and status over the question, then volume and close time. */
export function MarketHeader({ market, trading }: { market: Market; trading: boolean }) {
  const status = STATUS[market.tag];
  // A match's question already names both sides.
  const context = market.kind === "match" ? "" : market.context;
  return (
    <header className="mb-7 grid gap-5">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-1.5 text-compact font-semibold tracking-label text-muted min-[30rem]:gap-2.5">
          <span>{market.league}</span>
          <span className="text-line-strong">/</span>
          <span>{KIND[market.kind]}</span>
          <span className="inline-flex items-center gap-1.5" style={{ color: status.tone }}>
            <i aria-hidden className="size-1.5 rounded-pill bg-current" />
            {status.label}
          </span>
        </p>
        <h1 className="my-2 text-title leading-tight font-bold text-balance wrap-anywhere min-[30rem]:font-display min-[30rem]:text-[clamp(var(--ds-text-xl),2.2vw,var(--ds-text-headline))]">
          {market.question}
        </h1>
        {context ? <p className="text-md leading-body text-muted">{context}</p> : null}
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted">
        <span className="inline-flex items-center gap-1.5">
          <i aria-hidden className="text-question text-cyan not-italic">
            ↗
          </i>
          <b className="font-medium text-subtle">{market.volume}</b> volume
        </span>
        <span className="inline-flex items-center gap-1.5">
          {trading ? "Closes" : "Closed"}
          <time dateTime={market.closeTime} className="font-medium text-subtle">
            {marketTimestamp(market.closeTime)}
          </time>
        </span>
      </div>
    </header>
  );
}
