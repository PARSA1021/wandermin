import { describe, expect, it } from "vitest";
import { checkDigit, mrzLines, mrzName, passportNumber } from "@/features/passport/mrz";

describe("AIRMIND passport data page", () => {
  it("uses the ICAO 7-3-1 check digit", () => {
    // ICAO 9303 specimen: document number L898902C3 → 6, birth date 740812 → 2
    expect(checkDigit("L898902C3")).toBe("6");
    expect(checkDigit("740812")).toBe("2");
  });
  it("puts any pen name on the machine lines, falling back to TRAVELLER for other scripts", () => {
    expect(mrzName("Parsa")).toBe("PARSA<<TRAVELLER");
    expect(mrzName("Mina Kim")).toBe("KIM<<MINA");
    expect(mrzName("문성민")).toBe("AIRMIND<<TRAVELLER");
    expect(mrzName("José")).toBe("JOSE<<TRAVELLER");
  });
  it("makes two 44-character lines with the fictional issuer", () => {
    const [a, b] = mrzLines({ penName: "Parsa", number: passportNumber("x"), issued: "2026-12-26", expires: "2036-12-25" });
    expect(a).toHaveLength(44);
    expect(b).toHaveLength(44);
    expect(a.startsWith("P<AMDPARSA<<")).toBe(true);
    expect(b).toMatch(/^AM\d{7}\d/);
    expect(mrzLines({ penName: "", number: "AM0000001", issued: "2026-01-01", expires: "2036-01-01", crew: true })[0].startsWith("PCAMD")).toBe(true);
  });
  it("keeps the passport number stable", () => {
    expect(passportNumber("seoul|1")).toBe(passportNumber("seoul|1"));
    expect(passportNumber("seoul|1")).toMatch(/^AM\d{7}$/);
  });
});
