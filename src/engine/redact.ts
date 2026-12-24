/**
 * Removes personal details before anything leaves the device. Links, UPI IDs and
 * the scammer's phone number are the useful part of a report, so they are kept
 * only when the caller asks for that.
 */
export function redact(text: string, opts: { keepIndicators?: boolean } = {}): string {
  const kept: string[] = [];
  const hold = (m: string) => `\uE000${kept.push(m) - 1}\uE001`;
  let s = text.replace(/https?:\/\/\S+|www\.\S+/gi, hold);
  if (opts.keepIndicators) s = s.replace(/(?<![\w.-])[\w.-]{2,64}@[a-z]{2,32}\b(?!\.)/gi, hold);
  s = s
    .replace(/(?<![\w.+-])[\w.+-]{1,64}@[\w-]+(?:\.[\w-]+)+/g, "[email]")
    .replace(/\b(?:\d[ -]?){15}\d\b/g, "[card number]")
    .replace(/\b[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}\b(?![ -]?\d)/g, "[Aadhaar number]")
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, "[PAN]")
    .replace(/\b(otp|code|pin|password|cvv)\b(\s*(?:is|:|-|=)?\s*)\d{3,8}\b/gi, "$1$2[code]")
    .replace(/\b\d{4,8}\b(?=\s+is\s+(?:your|the)\b)/gi, "[code]")
    .replace(/\b(a\/c|account|acct)\b(\s*(?:no\.?|number|:)?\s*)[xX*\d]{4,18}\b/gi, "$1$2[account]")
    .replace(/\b([Dd]ear|[Hh]i|[Hh]ello|[Hh]ey)\s+(?!Customer|User|Consumer|Sir|Madam|Friend|Winner|Mum|Mom|Dad)([A-Z][a-z]+)(\s+[A-Z][a-z]+)?/g, "$1 [name]");
  if (!opts.keepIndicators) s = s.replace(/(?<![\w])\+?\d[\d\s().-]{8,16}\d(?!\w)/g, "[phone]");
  return s.replace(/\uE000(\d+)\uE001/g, (_, i) => kept[+i]);
}
