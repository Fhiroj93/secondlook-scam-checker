# SecondLook

**Check a suspicious message, link, email, phone number, screenshot or QR code before you tap, pay or reply.**

**[Check a message now](https://secondlook-scam-checker.vercel.app)**. Community reports are switched off on this public copy.

SecondLook shows people *why* something looks like a scam and what to do next. The check runs in the browser, needs no account or API key, and understands scams that global tools often miss: UPI collect requests, KYC threats, "digital arrest" calls, electricity disconnection texts, and messages in Hindi and Hinglish.

![The checker](docs/screenshot-1.png)
![A result](docs/screenshot-2.png)

## What it does

| | |
|---|---|
| **One box for everything** | Paste a message, link, raw email, number or UPI code. It works out what it is. |
| **Screenshots and QR codes** | Drop or paste a picture. QR codes are decoded and text is read on the device (English and Hindi). |
| **Explains itself** | Every warning quotes what triggered it, with a plain explanation. It never says "safe". |
| **Imitation links** | Finds brand names in the wrong place, swapped letters (`paypa1`, `rnicrosoft`), look-alike alphabets, hidden `@` addresses, app downloads and more. |
| **Email headers** | Checks sender identity results (DMARC, SPF, DKIM), reply-to tricks, links that lie and risky attachments. |
| **Link lookup** | Follows redirects without opening the page, checks the domain's age, and optionally asks Google Safe Browsing. |
| **Community reports** | Groups variants of the same script even when the link and amount change. |
| **Browser extension** | Warns on imitation websites. Right-click any text or link to check it. |
| **Share from WhatsApp** | Install it on Android and it appears in the share menu. |
| **AI explanation (optional)** | Explains the result in 16 languages, using your own Gemini, OpenAI-compatible or local Ollama model. |

## Run it

You need [Node.js](https://nodejs.org) 22.13 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. There is nothing to configure. To see the community page with data, run `npm run seed` while the app is running.

**Docker:** `docker compose up -d`

**Vercel:** import the repository. Checking messages works at once. Vercel has no permanent disk, so community reports stay off until you create a Supabase project, run [`supabase/schema.sql`](supabase/schema.sql), and set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

Optional keys are described in [`.env.example`](.env.example). Copy it to `.env.local`.

### Browser extension

```bash
npm run build:extension
```

Open `chrome://extensions`, switch on Developer mode, choose **Load unpacked** and pick `dist-extension`.

## Privacy

| Action | What leaves the device |
|---|---|
| Checking | A one-way fingerprint, plus links, phone numbers and UPI IDs found, to look for matching reports. Not the message. |
| Reading a screenshot | Nothing. The OCR engine is downloaded from jsDelivr the first time. |
| Link lookup | The link, to your server. The domain name goes to rdap.org, and the link to Google if you set a key. |
| Reporting | The message after names, cards, Aadhaar, PAN, codes and email addresses are removed. The person sees it first. |
| AI explanation | The same cleaned message, without phone numbers, to the provider you set up. |

Automatic removal can miss things, which is why people see the text before it is sent. IP addresses are not stored: they are turned into a salted hash used only to count different reporters. The extension checks addresses on the device and sends nothing.

## How a verdict is made

`src/engine` is plain TypeScript with no server code. Each rule adds a finding with a severity. Independent signs combine, and one critical sign is enough for the red result. Three outcomes exist: **Stop**, **Check first** and **No known warning signs**. There is no "safe" result, because missing warning signs prove nothing.

### Add a scam pattern

Open [`src/engine/rules.ts`](src/engine/rules.ts), copy a rule and give it examples:

```ts
{
  id: "text.parcel", severity: "high", scamType: "parcel",
  title: "A delivery problem that needs a click or a fee",
  detail: "Track parcels on the courier's own site.",
  any: [/parcel.{0,100}(held|on hold|failed)/i],
  examples: {
    match: ["Your parcel is on hold, pay the clearance charges"],
    ignore: ["Your parcel will arrive today"],
  },
}
```

`npm test` runs every rule against its own examples. Rules in more languages are the most useful contribution you can make. To add a company that scammers imitate, edit [`src/engine/brands.ts`](src/engine/brands.ts).

## Moderation

Reports become public after `MIN_REPORTS_TO_PUBLISH` different reporters. With `ADMIN_TOKEN` set:

```bash
curl -H "Authorization: Bearer $ADMIN_TOKEN" "localhost:3000/api/reports?pending=1"
curl -X PATCH  -H "Authorization: Bearer $ADMIN_TOKEN" -d '{"id":"..."}' localhost:3000/api/reports
curl -X DELETE -H "Authorization: Bearer $ADMIN_TOKEN" "localhost:3000/api/reports?id=..."
```

Without `TRUST_PROXY=true` behind a proxy, all visitors share one rate limit. Set it when you deploy behind nginx, Caddy or Cloudflare.

## Limits

- It recognises known techniques. A new or carefully written scam can pass.
- Text rules cover English, Hindi and Hinglish. Other languages rely on link and number checks.
- Community reports are unverified. Phone numbers are partly hidden in public for that reason.
- It is not affiliated with any police force, bank or government service, including Singapore's ScamShield.

## License

[MIT](LICENSE)
