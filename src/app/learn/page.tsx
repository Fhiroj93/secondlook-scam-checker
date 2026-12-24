import type { Metadata } from "next";
import Help from "@/components/Help";
import { LESSONS, TYPE_NAMES } from "@/content";
export const metadata: Metadata = { title: "How scams work" };
export default function Learn() {
  return (
    <>
      <section className="page-head"><h1>The stories change. The tricks don&rsquo;t.</h1><p>Every scam here follows the same route: surprise you, rush you, isolate you, then ask for money or a code. If you feel hurried, that is the sign to stop.</p></section>
      <section className="lessons">
        {LESSONS.map((l) => (
          <article key={l.type}><h2>{TYPE_NAMES[l.type]}</h2><dl><dt>It starts with</dt><dd>{l.opening}</dd><dt>Then</dt><dd>{l.trick}</dd><dt>Remember</dt><dd className="truth">{l.truth}</dd></dl></article>
        ))}
      </section>
      <Help />
    </>
  );
}
