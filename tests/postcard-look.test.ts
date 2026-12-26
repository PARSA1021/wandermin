import { describe, expect, it } from "vitest";
import { CITIES } from "@/data";
import { composePostcard, buildPostcardContent } from "@/features/postcards/template";
import { getScene } from "@/features/postcards/scenes";
import { CARD_STYLES, lightAt, type Light } from "@/features/postcards/styles";
import { mailPath, readMail } from "@/features/mail/mail";
import { initialState, readState, reduce } from "@/store/state";
import { artKey } from "@/features/art/jobs";

const input = { cityId: "tokyo", fromId: "seoul", arrivedAt: Date.UTC(2026, 11, 26, 12, 14), focusMinutesAtArrival: 23, timeZone: "Asia/Tokyo" };
const px = (cityId: string, look = {}) => Buffer.from(composePostcard(buildPostcardContent({ ...input, cityId }), getScene(cityId)!, look).toRGBA()).toString("base64");

describe("postcard look", () => {
  it("takes its light from the local hour of landing", () => {
    expect(lightAt(input.arrivedAt, "Asia/Tokyo")).toBe("night"); // 21:14
    expect(lightAt(input.arrivedAt, "Europe/Paris")).toBe("day"); // 13:14
    expect(lightAt(Date.UTC(2026, 11, 26, 21), "Asia/Tokyo")).toBe("dawn");
    expect(lightAt(Date.UTC(2026, 11, 26, 9), "Asia/Tokyo")).toBe("golden");
    expect(buildPostcardContent(input).time).toBe("21:14");
  });
  it("draws every city in every light and style, each different and repeatable", () => {
    for (const c of CITIES) for (const light of ["dawn", "golden", "night"] as Light[]) expect(px(c.id, { light }).length, c.id).toBeGreaterThan(1000);
    const looks = [...CARD_STYLES.map((style) => ({ style })), { light: "night" as Light }, { light: "golden" as Light }, { foil: true }];
    expect(new Set(looks.map((l) => px("tokyo", l))).size).toBe(looks.length);
    expect(px("tokyo", { light: "night" })).toBe(px("tokyo", { light: "night" }));
    expect(new Set(looks.map((l) => artKey({ kind: "postcard", ...input, ...l }))).size).toBe(looks.length);
  });
  it("sends the style with the card, leaves classic links as they were and ignores nonsense", () => {
    const mail = { cityId: "tokyo", fromId: "seoul", arrivedAt: input.arrivedAt, focusMinutes: 23, name: "P", message: "hi" };
    const back = (path: string) => readMail("tokyo", path.split("#")[1]!);
    expect(back(mailPath({ ...mail, style: "poster" }))?.style).toBe("poster");
    expect(mailPath({ ...mail, style: "classic" })).toBe(mailPath(mail));
    const code = Buffer.from(JSON.stringify([1, "seoul", Math.floor(input.arrivedAt / 60000), 23, "P", "hi", 99])).toString("base64url");
    expect(readMail("tokyo", code)).toMatchObject({ message: "hi" });
    expect(readMail("tokyo", code)?.style).toBeUndefined();
  });
  it("keeps the style on its session, and unknown styles or covers fall back", () => {
    const ledger = [{ id: "a", completedAt: 1, focusedMs: 60000, kmPerMinute: 50 }];
    const s = reduce({ ...initialState(), ledger }, { type: "card-style", sessionId: "a", style: "airmail" });
    expect(s.ledger[0]!.cardStyle).toBe("airmail");
    const st = readState(JSON.stringify({ ...s, plan: { departureId: "seoul", stops: ["tokyo"] }, ledger: [{ ...ledger[0], cardStyle: "x" }], settings: { ...s.settings, passportCover: "constructor" } })).state;
    expect(st.ledger[0]!.cardStyle).toBeUndefined();
    expect(st.settings.passportCover).toBe("burgundy");
  });
});
