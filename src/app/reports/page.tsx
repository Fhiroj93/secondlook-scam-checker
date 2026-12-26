import type { Metadata } from "next";
import { TYPE_NAMES } from "@/content";
import { minReports, publicView } from "@/server/community";
import { reportsOn, store } from "@/server/store";
export const metadata: Metadata = { title: "Reported scams" };
export const dynamic = "force-dynamic";
export default async function Reports() {
  let list: ReturnType<typeof publicView>[] = [];
  if (!reportsOn()) return <section className="page-head"><h1>Reported scams</h1><p>Community reports aren&rsquo;t switched on for this site yet. Checking messages works without them. If a message asked you for money in India, report it at <a href="https://cybercrime.gov.in">cybercrime.gov.in</a> or call 1930.</p></section>;
  let failed = false;
  try { list = (await store().list(minReports(), 60)).map(publicView); } catch (e) { console.error(e); failed = true; }
  return (
    <>
      <section className="page-head"><h1>Scams people are seeing now</h1><p>Similar messages are grouped, even when the link or amount changes. A group appears here once {minReports()} different people report it or a moderator approves it. These are public reports, not verified facts.</p></section>
      {failed && <p className="empty">Reports can&rsquo;t be loaded right now. Checking messages still works.</p>}
      {!failed && !list.length && <p className="empty">No published reports yet. Check a suspicious message on the home page, then choose &ldquo;Report this scam&rdquo;.</p>}
      <ul className="campaigns">
        {list.map((c) => (
          <li key={c.id}><div className="count"><strong>{c.reports}</strong> {c.reports === 1 ? "report" : "reports"}</div><div><h2>{TYPE_NAMES[c.scamType]}</h2><blockquote className="original">{c.sample}</blockquote>{c.indicators.length > 0 && <p>Seen with {c.indicators.map((i) => <code key={i}>{i}</code>)}</p>}<p className="fine">Last seen {new Date(c.lastSeen).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p></div></li>
        ))}
      </ul>
    </>
  );
}
