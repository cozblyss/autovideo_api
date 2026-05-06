"use client";

import { useState } from "react";
import type { Product } from "@/lib/products";

interface ProductCardProps {
  product: Product;
  highlight?: boolean;
}

export function ProductCard({ product, highlight = false }: ProductCardProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onBuy() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Checkout failed");
      }
      const { url } = (await res.json()) as { url: string };
      window.location.href = url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout failed");
      setLoading(false);
    }
  }

  return (
    <div
      className={`card flex h-full flex-col p-6 transition-shadow ${
        highlight
          ? "border-accent/60 shadow-[0_0_36px_rgba(37,99,235,0.18)]"
          : "hover:border-accent/40"
      }`}
    >
      {highlight ? (
        <p className="mb-3 inline-flex w-fit items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-accent">
          Best value
        </p>
      ) : null}
      <h3 className="text-2xl font-semibold tracking-tight">{product.name}</h3>
      <p className="mt-3 text-4xl font-semibold tracking-tight">
        {product.priceLabel}
      </p>
      {product.savings ? (
        <p className="mt-1 text-sm font-medium text-amber">
          {product.savings}
        </p>
      ) : null}

      <button
        type="button"
        onClick={onBuy}
        disabled={loading}
        className="btn-primary mt-6 w-full text-sm disabled:cursor-not-allowed disabled:opacity-70"
      >
        {loading ? "Redirecting…" : "Buy Now"}
      </button>
      {error ? (
        <p className="mt-2 text-xs text-amber" role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="mt-4 flex w-full items-center justify-between rounded-lg border border-border bg-bg/40 px-4 py-3 text-left text-sm font-medium text-white/90 hover:border-accent/50"
      >
        <span>What does this agent do?</span>
        <span
          aria-hidden
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        >
          ▾
        </span>
      </button>
      {open ? (
        <p className="mt-3 text-sm leading-relaxed text-muted">
          {product.description}
        </p>
      ) : null}

      <div className="mt-6 inline-flex w-fit items-center gap-2 rounded-full border border-border bg-bg/40 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-amber">
        Includes Technical Support Agent — Free
      </div>

      {product.upgradeNote ? (
        <p className="mt-4 text-xs leading-relaxed text-muted">
          {product.upgradeNote}
        </p>
      ) : null}
    </div>
  );
}
