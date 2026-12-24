// Fills a local instance with sample reports so you can see the community page. Start the app first.
const base = process.argv[2] || "http://localhost:3000";
const samples = [
  ["Dear consumer, your electricity power will be disconnected tonight at 9:30 pm because your previous bill was not updated. Call our officer 9000000001 immediately", 5],
  ["Congratulations! You won Rs 50,000 in the lucky draw. Pay Rs 499 processing fee to claim your prize http://sample-prize.top/win before midnight", 4],
  ["Part time job offer: like YouTube videos and earn Rs 3000 daily from home. Contact HR on Telegram today http://sample-tasks.xyz", 3],
];
for (const [text, n] of samples) for (let i = 0; i < n; i++) {
  const r = await fetch(`${base}/api/reports`, { method: "POST", headers: { "content-type": "application/json", "user-agent": `seed-${i}` }, body: JSON.stringify({ text }) });
  if (r.status === 429) { console.log("Rate limited, waiting a minute"); await new Promise((d) => setTimeout(d, 61_000)); i--; } else console.log(r.status, await r.text());
}
