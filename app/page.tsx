import { FAQ } from "@/components/FAQ";
import { Footer } from "@/components/Footer";
import { Guarantee } from "@/components/Guarantee";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { PainPoints } from "@/components/PainPoints";
import { ProductCards } from "@/components/ProductCards";
import { Solution } from "@/components/Solution";

export default function HomePage() {
  return (
    <main>
      <Header />
      <Hero />
      <PainPoints />
      <Solution />
      <ProductCards />
      <Guarantee />
      <FAQ />
      <Footer />
    </main>
  );
}
