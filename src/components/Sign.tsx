import type { Level } from "@/engine";
/** Road-sign shapes carry the verdict, so it never depends on color alone. */
export default function Sign({ level, size = 132 }: { level: Level; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className={`sign sign-${level}`}>
      {level === "high" && (<><polygon points="36,2 84,2 118,36 118,84 84,118 36,118 2,84 2,36" fill="#b5121b" /><polygon points="38,8 82,8 112,38 112,82 82,112 38,112 8,82 8,38" fill="none" stroke="#fff" strokeWidth="4" /><rect x="26" y="51" width="68" height="18" rx="2" fill="#fff" /></>)}
      {level === "caution" && (<><polygon points="60,6 116,108 4,108" fill="#ffcd00" stroke="#ffcd00" strokeWidth="8" strokeLinejoin="round" /><polygon points="60,15 107,102 13,102" fill="none" stroke="#111827" strokeWidth="5" strokeLinejoin="round" /><rect x="54" y="42" width="12" height="32" rx="2" fill="#111827" /><circle cx="60" cy="87" r="7" fill="#111827" /></>)}
      {level === "none-found" && (<><rect x="4" y="4" width="112" height="112" rx="10" fill="#1d4f91" /><rect x="10" y="10" width="100" height="100" rx="6" fill="none" stroke="#fff" strokeWidth="4" /><circle cx="53" cy="53" r="20" fill="none" stroke="#fff" strokeWidth="9" /><path d="M68 68 L90 90" stroke="#fff" strokeWidth="11" strokeLinecap="round" /></>)}
    </svg>
  );
}
