import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { ScamType } from "../engine";

export interface Campaign {
  id: string; scamType: ScamType; sample: string; signature: number[]; indicators: string[];
  reports: number; approved: boolean; firstSeen: string; lastSeen: string;
}
export interface NewCampaign { scamType: ScamType; sample: string; signature: number[]; indicators: string[]; keys: string[] }

export interface Store {
  findByKeys(keys: string[]): Promise<Campaign[]>;
  create(c: NewCampaign, reporter: string): Promise<Campaign>;
  /** Returns false when this reporter already reported the campaign. */
  addReport(id: string, reporter: string, keys: string[], indicators: string[]): Promise<boolean>;
  list(minReports: number, limit: number): Promise<Campaign[]>;
  listPending(minReports: number, limit: number): Promise<Campaign[]>;
  approve(id: string): Promise<void>;
  remove(id: string): Promise<void>;
}

const SCHEMA = `
create table if not exists campaigns (id text primary key, scam_type text not null, sample text not null, signature text not null,
  indicators text not null, reports integer not null default 1, approved integer not null default 0, first_seen text not null, last_seen text not null);
create table if not exists campaign_keys (key text not null, campaign_id text not null references campaigns(id) on delete cascade, primary key (key, campaign_id));
create table if not exists reports (campaign_id text not null references campaigns(id) on delete cascade, reporter text not null, created_at text not null, primary key (campaign_id, reporter));
create index if not exists campaigns_seen on campaigns(last_seen);`;

type Row = Record<string, unknown>;
const arr = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v ?? []);
const toCampaign = (r: Row): Campaign => ({
  id: r.id as string, scamType: r.scam_type as ScamType, sample: r.sample as string, signature: arr(r.signature), indicators: arr(r.indicators),
  reports: Number(r.reports), approved: !!r.approved, firstSeen: r.first_seen as string, lastSeen: r.last_seen as string,
});

export class SqliteStore implements Store {
  private db: DatabaseSync;
  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
    this.db = new DatabaseSync(path);
    this.db.exec("pragma journal_mode=wal; pragma foreign_keys=on; pragma busy_timeout=3000;" + SCHEMA);
  }
  async findByKeys(keys: string[]) {
    if (!keys.length) return [];
    const rows = this.db.prepare(`select * from campaigns where id in (select campaign_id from campaign_keys where key in (${keys.map(() => "?").join(",")})) order by reports desc limit 50`).all(...keys);
    return (rows as Row[]).map(toCampaign);
  }
  async create(c: NewCampaign, reporter: string) {
    const id = randomUUID(), now = new Date().toISOString();
    this.db.prepare("insert into campaigns values (?,?,?,?,?,1,0,?,?)").run(id, c.scamType, c.sample, JSON.stringify(c.signature), JSON.stringify(c.indicators), now, now);
    this.db.prepare("insert into reports values (?,?,?)").run(id, reporter, now);
    this.addKeys(id, c.keys);
    return (await this.get(id))!;
  }
  async addReport(id: string, reporter: string, keys: string[], indicators: string[]) {
    const now = new Date().toISOString();
    if (!this.db.prepare("insert or ignore into reports values (?,?,?)").run(id, reporter, now).changes) return false;
    const cur = await this.get(id);
    if (!cur) return false;
    this.db.prepare("update campaigns set reports=reports+1, last_seen=?, indicators=? where id=?").run(now, JSON.stringify([...new Set([...cur.indicators, ...indicators])].slice(0, 60)), id);
    this.addKeys(id, keys);
    return true;
  }
  async list(min: number, limit: number) {
    return (this.db.prepare("select * from campaigns where approved=1 or reports>=? order by last_seen desc limit ?").all(min, limit) as Row[]).map(toCampaign);
  }
  async listPending(min: number, limit: number) {
    return (this.db.prepare("select * from campaigns where approved=0 and reports<? order by last_seen desc limit ?").all(min, limit) as Row[]).map(toCampaign);
  }
  async approve(id: string) { this.db.prepare("update campaigns set approved=1 where id=?").run(id); }
  async remove(id: string) { this.db.prepare("delete from campaigns where id=?").run(id); }
  private async get(id: string) { const r = this.db.prepare("select * from campaigns where id=?").get(id) as Row | undefined; return r && toCampaign(r); }
  private addKeys(id: string, keys: string[]) { const s = this.db.prepare("insert or ignore into campaign_keys values (?,?)"); for (const k of keys) s.run(k, id); }
}

/** For hosts without a disk, such as Vercel. Run supabase/schema.sql first. */
export class SupabaseStore implements Store {
  constructor(private url: string, private key: string, private http: typeof fetch = fetch) {}
  private async call(path: string, init: RequestInit & { prefer?: string } = {}): Promise<Row[]> {
    const res = await this.http(`${this.url.replace(/\/$/, "")}/rest/v1/${path}`, {
      ...init, cache: "no-store",
      headers: { apikey: this.key, authorization: `Bearer ${this.key}`, "content-type": "application/json", prefer: init.prefer ?? "return=representation" },
    });
    if (!res.ok) throw new Error(`Supabase answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const text = await res.text();
    const v = text ? JSON.parse(text) : [];
    return Array.isArray(v) ? v : [v];
  }
  async findByKeys(keys: string[]) {
    if (!keys.length) return [];
    return (await this.call("rpc/find_campaigns", { method: "POST", body: JSON.stringify({ lookup: keys }) })).map(toCampaign);
  }
  async create(c: NewCampaign, reporter: string) {
    const [row] = await this.call("campaigns", { method: "POST", body: JSON.stringify({ scam_type: c.scamType, sample: c.sample, signature: c.signature, indicators: c.indicators }) });
    const id = row.id as string;
    await this.call("reports", { method: "POST", body: JSON.stringify({ campaign_id: id, reporter }) });
    await this.keys(id, c.keys);
    return toCampaign(row);
  }
  async addReport(id: string, reporter: string, keys: string[], indicators: string[]) {
    const [r] = await this.call("rpc/add_report", { method: "POST", body: JSON.stringify({ campaign: id, who: reporter, new_indicators: indicators }) });
    if (r as unknown === true) await this.keys(id, keys);
    return (r as unknown) === true;
  }
  async list(min: number, limit: number) { return (await this.call(`campaigns?or=(approved.is.true,reports.gte.${min})&order=last_seen.desc&limit=${limit}`)).map(toCampaign); }
  async listPending(min: number, limit: number) { return (await this.call(`campaigns?approved=is.false&reports=lt.${min}&order=last_seen.desc&limit=${limit}`)).map(toCampaign); }
  async approve(id: string) { await this.call(`campaigns?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ approved: true }) }); }
  async remove(id: string) { await this.call(`campaigns?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" }); }
  private async keys(id: string, keys: string[]) {
    if (keys.length) await this.call("campaign_keys?on_conflict=key,campaign_id", { method: "POST", prefer: "resolution=ignore-duplicates", body: JSON.stringify(keys.map((key) => ({ key, campaign_id: id }))) });
  }
}

/** Vercel deletes files after a while. Collecting reports there without a real database would quietly lose them. */
export const reportsOn = () => !process.env.VERCEL || !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

const g = globalThis as { __store?: Store };
export function store(): Store {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DATABASE_PATH } = process.env;
  return (g.__store ??= SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY ? new SupabaseStore(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) : new SqliteStore(resolve(/* turbopackIgnore: true */ process.cwd(), DATABASE_PATH || "data/reports.db")));
}
