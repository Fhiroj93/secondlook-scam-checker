import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/overpass";
import "./globals.css";
import { APP_NAME, APP_TAGLINE, REPO_URL } from "@/config";

export const metadata: Metadata = { title: { default: `${APP_NAME}: ${APP_TAGLINE}`, template: `%s | ${APP_NAME}` }, description: "Paste a suspicious message, link, email, number or screenshot and see the warning signs. Free, open source and private." };
export const viewport: Viewport = { themeColor: "#00573f", width: "device-width", initialScale: 1 };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="gantry">
          <nav aria-label="Main">
            <Link href="/" className="brand">{APP_NAME}</Link>
            <Link href="/learn">How scams work</Link>
            <Link href="/reports">Reported scams</Link>
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer>
          <p>{APP_NAME} looks for known warning signs. It can miss new scams and can be wrong. It is an independent open source project, not a police or government service.</p>
          <p><a href={REPO_URL}>Source code</a></p>
        </footer>
      </body>
    </html>
  );
}
