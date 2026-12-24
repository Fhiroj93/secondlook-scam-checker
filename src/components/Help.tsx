import { HELP } from "@/content";
export default function Help() {
  return (
    <section className="help" aria-labelledby="help-h">
      <h2 id="help-h">Already paid or shared a code?</h2>
      <p>Call your bank first and ask them to stop the payment. The first hour matters most. Then report it.</p>
      <ul>
        {HELP.map((h) => (
          <li key={h.place}><strong>{h.place}</strong><span>{h.call && <a className="call" href={`tel:${h.call}`}>{h.call}</a>}{h.text}</span><a href={h.href} rel="noreferrer">{new URL(h.href).hostname.replace("www.", "")}</a></li>
        ))}
      </ul>
    </section>
  );
}
