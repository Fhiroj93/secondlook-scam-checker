import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signature } from "../src/engine";
import { findMatches, publicView, submitReport } from "../src/server/community";
import { followRedirects, headOnly, isPublicAddress } from "../src/server/safe-fetch";
import { SqliteStore } from "../src/server/store";

describe("community reports", () => {
  const msg = (amt: string, url: string) => `Congratulations! You won Rs ${amt}. Pay processing fee of Rs 499 to claim your prize at ${url} before midnight`;
  it("groups variants and counts each reporter once", async () => {
    const s = new SqliteStore(":memory:");
    const a = await submitReport(s, msg("50,000", "http://prize-a.top/x"), "r1");
    const b = await submitReport(s, msg("90,000", "http://prize-b.xyz/y"), "r2");
    expect(b.campaign.id).toBe(a.campaign.id);
    expect(b.campaign.reports).toBe(2);
    expect((await submitReport(s, msg("50,000", "http://prize-a.top/x"), "r1")).counted).toBe(false);
    const byDomain = await findMatches(s, [], ["d:prize-b.xyz"]);
    expect(byDomain[0].campaign.id).toBe(a.campaign.id);
    expect(await s.list(3, 10)).toHaveLength(0);
    await s.approve(a.campaign.id);
    expect(await s.list(3, 10)).toHaveLength(1);
    await s.remove(a.campaign.id);
    expect(await findMatches(s, signature(msg("1", "x")), ["d:prize-b.xyz"])).toHaveLength(0);
  });
  it("does not merge unrelated messages that share a big platform", async () => {
    const s = new SqliteStore(":memory:");
    const a = await submitReport(s, "Earn 5000 daily liking videos, join https://t.me/abc now", "r1");
    const b = await submitReport(s, "Your electricity will be cut tonight, message the officer https://t.me/xyz", "r2");
    expect(a.campaign.id).not.toBe(b.campaign.id);
  });
  it("publishes without clickable links or full phone numbers", async () => {
    const s = new SqliteStore(":memory:");
    const { campaign } = await submitReport(s, "Hi Priya, your parcel is held. Call 9876543210 or open http://post-x.top/a card 4111 1111 1111 1111", "r1");
    const v = JSON.stringify(publicView(campaign));
    for (const bad of ["Priya", "9876543210", "http://", "4111"]) expect(v).not.toContain(bad);
  });
});

describe("link following", () => {
  let srv: http.Server, base = "";
  beforeAll(async () => {
    srv = http.createServer((q, r) => { if (q.url === "/a") r.writeHead(302, { location: "/b" }).end(); else if (q.url === "/loop") r.writeHead(302, { location: "/loop" }).end(); else r.end("ok"); });
    await new Promise<void>((d) => srv.listen(0, "127.0.0.1", d));
    base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  });
  afterAll(() => { srv.close(); });
  it("follows hops and stops loops", async () => {
    expect((await followRedirects(base + "/a", 6, true)).hops.map((h) => h.status)).toEqual([302, 200]);
    expect((await followRedirects(base + "/loop", 4, true)).error).toMatch(/Too many/);
  });
  it("refuses private addresses, by number and by name", async () => {
    await expect(headOnly(base + "/a")).rejects.toThrow(/not public/);
    await expect(headOnly(base.replace("127.0.0.1", "localhost") + "/a")).rejects.toThrow(/not public/);
    for (const ip of ["10.0.0.1", "169.254.169.254", "::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "fd00::1", "100.64.0.1"]) expect(isPublicAddress(ip), ip).toBe(false);
    expect(isPublicAddress("8.8.8.8")).toBe(true);
  });
});
