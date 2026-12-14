import { describe, expect, it } from "vitest";
import { validatePseudonym } from "./pseudonym";

describe("validatePseudonym", () => {
  it("accepts letters in any script and collapses spaces", () => {
    expect(validatePseudonym("  Amira   B. ")).toEqual({ ok: true, value: "Amira B." });
    expect(validatePseudonym("أميرة")).toEqual({ ok: true, value: "أميرة" });
  });

  it("enforces the length limits", () => {
    expect(validatePseudonym("ab")).toEqual({ ok: false, errors: ["tooShort"] });
    expect(validatePseudonym("a".repeat(31))).toEqual({ ok: false, errors: ["tooLong"] });
  });

  it("rejects emails and symbols", () => {
    expect(validatePseudonym("amira@mail.tn")).toEqual({ ok: false, errors: ["looksLikeEmail"] });
    expect(validatePseudonym("amira<script>")).toEqual({ ok: false, errors: ["invalidCharacters"] });
  });
});
