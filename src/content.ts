import type { ScamType } from "./engine";

export const TYPE_NAMES: Record<ScamType, string> = {
  prize: "Prize and advance fee", job: "Fake job or task", "bank-kyc": "Bank and KYC", investment: "Investment", support: "Tech support",
  parcel: "Parcel and customs", arrest: "Fake police or \u201cdigital arrest\u201d", utility: "Utility disconnection", family: "Family emergency", loan: "Loan app",
  refund: "Fake refund", otp: "Code theft", payment: "Payment trick", "phishing-link": "Phishing link", malware: "Harmful app", blackmail: "Blackmail",
  "email-spoof": "Impersonated email", other: "Other",
};

export interface Lesson { type: ScamType; opening: string; trick: string; truth: string }
export const LESSONS: Lesson[] = [
  { type: "arrest", opening: "A video call from \u201cCBI\u201d or \u201ccustoms\u201d says your ID was used for a crime.", trick: "They keep you on camera for hours, forbid you from telling anyone, then ask you to transfer savings \u201cfor verification\u201d.", truth: "No police force arrests or questions people by video call. Hang up and tell someone." },
  { type: "job", opening: "A recruiter offers daily pay for liking videos or rating hotels.", trick: "You really are paid small amounts at first. Then a \u201cprepaid task\u201d needs your own deposit, and it grows each time.", truth: "A job pays you. The moment you pay to work or to withdraw, it's a scam." },
  { type: "bank-kyc", opening: "Your account will be blocked today unless you update KYC.", trick: "The link opens a copy of your bank's page, or an app that reads your SMS codes.", truth: "Banks don't ask for this by link. Open your bank app and look for a notice there." },
  { type: "payment", opening: "A buyer wants to pay you and sends a QR code to scan.", trick: "The code is a payment request. Entering your PIN sends money to them.", truth: "You never scan or enter a PIN to receive money." },
  { type: "investment", opening: "A stranger adds you to a group where everyone is making profits.", trick: "The group is staged and the trading app is fake. Your balance rises on screen, but withdrawals need more \u201ctax\u201d.", truth: "Guaranteed returns don't exist. Check the adviser's registration with your regulator." },
  { type: "family", opening: "\u201cHi mum, this is my new number.\u201d", trick: "After some chat there's an urgent bill. Some callers copy a voice with AI.", truth: "Call the old number, or ask a question only the real person can answer." },
  { type: "parcel", opening: "Your parcel is held because of an incomplete address.", trick: "A tiny redelivery fee collects your card details, which are used for bigger charges.", truth: "Use the tracking number on the courier's own website." },
  { type: "support", opening: "\u201cYour refund is ready, please install AnyDesk.\u201d", trick: "They see your screen, read your codes and move your money while you watch.", truth: "Never install screen-sharing apps for someone who contacted you." },
  { type: "blackmail", opening: "Someone threatens to send private pictures to your contacts.", trick: "Paying shows that you can be pressured, so the demands continue.", truth: "Don't pay. Save the evidence, block them and report it. You are the victim, not the one in trouble." },
];

export interface HelpLine { place: string; call?: string; text: string; href: string }
/** Official places to report fraud. Please include a source when you add one. */
export const HELP: HelpLine[] = [
  { place: "India", call: "1930", text: "National cybercrime helpline. Call at once if money has left your account.", href: "https://cybercrime.gov.in" },
  { place: "United States", text: "Federal Trade Commission", href: "https://reportfraud.ftc.gov" },
  { place: "United Kingdom", call: "159", text: "Connects you to your bank. Forward scam texts to 7726.", href: "https://stopthinkfraud.campaign.gov.uk" },
  { place: "Singapore", call: "1799", text: "Official ScamShield helpline", href: "https://www.scamshield.gov.sg" },
  { place: "Australia", text: "National Anti-Scam Centre", href: "https://www.scamwatch.gov.au" },
  { place: "Canada", text: "Canadian Anti-Fraud Centre", href: "https://antifraudcentre-centreantifraude.ca" },
];
