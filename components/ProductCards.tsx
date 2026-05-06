import { PRODUCTS, PRODUCT_ORDER } from "@/lib/products";
import { ProductCard } from "./ProductCard";
import { Reveal } from "./Reveal";

export function ProductCards() {
  return (
    <section id="team" className="border-b border-border/60 py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal>
          <p className="mb-3 text-xs font-medium uppercase tracking-[0.18em] text-accent">
            The Team
          </p>
        </Reveal>
        <Reveal delay={80}>
          <h2 className="text-balance text-3xl font-semibold leading-tight tracking-tight md:text-5xl">
            Hire your AI workforce.
          </h2>
        </Reveal>
        <Reveal delay={140}>
          <p className="mt-4 max-w-2xl text-pretty text-lg leading-relaxed text-muted">
            Pick the agents that fit your business today. Add more anytime —
            you only ever pay the difference.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {PRODUCT_ORDER.map((id, i) => {
            const product = PRODUCTS[id];
            return (
              <Reveal key={id} delay={i * 80}>
                <ProductCard
                  product={product}
                  highlight={id === "founding_team"}
                />
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
