import { describe, expect, it } from "vitest";
import { pickLocale } from "./config";

describe("pickLocale", () => {
  it("defaults to French", () => {
    expect(pickLocale(null)).toBe("fr");
    expect(pickLocale("ar-TN,ar;q=0.9")).toBe("fr");
  });

  it("honours quality order", () => {
    expect(pickLocale("en-GB,en;q=0.9,fr;q=0.8")).toBe("en");
    expect(pickLocale("ar;q=1,fr;q=0.5,en;q=0.9")).toBe("en");
  });
});
