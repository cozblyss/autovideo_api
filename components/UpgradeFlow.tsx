"use client";

import { useState } from "react";

interface OwnedRow {
  id: string;
  name: string;
  priceLabel: string;
}

interface AvailableRow {
  id: string;
  name: string;
  priceLabel: string;
  differenceLabel: string;
}

interface LookupResponse {
  email: string;
  owned: OwnedRow[];
  available: AvailableRow[];
}

export function UpgradeFlow() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LookupResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [buyingId, setBuyingId] = useState<string | null>(null);

  async function onLookup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/upgrade-lookup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Lookup failed");
      setResult(json as LookupResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lookup failed");
    } finally {
      setLoading(false);
    }
  }

  async function onUpgrade(productId: string) {
    if (!result) return;
    setBuyingId(productId);
    setError(null);
    try {
      const res = await fetch("/api/upgrade-checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: result.email, productId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Checkout failed");
      window.location.href = json.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout failed");
      setBuyingId(null);
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={onLookup} className="card flex flex-col gap-3 p-5 md:flex-row">
        <label className="sr-only" htmlFor="upgrade-email">
          Order email
        </label>
        <input
          id="upgrade-email"
          type="email"
          required
          autoComplete="email"
          placeholder="The email you used at checkout"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="flex-1 rounded-lg border border-border bg-bg px-4 py-3 text-base text-white placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="btn-primary text-sm disabled:cursor-not-allowed disabled:opacity-70"
        >
          {loading ? "Looking up…" : "Find my upgrades"}
        </button>
      </form>

      {error ? (
        <p className="text-sm text-amber" role="alert">
          {error}
        </p>
      ) : null}

      {result ? (
        <div className="space-y-8">
          <div>
            <h2 className="text-sm font-medium uppercase tracking-[0.16em] text-muted">
              You already own
            </h2>
            {result.owned.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                We could not find any purchases under {result.email}. If you
                used a different email at checkout, try that one.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {result.owned.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-card/60 px-4 py-3 text-muted"
                  >
                    <span className="flex items-center gap-3">
                      <span
                        aria-hidden
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-muted/40 text-xs"
                      >
                        ✓
                      </span>
                      <span className="text-white/80">{p.name}</span>
                    </span>
                    <span className="text-sm">{p.priceLabel}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h2 className="text-sm font-medium uppercase tracking-[0.16em] text-accent">
              Available upgrades
            </h2>
            {result.available.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                You&apos;re fully kitted out. Nothing left to upgrade.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {result.available.map((opt) => (
                  <li
                    key={opt.id}
                    className="card flex flex-col items-start gap-3 p-5 md:flex-row md:items-center md:justify-between"
                  >
                    <div>
                      <p className="text-lg font-semibold text-white">
                        {opt.name}
                      </p>
                      <p className="text-sm text-muted">
                        Difference price · pay {opt.differenceLabel} instead
                        of {opt.priceLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUpgrade(opt.id)}
                      disabled={buyingId !== null}
                      className="btn-primary text-sm disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {buyingId === opt.id
                        ? "Redirecting…"
                        : `Upgrade for ${opt.differenceLabel}`}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
