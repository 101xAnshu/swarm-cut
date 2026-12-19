import { SwarmCutApp } from "@/components/SwarmCutApp";
import { catalog } from "@/lib/catalog";

export default function Home() {
  return <SwarmCutApp catalog={catalog} />;
}
