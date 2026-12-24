export type Severity = "info" | "low" | "medium" | "high" | "critical";

export type ScamType =
  | "prize" | "job" | "bank-kyc" | "investment" | "support" | "parcel" | "arrest"
  | "utility" | "family" | "loan" | "refund" | "otp" | "payment" | "phishing-link"
  | "malware" | "blackmail" | "email-spoof" | "other";

export interface Finding {
  /** Stable rule id, e.g. "text.advance-fee". */
  id: string;
  severity: Severity;
  title: string;
  /** Why this matters, in plain language. */
  detail: string;
  /** The exact piece of input that triggered the finding. */
  evidence?: string;
  scamType?: ScamType;
}

/**
 * There is deliberately no "safe" level. The absence of known warning signs
 * is not proof that something is genuine.
 */
export type Level = "high" | "caution" | "none-found";

export interface Indicators {
  urls: string[];
  domains: string[];
  phones: string[];
  upiIds: string[];
  emails: string[];
}

export interface ScanResult {
  level: Level;
  /** 0 to 1. Combined strength of the evidence, not a probability of fraud. */
  strength: number;
  findings: Finding[];
  scamType?: ScamType;
  indicators: Indicators;
  nextSteps: string[];
  kind: InputKind;
}

export type InputKind = "message" | "url" | "email" | "phone" | "payment";
