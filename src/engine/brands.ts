export interface Brand {
  name: string;
  /** Words that identify the brand inside a hostname. Keep them at least 4 characters long. */
  tokens: string[];
  /** Registrable domains the brand really uses. */
  domains: string[];
}

/** Add brands that are commonly impersonated. Every entry needs its real domains. */
export const BRANDS: Brand[] = [
  { name: "State Bank of India", tokens: ["onlinesbi", "sbiyono", "statebank"], domains: ["sbi.co.in", "onlinesbi.sbi", "sbi.bank.in", "statebankofindia.com", "sbicard.com", "onlinesbi.com"] },
  { name: "HDFC Bank", tokens: ["hdfc", "hdfcbank"], domains: ["hdfcbank.com", "hdfc.bank.in", "hdfcfund.com", "hdfclife.com", "hdfcergo.com", "hdfcsec.com", "hdfc.com"] },
  { name: "ICICI Bank", tokens: ["icici", "icicibank"], domains: ["icicibank.com", "icici.bank.in", "icicidirect.com", "icicilombard.com", "iciciprulife.com"] },
  { name: "Axis Bank", tokens: ["axisbank"], domains: ["axisbank.com", "axis.bank.in", "axisbank.co.in"] },
  { name: "Kotak Mahindra Bank", tokens: ["kotak"], domains: ["kotak.com", "kotak.bank.in", "kotaksecurities.com"] },
  { name: "Punjab National Bank", tokens: ["pnbindia"], domains: ["pnbindia.in", "netpnb.com", "pnb.bank.in"] },
  { name: "Paytm", tokens: ["paytm"], domains: ["paytm.com", "paytm.in", "paytmbank.com", "paytmmoney.com"] },
  { name: "PhonePe", tokens: ["phonepe"], domains: ["phonepe.com"] },
  { name: "Aadhaar / UIDAI", tokens: ["uidai", "aadhaar", "aadhar"], domains: ["uidai.gov.in"] },
  { name: "Income Tax Department", tokens: ["incometax"], domains: ["incometax.gov.in", "incometaxindia.gov.in"] },
  { name: "India Post", tokens: ["indiapost"], domains: ["indiapost.gov.in", "ippbonline.com", "ippb.bank.in"] },
  { name: "IRCTC", tokens: ["irctc"], domains: ["irctc.co.in", "irctctourism.com", "irctc.com"] },
  { name: "Parivahan", tokens: ["parivahan", "echallan"], domains: ["parivahan.gov.in"] },
  { name: "Jio", tokens: ["reliancejio", "myjio"], domains: ["jio.com"] },
  { name: "Airtel", tokens: ["airtel"], domains: ["airtel.in", "airtel.com"] },
  { name: "Flipkart", tokens: ["flipkart"], domains: ["flipkart.com", "flipkart.net", "fkrt.it"] },
  { name: "Amazon", tokens: ["amazon"], domains: ["amazon.com", "amazon.in", "amazon.co.uk", "amazon.de", "amazon.fr", "amazon.ca", "amazon.com.au", "amazon.co.jp", "amazon.es", "amazon.it", "amazon.sg", "amazon.ae", "amazonaws.com", "amazon.jobs", "aboutamazon.com", "amazonpay.in"] },
  { name: "PayPal", tokens: ["paypal"], domains: ["paypal.com", "paypal.me", "paypalobjects.com"] },
  { name: "Google", tokens: ["google", "gmail"], domains: ["google.com", "gmail.com", "google.co.in", "google.co.uk", "googleapis.com", "google.dev", "googleblog.com", "withgoogle.com", "googleusercontent.com", "goo.gl", "googlesource.com", "googlemail.com"] },
  { name: "Microsoft", tokens: ["microsoft", "office365", "outlook"], domains: ["microsoft.com", "office.com", "outlook.com", "live.com", "microsoftonline.com", "office365.com", "sharepoint.com", "microsoft365.com"] },
  { name: "Apple", tokens: ["apple", "icloud"], domains: ["apple.com", "icloud.com", "apple.news", "me.com"] },
  { name: "Netflix", tokens: ["netflix"], domains: ["netflix.com", "nflxext.com"] },
  { name: "Facebook", tokens: ["facebook"], domains: ["facebook.com", "fb.com", "facebookmail.com", "fb.me", "meta.com"] },
  { name: "Instagram", tokens: ["instagram"], domains: ["instagram.com", "ig.me"] },
  { name: "WhatsApp", tokens: ["whatsapp"], domains: ["whatsapp.com", "whatsapp.net", "wa.me"] },
  { name: "Telegram", tokens: ["telegram"], domains: ["telegram.org", "t.me", "telegram.me"] },
  { name: "LinkedIn", tokens: ["linkedin"], domains: ["linkedin.com", "lnkd.in"] },
  { name: "FedEx", tokens: ["fedex"], domains: ["fedex.com"] },
  { name: "DHL", tokens: ["dhlexpress", "dhl-"], domains: ["dhl.com", "dhl.de", "dhl.in"] },
  { name: "USPS", tokens: ["usps"], domains: ["usps.com"] },
  { name: "Royal Mail", tokens: ["royalmail"], domains: ["royalmail.com"] },
  { name: "HMRC", tokens: ["hmrc"], domains: ["hmrc.gov.uk", "www.gov.uk"] },
  { name: "HSBC", tokens: ["hsbc"], domains: ["hsbc.com", "hsbc.co.uk", "hsbc.co.in", "hsbc.com.hk"] },
  { name: "Chase", tokens: ["chasebank"], domains: ["chase.com", "jpmorganchase.com"] },
  { name: "Wells Fargo", tokens: ["wellsfargo"], domains: ["wellsfargo.com"] },
  { name: "Bank of America", tokens: ["bankofamerica"], domains: ["bankofamerica.com", "bofa.com"] },
  { name: "Coinbase", tokens: ["coinbase"], domains: ["coinbase.com"] },
  { name: "Binance", tokens: ["binance"], domains: ["binance.com", "binance.us"] },
  { name: "MetaMask", tokens: ["metamask"], domains: ["metamask.io"] },
];
