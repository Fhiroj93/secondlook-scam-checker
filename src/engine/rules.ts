import type { ScamType, Severity } from "./types";

export interface TextRule {
  id: string;
  severity: Severity;
  scamType?: ScamType;
  title: string;
  detail: string;
  /** Any of these must match. */
  any: RegExp[];
  /** If given, at least one of these must match too, anywhere in the message. */
  also?: RegExp[];
  /** Skip the rule when any of these match. */
  unless?: RegExp[];
  /** Checked automatically by tests/rules.test.ts. Every rule needs both. */
  examples: { match: string[]; ignore: string[] };
}

const MONEY = String.raw`(?:₹|rs\.?|inr|\$|usd|£|€|eur|gbp)\s?\d[\d,.]*\s?(?:k|lakhs?|lacs?|crores?|cr|million|thousand)?`;
const PAY = /\b(pay|payment|send|transfer|deposit|remit|charges?|fee|fees|bhej(?:o|e|en|iye)|jama)\b|भुगतान|भेज|जमा|शुल्क/i;
const WARNING_NOT_TO = /\b(do not|don'?t|never|please avoid|will never|kabhi)\b.{0,30}\b(share|disclose|give|reveal|ask)/i;

/**
 * One rule per manipulation technique. To contribute, copy a rule, change the
 * patterns and give examples that should and should not trigger it.
 */
export const TEXT_RULES: TextRule[] = [
  {
    id: "text.prize", severity: "medium", scamType: "prize",
    title: "Claims you have won something",
    detail: "You can't win a lottery or draw you never entered.",
    any: [/\b(you(?:'ve| have)?|your (?:number|email|mobile)(?: has| was)?)\s+(?:been\s+)?(?:won|selected|chosen)\b.{0,60}\b(prize|lottery|reward|gift|cash|lucky|winner|iphone|voucher|₹|rs|\$|£)/i, /\b(lucky draw|lottery|kbc|jackpot)\b.{0,60}\b(win|won|winner|prize|claim|selected|jeet)/i, /\bcongratulations?\b.{0,40}\b(won|winner|prize|lottery)\b/i, /लॉटरी|इनाम.{0,20}जीत|लकी ड्रॉ/, /\b(lottery|inaam|lucky draw)\b.{0,30}\b(lagi|jeet|jeeta|nikli)\b/i],
    examples: { match: ["Congratulations! You won ₹50,000.", "Aapki 25 lakh ki lottery lagi hai", "Your number has been selected for a cash prize"], ignore: ["Congratulations on your graduation!", "Our team won the match yesterday"] },
  },
  {
    id: "text.advance-fee", severity: "critical", scamType: "prize",
    title: "Asks you to pay before you receive money",
    detail: "Real prizes, loans and refunds never need a fee first. This is the oldest scam pattern there is.",
    any: [/\b(processing|registration|release|clearance|activation|handling|verification|customs|gst|tax|insurance|security|token)\s*(fee|fees|charges?|deposit|amount|money)\b/i, /\bpay\b.{0,40}\bto\s+(claim|receive|release|unlock|withdraw|collect)\b/i, /प्रोसेसिंग फीस|रजिस्ट्रेशन शुल्क/],
    also: [/\b(prize|won|winner|lottery|reward|claim|loan|refund|job|salary|offer|parcel|withdraw|gift|selected|winnings|cashback)\b/i, /इनाम|लोन|नौकरी/],
    unless: [/\binvoice\b.{0,40}\battached\b/i],
    examples: { match: ["You won! Pay ₹499 processing fee to claim your prize", "Loan approved. Send registration charges to release the loan"], ignore: ["The registration fee for the marathon is ₹500", "Your processing is complete"] },
  },
  {
    id: "text.job", severity: "high", scamType: "job",
    title: "Easy money for little work",
    detail: "Liking videos, rating hotels or simple typing for high daily pay is a well-known trap. Small payouts come first, then they ask you to deposit.",
    any: [/\b(part[- ]?time|work from home|wfh|online|remote)\b.{0,40}\b(job|work|income|earning|task)s?\b.{0,120}(?:₹|rs\.?|inr|\$|£|earn|daily|per day)/i, /\b(like|subscribe|rate|review|follow)\b.{0,40}\b(youtube|videos?|channels?|hotels?|google maps|instagram|products?)\b.{0,80}\b(earn|paid|pay|income|₹|rs)/i, new RegExp(String.raw`\bearn(?:ing)?\b.{0,40}${MONEY}.{0,30}\b(daily|per day|a day|every day|/day|per week|weekly)`, "i"), /घर बैठे.{0,30}(कमा|काम)/, /\bghar baithe\b.{0,40}\b(kama|paise|kaam)/i],
    examples: { match: ["Part time job! Earn ₹3000 daily from your phone", "Like YouTube videos and earn 50 rs each", "Ghar baithe paise kamaye"], ignore: ["We are hiring a part-time barista, apply in store", "The remote team meets online on Monday"] },
  },
  {
    id: "text.job-fee", severity: "critical", scamType: "job",
    title: "A job that wants money from you",
    detail: "Genuine employers never charge for interviews, training, laptops or offer letters.",
    any: [/\b(job|offer letter|interview|hiring|recruit\w*|vacancy|joining|internship)\b.{0,160}\b(registration|security|training|refundable|laptop|document(?:ation)?|verification|uniform)\s*(fee|fees|charges?|deposit|amount)/i, /\b(prepaid|merchant|recharge|deposit)\s*task\b/i],
    examples: { match: ["Your job at Amazon is confirmed. Pay refundable registration fee of 1500", "Complete the prepaid task to withdraw"], ignore: ["Your interview is on Tuesday at 11", "Joining bonus will be paid with your first salary"] },
  },
  {
    id: "text.kyc", severity: "high", scamType: "bank-kyc",
    title: "Threatens to block your account unless you update details",
    detail: "Banks don't suspend accounts by SMS or WhatsApp link. Open your banking app or call the number on your card.",
    any: [/\b(kyc|pan|pan card|aadhaa?r|account|a\/c|card|net ?banking|yono|wallet|sim|debit card|credit card)\b.{0,80}\b(suspend\w*|block\w*|deactivat\w*|expir\w*|frozen|freeze|clos(?:ed|ure)|restricted|limited|terminate\w*|band)\b/i, /\b(suspend\w*|block\w*|deactivat\w*|expir\w*|frozen|restricted|locked)\b.{0,60}\b(kyc|account|card|wallet|sim|netbanking|access)\b/i, /(खाता|केवाईसी|कार्ड).{0,40}(बंद|ब्लॉक|निलंबित)/],
    also: [/\b(update|verify|click|link|call|complete|confirm|submit|login|log in|contact|immediately|today|tap|re-?activate)\b|https?:|www\./i, /अपडेट|क्लिक|तुरंत|कॉल/],
    unless: [/\bif (?:this was )?not (?:done by )?you\b/i],
    examples: { match: ["Dear customer your SBI account will be blocked today. Update KYC here http://x.co", "आपका खाता बंद हो जाएगा, तुरंत अपडेट करें", "Your account has been limited. Verify now"], ignore: ["Your account statement for March is ready in the app", "I blocked him on my account lol"] },
  },
  {
    id: "text.credentials", severity: "critical", scamType: "otp",
    title: "Asks for a secret code or password",
    detail: "Anyone who asks for your OTP, PIN, CVV or password is trying to get into your account, whoever they say they are.",
    any: [/\b(send|share|tell|give|provide|forward|enter|reply with|confirm|read out|batao|bataiye|bhejo)\b.{0,40}\b(otp|one[- ]time (?:password|code|pin)|upi ?pin|atm ?pin|mpin|cvv|password|passcode|verification code|6[- ]digit code|seed phrase|recovery phrase|private key)\b/i, /\b(otp|upi ?pin|cvv|verification code)\b.{0,25}\b(batao|bataiye|bhejo|bhej do|share karo|send me|to me)\b/i, /ओटीपी.{0,20}(बता|भेज)/],
    unless: [WARNING_NOT_TO, /\bto (?:complete|authori[sz]e|proceed with) (?:your|the) (?:login|transaction|purchase)\b/i],
    examples: { match: ["Please share the OTP you received", "Sir OTP batao jaldi", "Enter your 12-word seed phrase to continue"], ignore: ["123456 is your OTP. Do not share it with anyone.", "Never share your UPI PIN", "You can reset your password in settings"] },
  },
  {
    id: "text.receive-pin", severity: "critical", scamType: "payment",
    title: "Says you must scan or enter a PIN to receive money",
    detail: "On UPI you only enter a PIN or scan a code to pay. Receiving money needs nothing from you.",
    any: [/\b(scan|enter|approve|accept|upi pin)\b.{0,60}\b(to\s+)?(receive|get|credit|claim)\b.{0,40}(?:₹|\b(?:money|payment|amount|refund|cashback|rs|funds))/i, /\b(receive|get)\b.{0,30}\b(money|payment|refund|cashback)\b.{0,50}\b(scan|enter|approve|accept)\b.{0,30}\b(qr|code|pin|request)\b/i],
    examples: { match: ["Scan this QR code to receive ₹5000", "Accept the request to get your refund amount", "To receive payment please enter your UPI PIN"], ignore: ["Scan the QR to pay for parking", "You will receive the parcel tomorrow"] },
  },
  {
    id: "text.investment", severity: "high", scamType: "investment",
    title: "Promises guaranteed or unreal returns",
    detail: "No honest investment is guaranteed. Fake dashboards show profits that you can never withdraw.",
    any: [/\b(guaranteed|assured|fixed|risk[- ]?free|100%|sure[- ]?shot)\s+(\w+\s+)?(returns?|profits?|income|gains?|tips?)\b/i, /\b(double|triple|2x|3x|5x|10x)\b.{0,25}\b(your )?(money|investment|capital|deposit|amount|bitcoin|crypto)\b/i, /\b\d{1,3}\s?%\s?(daily|per day|weekly|per week|monthly|per month)?\s*(returns?|profits?)\b.{0,60}\b(join|invest|deposit|group|telegram|whatsapp|guarantee\w*|daily|weekly)/i, /\b(ipo|stock|trading|crypto|forex)\b.{0,60}\b(vip|premium|institutional|insider)\b.{0,30}\b(group|account|tips?|channel)/i, /पैसा दोगुना|गारंटीड रिटर्न/],
    examples: { match: ["Guaranteed returns of 30% every month", "Double your money in 7 days", "Join our stock trading VIP group"], ignore: ["Mutual fund investments are subject to market risks", "The index returned 12% last year"] },
  },
  {
    id: "text.arrest", severity: "critical", scamType: "arrest",
    title: "Threatens arrest or legal action",
    detail: "Police, courts, customs and tax offices don't arrest anyone over a call, video or message, and never settle a case by transfer. \"Digital arrest\" does not exist in law.",
    any: [/\bdigital arrest\b/i, /\b(cbi|ed|police|customs|narcotics|ncb|trai|cyber ?crime|court|income tax|irs|hmrc|interpol|supreme court)\b.{0,120}\b(arrest\w*|warrant|legal action|fir|case (?:registered|filed)|money laundering|illegal|jail|prosecut\w*|summons)\b/i, /\b(arrest warrant|fir)\b.{0,60}\b(your name|against you|registered)\b/i, /डिजिटल अरेस्ट|गिरफ्तार/],
    also: [/\b(you|your|aap|aapke|aapka)\b/i, /आप/],
    unless: [/\b(news|reported|according to|yesterday|minister)\b/i],
    examples: { match: ["This is CBI. A case registered against you for money laundering", "You are under digital arrest. Stay on the video call", "IRS: legal action will be taken against you"], ignore: ["Police arrested two men yesterday, according to news reports", "The court is closed on Friday"] },
  },
  {
    id: "text.parcel", severity: "high", scamType: "parcel",
    title: "A delivery problem that needs a click or a fee",
    detail: "Track parcels on the courier's own site with the number from your order.",
    any: [/\b(parcel|package|courier|shipment|delivery|consignment)\b.{0,100}\b(held|on hold|stuck|failed|unable|incomplete|could ?n[o']t|cannot|suspended|seized|returned|undeliver\w*|wrong address|update (?:your )?address)\b/i],
    also: [/https?:|www\.|\b(click|link|pay|fee|charges?|confirm|update|call|within|press)\b/i],
    examples: { match: ["Your parcel is on hold due to incomplete address. Update here: http://ind-post.top", "Package held at customs, pay clearance charges"], ignore: ["Your parcel will arrive today between 2 and 4 pm", "Delivery failed is what the test log says"] },
  },
  {
    id: "text.utility", severity: "high", scamType: "utility",
    title: "Threatens to cut your service tonight",
    detail: "Electricity, gas and phone companies give written notice and take payment in their own app or office.",
    any: [/\b(electricity|power|gas|water|broadband|connection|bijli)\b.{0,80}\b(disconnect\w*|cut ?off|cut|deactivat\w*|band|kat)\b.{0,100}\b(tonight|today|within|immediately|call|contact|officer|aaj)\b/i, /बिजली.{0,40}(कट|काट|बंद)/],
    examples: { match: ["Dear consumer your electricity will be disconnected tonight at 9.30 pm. Call officer", "बिजली कनेक्शन आज रात कट जाएगा"], ignore: ["Power cut scheduled in Sector 5 for maintenance on Sunday", "How do I disconnect the gas stove?"] },
  },
  {
    id: "text.family", severity: "high", scamType: "family",
    title: "Someone you know, on a new number, needing money",
    detail: "Call the person on the number you already have. Voices and photos can be faked.",
    any: [/\b(hi|hello|hey)?\s*(mum|mom|mummy|dad|papa|grandma|uncle|aunty|bhai)\b.{0,80}\b(new number|lost my phone|phone (?:is )?(?:broken|broke)|different number|changed my number)\b/i, /\b(new number|friend'?s phone|borrowed phone)\b.{0,160}\b(send|transfer|urgent\w*|emergency|money|hospital|accident)\b/i, /\b(stuck|stranded|hospital|accident|emergency)\b.{0,80}\b(send|transfer)\b.{0,40}\b(money|₹|rs|\$|£|amount)/i],
    examples: { match: ["Hi mum, I lost my phone, this is my new number", "I am in hospital, emergency, please send money"], ignore: ["Mum, I'll be home by eight", "Save my new number please"] },
  },
  {
    id: "text.support", severity: "high", scamType: "support",
    title: "Fake technical support or remote access",
    detail: "Remote-access apps let a stranger see your screen and your codes. Microsoft, Apple and banks never call about viruses.",
    any: [/\b(anydesk|teamviewer|quick ?support|rustdesk|ultraviewer|airdroid|screen ?share|remote access)\b/i, /\b(virus|infected|hacked|malware|compromised)\b.{0,100}\b(call|contact|toll[- ]?free|helpline|support|technician)\b/i],
    also: [/\b(install|download|call|support|help|refund|bank|customer care|access|code|toll)\b/i],
    examples: { match: ["Please install AnyDesk so our support team can process the refund", "Your computer is infected! Call toll-free 1800"], ignore: ["We compared remote desktop software last week", "My computer had a virus once"] },
  },
  {
    id: "text.refund", severity: "medium", scamType: "refund",
    title: "Unexpected refund or tax rebate",
    detail: "Refunds go back to the way you paid, automatically. You don't need to claim them through a link.",
    any: [/\b(refund|rebate|cashback|tax return|compensation)\b.{0,80}\b(click|claim|verify|submit|link|fill|collect)\b/i, /\b(click|claim)\b.{0,50}\b(refund|rebate|cashback)\b/i],
    examples: { match: ["Your income tax refund of ₹15,490 is approved. Click to claim", "Claim your cashback now"], ignore: ["Your refund has been credited to your card", "We don't offer a refund on sale items"] },
  },
  {
    id: "text.loan", severity: "medium", scamType: "loan",
    title: "Instant loan with no checks",
    detail: "Unlicensed loan apps copy your contacts and photos, then harass you. Check that the lender is registered with your regulator.",
    any: [/\b(instant|pre-?approved|guaranteed|quick|urgent)\s+(personal\s+)?loans?\b.{0,100}\b(no (?:documents?|cibil|credit check|income proof)|without|approved|click|apply|low interest|minutes)/i, /\bloan\b.{0,50}\b(no|without)\b.{0,15}\b(cibil|documents?|credit check|verification)/i],
    examples: { match: ["Instant loan up to 5 lakh without documents", "Personal loan, no CIBIL check"], ignore: ["Your home loan EMI is due on the 5th", "I need to visit the bank about a loan"] },
  },
  {
    id: "text.blackmail", severity: "high", scamType: "blackmail",
    title: "Threatens to expose you unless you pay",
    detail: "Don't pay and don't reply: paying leads to more demands. Keep the evidence and report it. You are not in trouble.",
    any: [/\b(leak|expose|publish|viral|send (?:it |this )?to (?:all )?your (?:contacts|family|friends))\b.{0,140}\b(pay|bitcoin|btc|transfer|money|unless|otherwise)\b/i, /\b(recorded|webcam|private (?:video|photos?))\b.{0,140}\b(bitcoin|btc|pay|transfer|₹|\$)/i],
    examples: { match: ["I recorded you through your webcam. Pay 500 dollars in bitcoin", "I will leak the video unless you pay"], ignore: ["The webcam recorded the meeting", "Our recipe went viral"] },
  },
  {
    id: "text.app-install", severity: "high", scamType: "malware",
    title: "Pushes an app from outside the app store",
    detail: "An APK file sent in chat can read your SMS codes and empty your account.",
    any: [/\b[\w-]+\.apk\b/i, /\b(install|download)\b.{0,40}\b(apk|app)\b.{0,40}\b(link|below|attached|here)\b/i],
    unless: [/\b(play ?store|app store|play\.google\.com|apps\.apple\.com)\b/i],
    examples: { match: ["Install RTO_Challan.apk to pay the fine", "Download the app from link below"], ignore: ["Download the app from the Play Store link here", "I like this app"] },
  },
  {
    id: "text.gift-card", severity: "critical", scamType: "payment",
    title: "Wants payment by gift card or crypto",
    detail: "These payments can't be reversed or traced, which is why scammers ask for them.",
    any: [/\b(buy|purchase|send|pay)\b.{0,50}\b(gift ?cards?|google play cards?|itunes cards?|steam cards?|amazon cards?)\b.{0,80}\b(code|photo|picture|scratch|send|urgent|boss|client)/i, /\b(pay|payment|send|deposit)\b.{0,40}\b(bitcoin|btc|usdt|crypto|ethereum)\b.{0,60}\b(wallet|address|to this|only)\b/i],
    examples: { match: ["Please buy 5 Amazon gift cards and send me the codes, urgent", "Send USDT to this wallet address"], ignore: ["I got her a gift card for her birthday", "Bitcoin fell 3% today"] },
  },
  {
    id: "text.urgency", severity: "low",
    title: "Rushes you",
    detail: "Pressure is meant to stop you from thinking or asking someone. A genuine matter can wait ten minutes.",
    any: [/\b(immediately|urgent(?:ly)?|act now|right now|within \d+ (?:minutes?|mins?|hours?|hrs?)|expires? (?:today|tonight|soon)|last (?:chance|warning|date today)|final (?:notice|warning)|hurry|turant|jaldi|(?:blocked|disconnected|closed|suspended|deactivated|cut) (?:today|tonight)|today only|limited time)\b/i, /तुरंत|जल्दी|अंतिम चेतावनी/],
    examples: { match: ["Act now! Expires today", "Reply within 30 minutes", "तुरंत कॉल करें"], ignore: ["See you tomorrow", "Take your time"] },
  },
  {
    id: "text.secrecy", severity: "high",
    title: "Tells you to keep it secret",
    detail: "Scammers isolate people from anyone who would stop them. Talk to someone you trust before doing anything.",
    any: [/\b(do(?: not|n'?t)|never)\s+(tell|inform|discuss|mention)\b.{0,40}\b(anyone|anybody|family|bank|police|staff|wife|husband|parents|others)\b/i, /\bkeep (?:this|it) (?:secret|confidential|between us)\b/i, /\bkisi ko (?:mat|nahi) bata/i, /किसी को (मत|नहीं) बता/],
    examples: { match: ["Do not tell anyone about this transfer", "Kisi ko mat batana", "Keep this confidential"], ignore: ["Don't tell me the ending!", "Confidential waste goes in the blue bin"] },
  },
  {
    id: "text.payment-request", severity: "low", scamType: "payment",
    title: "Asks for money",
    detail: "Confirm any payment by calling the person or company on a number you already trust.",
    any: [new RegExp(String.raw`\b(pay|send|transfer|deposit)\b.{0,30}${MONEY}`, "i"), /\b(pay|send|transfer)\b.{0,40}\b(upi|paytm|phonepe|gpay|google pay|bank account|western union)\b/i, /पैसे भेज/],
    examples: { match: ["Please pay ₹499 now", "Send via UPI to this id"], ignore: ["I paid already", "Payment methods are listed on our site"] },
  },
  {
    id: "text.move-chat", severity: "low",
    title: "Moves you to WhatsApp or Telegram",
    detail: "Unknown recruiters and advisers do this to get away from platforms that would ban them.",
    any: [/\b(contact|join|message|add|text|chat|reach)\b.{0,40}\b(whatsapp|telegram)\b/i, /\b(?:wa\.me|t\.me|chat\.whatsapp\.com)\/\S+/i],
    examples: { match: ["Contact HR on WhatsApp", "Join t.me/earnfast"], ignore: ["Call me when you land"] },
  },
  {
    id: "text.generic-greeting", severity: "info",
    title: "Doesn't use your name",
    detail: "Your bank knows your name. Bulk messages start with \"Dear customer\". On its own this means little.",
    any: [/\bdear\s+(customer|user|consumer|sir\/?madam|account holder|valued customer|winner|friend|client)\b/i, /प्रिय ग्राहक/],
    examples: { match: ["Dear customer, update now"], ignore: ["Dear Priya, thanks for the flowers"] },
  },
];

export const asksForPayment = (text: string) => PAY.test(text);
