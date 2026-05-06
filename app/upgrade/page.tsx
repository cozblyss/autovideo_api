import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { UpgradeFlow } from "@/components/UpgradeFlow";

export const metadata = {
  title: "Upgrade — Employee X",
  description:
    "Upgrade your Employee X workforce. Pay the difference only — never the full price twice.",
};

export default function UpgradePage() {
  return (
    <main>
      <Header />
      <section className="border-b border-border/60 py-20 md:py-28">
        <div className="mx-auto max-w-3xl px-6">
          <p className="mb-3 text-xs font-medium uppercase tracking-[0.18em] text-accent">
            Upgrade
          </p>
          <h1 className="text-balance text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            Add to your workforce. Pay the difference only.
          </h1>
          <p className="mt-4 max-w-2xl text-pretty text-lg leading-relaxed text-muted">
            Enter the email address you used at checkout. We&apos;ll show you
            what you already own and what&apos;s available to add — at the
            difference price, never the full price twice.
          </p>
          <div className="mt-10">
            <UpgradeFlow />
          </div>
        </div>
      </section>
      <Footer />
    </main>
  );
}
