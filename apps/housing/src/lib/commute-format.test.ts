import { describe, expect, it } from "vitest";

import { formatWeekday9amCommute } from "./commute-format";

describe("formatWeekday9amCommute", () => {
  it("converts ranges into a single peak-weighted weekday 9am estimate", () => {
    expect(formatWeekday9amCommute("7–35 min")).toBe("~25 min (9h)");
    expect(formatWeekday9amCommute("11-25 min")).toBe("~20 min (9h)");
    expect(formatWeekday9amCommute("6–15 min")).toBe("~12 min (9h)");
    expect(formatWeekday9amCommute("5–10 min")).toBe("~8 min (9h)");
  });

  it("keeps single-minute labels as-is and handles fallbacks", () => {
    expect(formatWeekday9amCommute("15 min")).toBe("15 min");
    expect(formatWeekday9amCommute(null, 22)).toBe("~22 min (9h)");
    expect(formatWeekday9amCommute(null, null)).toBeNull();
  });
});
