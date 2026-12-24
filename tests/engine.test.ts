import { describe, expect, it } from "vitest";
import { bandKeys, detectKind, extractIndicators, redact, scan, signature, similarity } from "../src/engine";
import { analyzeUrl, decodePunycode } from "../src/engine/url";

const urlIds = (u: string) => analyzeUrl(u).findings.map((f) => f.id);

describe("verdicts on realistic messages", () => {
  const bad = [
    "Congratulations! You won ₹50,000. Pay ₹499 processing fee to claim your prize. Click here http://claim-prize.top",
    "Dear Customer, your SBI YONO account will be blocked today. Please update your PAN immediately http://sbi-kyc-update.xyz/login",
    "Dear consumer, your electricity power will be disconnected tonight at 9:30 pm because your previous month bill was not updated. Please call our electricity officer 9876543210",
    "Hi, I'm Riya from HR. Part time job, like YouTube videos and earn ₹5000 per day. Contact on Telegram t.me/hr_riya",
    "Sir OTP batao jaldi warna account block ho jayega",
    "Scan this QR code to receive your payment of Rs 5000",
    "USPS: your package is on hold due to an incomplete address. Update at https://usps-redelivery.top/x",
  ];
  for (const m of bad) it("high: " + m.slice(0, 40), () => expect(scan(m).level).toBe("high"));

  const fine = [
    "123456 is your OTP for login to HDFC Bank NetBanking. Do not share this with anyone. If not done by you, call 18002026161.",
    "Hey, are we still on for dinner at 8? I'll bring dessert.",
    "Rs.2,340.00 debited from A/c XX1234 on 12-03-26 to SWIGGY. Avl bal Rs.10,220.10",
    "Your Amazon order has been shipped and will arrive on Tuesday. Track it in the app: https://www.amazon.in/orders",
    "Meeting moved to 3pm. Slides: https://docs.google.com/presentation/d/abc",
    "Your electricity bill of ₹1,240 is due on 14 March. Pay in the app.",
  ];
  for (const m of fine) it("not high: " + m.slice(0, 40), () => expect(scan(m).level).not.toBe("high"));
  it("says nothing found, never safe", () => {
    const r = scan("Hey, are we still on for dinner at 8?");
    expect(r.level).toBe("none-found");
    expect(r.nextSteps.join(" ")).toMatch(/not proof/);
  });
});

describe("links", () => {
  it("accepts the real sites", () => {
    for (const u of ["https://www.hdfcbank.com/login", "https://accounts.google.com/signin", "https://www.amazon.in/dp/x", "https://en.wikipedia.org/wiki/Phishing", "https://github.com/a/b", "https://retail.onlinesbi.sbi/login"])
      expect(analyzeUrl(u).findings.filter((f) => f.severity !== "info"), u).toEqual([]);
  });
  it("catches imitation", () => {
    expect(urlIds("https://hdfcbank.com.verify-user.xyz/login")).toContain("url.brand-sub");
    expect(urlIds("https://paypa1.com")).toContain("url.brand-lookalike");
    expect(urlIds("https://rnicrosoft.com")).toContain("url.brand-lookalike");
    expect(urlIds("https://netfllx.com")).toContain("url.brand-lookalike");
    expect(urlIds("https://amazon-rewards.shop")).toContain("url.brand-exact");
    expect(urlIds("https://www.xn--80ak6aa92e.com")).toContain("url.brand-lookalike");
  });
  it("does not accuse look-alike words", () => {
    for (const u of ["https://pineapple.com", "https://grapple.org", "https://outlookindia.com/news"]) expect(urlIds(u).filter((i) => i === "url.brand-lookalike"), u).toEqual([]);
  });
  it("catches tricks", () => {
    expect(urlIds("https://google.com@evil.example/")).toContain("url.userinfo");
    expect(urlIds("http://192.168.4.7/login")).toContain("url.ip");
    expect(urlIds("https://bit.ly/3abc")).toContain("url.shortener");
    expect(urlIds("https://files.example.com/rto-challan.apk")).toContain("url.download");
    expect(urlIds("javascript:alert(1)")).toContain("url.scheme");
  });
  it("decodes punycode", () => expect(decodePunycode("xn--mnchen-3ya")).toBe("münchen"));
});

describe("email", () => {
  const mail = `Return-Path: <x@mailer.ru>
Authentication-Results: mx.example.com; spf=fail; dkim=none; dmarc=fail
From: "PayPal Support" <service@pay-alerts.ru>
Reply-To: help.desk@gmail.com
To: you@example.com
Subject: =?utf-8?B?WW91ciBhY2NvdW50IGlzIGxpbWl0ZWQ=?=
Content-Type: text/html

<p>Your account has been limited. Verify now: <a href="https://pay-alerts.ru/x">https://www.paypal.com/login</a></p>`;
  it("reads headers and links", () => {
    expect(detectKind(mail)).toBe("email");
    const r = scan(mail);
    expect(r.level).toBe("high");
    expect(r.findings.map((f) => f.id)).toEqual(expect.arrayContaining(["email.display-spoof", "email.reply-to", "email.dmarc", "email.link-mismatch", "text.kyc"]));
  });
  it("passes an ordinary email", () => {
    const r = scan("From: Asha <asha@example.org>\nTo: me@example.com\nSubject: Lunch\nAuthentication-Results: mx; spf=pass; dkim=pass; dmarc=pass\n\nLunch on Friday?");
    expect(r.level).toBe("none-found");
  });
  it("decodes multipart bodies", () => {
    const r = scan('From: a@b.com\nSubject: x\nContent-Type: multipart/alternative; boundary="zz"\n\n--zz\nContent-Type: text/plain\nContent-Transfer-Encoding: base64\n\n' + btoa("Please share the OTP you received") + "\n--zz--");
    expect(r.findings.map((f) => f.id)).toContain("text.credentials");
  });
});

describe("payments and phones", () => {
  it("explains UPI direction", () => {
    const r = scan("upi://pay?pa=refund.desk@ybl&pn=Refund%20Department&am=4999");
    expect(r.kind).toBe("payment");
    expect(r.level).toBe("high");
  });
  it("treats an ordinary shop QR as caution only", () => expect(scan("upi://pay?pa=anitastores@okaxis&pn=Anita%20Stores").level).toBe("caution"));
  it("recognises phones", () => {
    expect(detectKind("+91 98765 43210")).toBe("phone");
    expect(scan("98765 43210").indicators.phones).toEqual(["+919876543210"]);
    expect(scan("+84 912 345 678").findings.map((f) => f.id)).toContain("phone.abroad");
  });
});

describe("privacy and clustering", () => {
  it("redacts personal details", () => {
    const out = redact("Hi Priya Sharma, card 4111 1111 1111 1111, Aadhaar 2345 6789 0123, PAN ABCDE1234F, mail p@x.com, call +91 98765 43210, OTP is 445566");
    for (const s of ["Priya", "4111", "2345 6789", "ABCDE1234F", "p@x.com", "98765", "445566"]) expect(out).not.toContain(s);
  });
  it("keeps scam indicators in a report", () => expect(redact("Pay to win@ybl or call 9876543210, http://x.top/1234567890123456", { keepIndicators: true })).toBe("Pay to win@ybl or call 9876543210, http://x.top/1234567890123456"));
  it("groups variants of one script", () => {
    const a = signature("Congratulations! You won ₹50,000. Pay ₹499 processing fee to claim your prize at http://a.top/1 before midnight");
    const b = signature("Congratulations! You won Rs 75,000. Pay Rs 999 processing fee to claim your prize at http://b.xyz/q before midnight today");
    const c = signature("Your electricity connection will be disconnected tonight, please contact the officer on this number");
    expect(similarity(a, b)).toBeGreaterThan(0.5);
    expect(similarity(a, c)).toBeLessThan(0.2);
    expect(bandKeys(a).some((k) => bandKeys(b).includes(k))).toBe(true);
  });
  it("extracts indicators", () => {
    const i = extractIndicators("Pay win@ybl or mail a@b.com, visit claim-now.top/x and call 98765-43210");
    expect(i).toMatchObject({ upiIds: ["win@ybl"], emails: ["a@b.com"], domains: ["claim-now.top"], phones: ["+919876543210"] });
  });
  it("survives hostile input quickly", () => {
    const t = Date.now();
    scan("a".repeat(200_000)); scan("pay ".repeat(50_000)); scan("part time ".repeat(20_000));
    expect(Date.now() - t).toBeLessThan(3000);
  });
});
