import jsQR from "jsqr";

/** Reads a QR code if there is one, otherwise the text. Everything happens in the browser. */
export async function readImage(blob: Blob, onProgress: (percent: number) => void): Promise<{ text: string; via: "qr" | "ocr" }> {
  if (blob.size > 25e6) throw new Error("That picture is too large. Use one under 25 MB.");
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(blob); } catch { throw new Error("That file isn't a picture we can open. Try a PNG or JPG."); }
  for (const max of [1200, 600, 2400]) {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = new OffscreenCanvas(Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k)));
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0, c.width, c.height);
    const code = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    if (code?.data) return { text: code.data, via: "qr" };
    if (k === 1) break;
  }
  const { createWorker } = await import("tesseract.js");
  let worker: Awaited<ReturnType<typeof createWorker>>;
  try { worker = await createWorker(["eng", "hin"], undefined, { logger: (m) => { if (m.status === "recognizing text") onProgress(Math.round(m.progress * 100)); } }); }
  catch { throw new Error("The text reader couldn't load. Check your connection, or type the message in."); }
  try {
    const { data } = await worker.recognize(blob);
    const text = data.text.trim();
    if (text.length < 4) throw new Error("No text or QR code found. Try a sharper picture, or type the message in.");
    return { text, via: "ocr" };
  } finally { await worker.terminate(); }
}
