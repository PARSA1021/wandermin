import { describe, expect, it } from "vitest";
import { CITIES, getCity } from "@/data";
import { MAIL_TEXT_MAX, cleanLine, mailId, mailPath, readMail, type Mail } from "@/features/mail/mail";
import { cityCode } from "@/features/mail/compact";
import { optionsForMinutes } from "@/features/travel/next";
import { backupDue, initialState, readState, reduce, type AppState } from "@/store/state";

const mail: Mail = { cityId: "tokyo", fromId: "seoul", arrivedAt: Date.UTC(2026, 11, 21, 5, 49), focusMinutes: 23, name: "민수", message: "야경이 예뻐 🗼 <b>힘내</b>" };
const open = (path: string) => { const [p, h] = path.split("#"); return readMail(p!.replace("/card/", ""), `#${h}`); };
const code = (body: unknown) => Buffer.from(JSON.stringify(body)).toString("base64url");

describe("a postcard sent as a link", () => {
  it("arrives as it was written, in any language", () => expect(open(mailPath(mail))).toEqual(mail));
  it("keeps the words out of everything a server sees", () => {
    const [seenByServer] = mailPath(mail).split("#");
    expect(seenByServer).toBe("/card/tokyo");
  });
  it("stays short enough for chat apps at full length", () => {
    expect(mailPath({ ...mail, name: "가".repeat(20), message: "가".repeat(80) }).length).toBeLessThan(600);
  });
  it("cuts long text without breaking an emoji, and drops control and direction characters", () => {
    expect([...cleanLine("🗼".repeat(200), MAIL_TEXT_MAX)]).toHaveLength(MAIL_TEXT_MAX);
    expect(cleanLine("a\u202Eb\n\nc", 20)).toBe("a b c");
  });
  it.each([
    ["empty", ""], ["not base64", "%%%"], ["not json", Buffer.from("hello").toString("base64url")], ["too long", "A".repeat(5000)],
    ["unknown version", code([9, "seoul", 29_000_000, 1, "", ""])], ["unknown city", code([1, "atlantis", 29_000_000, 1, "", ""])],
    ["impossible date", code([1, "seoul", 1e300, 1, "", ""])], ["no minutes", code([1, "seoul", 29_000_000, null, "", ""])], ["object", code({ a: 1 })],
  ])("refuses a damaged link: %s", (_, hash) => expect(readMail("tokyo", hash)).toBeNull());
});

it("a saved route with a flight that no longer exists is cut there instead of breaking the app", () => {
  const s = { ...initialState(), plan: { departureId: "seoul", stops: ["busan", "tokyo", "osaka"] } };
  expect(readState(JSON.stringify(s))).toMatchObject({ lost: true, state: { plan: { stops: ["busan"] } } });
});

describe("short links", () => {
  const pass = { boardedAt: mail.arrivedAt - 23 * 60_000, kmPerMinute: 46.5, seq: 3, crew: true };
  const old = (m: Mail) => mailId(m).split("#")[1]!;
  it("use only letters and digits and are far shorter than before", () => {
    const m = { ...mail, message: "부산 야경 보니까 네 생각이 났어. 다음 달에 같이 오자!", to: "지은", pass };
    const now = mailPath(m).split("#")[1]!;
    expect(now).toMatch(/^[0-9A-Za-z]+$/);
    expect(now.length).toBeLessThan(old(m).length * 0.6);
  });
  it("read back every kind of text", () => {
    for (const message of ["", "가각힣 ㅋㅋㅠ", "こんにちは、東京！", "Ça va? 🗼👨‍👩‍👧", "~!@#$%^&*()", "힣".repeat(80)]) expect(open(mailPath({ ...mail, message, pass }))).toEqual({ ...mail, message, pass });
  });
  it("still open links sent before, as the same card", () => {
    const m = { ...mail, to: "지은", pass, style: "poster" as const };
    const before = readMail("tokyo", old(m))!, after = open(mailPath(m))!;
    expect(before).toEqual(after);
    expect(mailId(before)).toBe(mailId(after));
  });
  it("notice a missing end or a changed letter", () => {
    const c = mailPath(mail).split("#")[1]!;
    for (let n = 1; n < c.length; n++) expect(readMail("tokyo", c.slice(0, n))).toBeNull();
    expect(readMail("tokyo", c.slice(0, -1) + (c.endsWith("a") ? "b" : "a"))).toBeNull();
  });
  it("give each city its own code, put the preview language in the path, and survive an impossible number", () => {
    expect(new Set(CITIES.map((c) => cityCode(c.id))).size).toBe(CITIES.length);
    expect(mailPath({ ...mail, pass: { ...pass, kmPerMinute: Infinity } })).toMatch(/#W/);
    expect(mailPath(mail, "en")).toMatch(/^\/card\/tokyo\/en#2/);
  });
});

describe("a postcard written to someone", () => {
  it("carries the name they are called by, alone or with a style and a ticket", () => {
    const pass = { boardedAt: mail.arrivedAt - 23 * 60_000, kmPerMinute: 50, seq: 1, crew: false };
    for (const extra of [{}, { style: "poster" as const }, { pass }]) expect(open(mailPath({ ...mail, ...extra, to: "지은" }))).toEqual({ ...mail, ...extra, to: "지은" });
    expect(mailPath({ ...mail, to: " " })).toBe(mailPath(mail)); // links made before stay the same
  });
  it("is chosen before flying, remembered after sending, newest first and without repeats", () => {
    let s = reduce(initialState(), { type: "write-to", name: " 지은 " });
    expect(s.replyTo).toEqual({ name: "지은", write: true });
    expect(readState(JSON.stringify(s)).state.replyTo).toEqual(s.replyTo);
    expect(reduce(s, { type: "write-to", name: " " }).replyTo).toBeNull();
    for (const name of ["지은", "민수", "지은", ""]) s = reduce(s, { type: "sent-to", name });
    expect([s.pals, s.replyTo]).toEqual([["지은", "민수"], null]);
  });
});

describe("box of received postcards", () => {
  it("keeps one copy however often the link is opened, and can remove it", () => {
    let s = reduce(initialState(), { type: "keep-mail", mail, now: 1 });
    s = reduce(s, { type: "keep-mail", mail, now: 2 });
    expect(s.inbox).toHaveLength(1);
    expect(reduce(s, { type: "drop-mail", id: mailId(mail) }).inbox).toEqual([]);
  });
  it("survives a reload and drops entries that aren't postcards", () => {
    const s = reduce(initialState(), { type: "keep-mail", mail, now: 1 });
    const { state } = readState(JSON.stringify({ ...s, inbox: [...s.inbox, null, { cityId: "atlantis" }, 3] }));
    expect(state.inbox).toEqual(s.inbox);
  });
  it("opens saves made before postcards could be sent", () => {
    const old: Partial<AppState> = initialState();
    delete old.inbox; delete old.replyTo; delete old.backup;
    const { state, lost } = readState(JSON.stringify(old));
    expect(lost).toBe(false);
    expect([state.inbox, state.replyTo, state.backup.sessions, state.settings.penName]).toEqual([[], null, 0, ""]);
  });
});

describe("log line and backup reminder", () => {
  const ledger = Array.from({ length: 15 }, (_, i) => ({ id: `s${i}`, completedAt: i + 1, focusedMs: 60_000, kmPerMinute: 50 }));
  const now = Date.UTC(2026, 11, 21);
  it("keeps what the user finished with its session", () => {
    const s = reduce({ ...initialState(), ledger }, { type: "log", sessionId: "s3", text: "버그 고침" });
    expect(s.ledger.map((x) => x.log).filter(Boolean)).toEqual(["버그 고침"]);
  });
  it("reminds after enough flights, not again until more are flown or the snooze ends", () => {
    const s: AppState = { ...initialState(), ledger };
    expect(backupDue({ ...s, ledger: ledger.slice(1) }, now)).toBe(false);
    expect(backupDue(s, now)).toBe(true);
    expect(backupDue(reduce(s, { type: "backup-saved", now }), now)).toBe(false);
    const later = reduce(s, { type: "backup-snooze", now });
    expect(backupDue(later, now + 13 * 86_400_000)).toBe(false);
    expect(backupDue(later, now + 14 * 86_400_000)).toBe(true);
  });
});

describe("cities for the time you have", () => {
  it("fits the chosen minutes from any city when the network has such a flight", () => {
    const list = optionsForMinutes("seoul", new Set(["seoul"]), new Set(["KR"]), 25, 50);
    expect(list).toHaveLength(4);
    expect(list[0]!.fits).toBe(true);
    for (const o of list.filter((x) => x.fits)) { expect(o.minutes).toBeGreaterThanOrEqual(22); expect(o.minutes).toBeLessThanOrEqual(35); }
  });
  it("prefers a longer flight over one that would cut the session short", () => {
    for (const c of CITIES) for (const m of [15, 25, 45, 60, 90]) {
      const list = optionsForMinutes(c.id, new Set([c.id]), new Set([getCity(c.id).countryCode]), m, 50, 2);
      expect(list.length, c.id).toBe(2);
      expect(list[0]!.minutes, `${c.id} ${m}`).toBeGreaterThanOrEqual(m * 0.85);
    }
  });
  it("offers visited cities again only when nothing new is left", () => {
    const all = new Set(CITIES.map((c) => c.id));
    expect(optionsForMinutes("seoul", all, new Set(), 25, 50)).toHaveLength(4);
    const last = CITIES.at(-1)!.id;
    all.delete(last);
    expect(optionsForMinutes("seoul", all, new Set(), 25, 50)[0]!.cityId).toBe(last);
  });
});
