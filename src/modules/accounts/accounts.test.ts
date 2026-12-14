import { describe, expect, it } from "vitest";
import { avatarFor, avatarIds, isAvatarId } from "./avatars";
import { normalizeEmail, parseIdentifier, validatePassword, validateSignUp } from "./credentials";
import { clientIpFrom, isLimited, isLoopback } from "./limits";

describe("avatars", () => {
  it("recognises only the ready-made set", () => {
    expect(isAvatarId("jasmine")).toBe(true);
    expect(isAvatarId("https://example.com/me.jpg")).toBe(false);
    expect(isAvatarId(null)).toBe(false);
  });

  it("keeps a chosen avatar and gives others a stable stand-in", () => {
    expect(avatarFor("moon", "user-1")).toBe("moon");
    const standIn = avatarFor(null, "user-1");
    expect(avatarIds).toContain(standIn);
    expect(avatarFor("not-an-avatar", "user-1")).toBe(standIn);
  });
});

describe("validatePassword", () => {
  it("asks for 8 to 128 characters and nothing else", () => {
    expect(validatePassword("short").ok).toBe(false);
    expect(validatePassword("eight ch").ok).toBe(true);
    expect(validatePassword("x".repeat(129))).toEqual({ ok: false, errors: ["passwordTooLong"] });
  });
});

describe("parseIdentifier", () => {
  it("reads an email when there is an @", () => {
    expect(parseIdentifier("  Amira@Example.TN ")).toEqual({ kind: "email", email: "amira@example.tn" });
    expect(parseIdentifier("amira@")).toBeNull();
  });

  it("reads a pseudonym otherwise", () => {
    expect(parseIdentifier("  Amira   B ")).toEqual({ kind: "pseudonym", pseudonym: "Amira B" });
    expect(parseIdentifier("ab")).toBeNull();
  });
});

describe("normalizeEmail", () => {
  it("lowercases and trims, and refuses non-addresses", () => {
    expect(normalizeEmail(" A@B.tn ")).toBe("a@b.tn");
    expect(normalizeEmail("a b@c.tn")).toBeNull();
  });
});

describe("validateSignUp", () => {
  const valid = { displayName: "Amira", email: "amira@example.tn", password: "long enough", avatar: "sun" };

  it("accepts a complete sign-up", () => {
    expect(validateSignUp(valid)).toEqual({
      ok: true,
      value: { displayName: "Amira", email: "amira@example.tn", password: "long enough", avatar: "sun" },
    });
  });

  it("reports every field problem at once", () => {
    const result = validateSignUp({ displayName: "a@b", email: "nope", password: "short", avatar: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.field)).toEqual(["displayName", "email", "password", "avatar"]);
    }
  });
});

describe("limits", () => {
  it("stops sign-in after 5 wrong passwords for one account", () => {
    expect(isLimited("signInFailure", { target: 4, ip: null })).toBe(false);
    expect(isLimited("signInFailure", { target: 5, ip: null })).toBe(true);
  });

  it("also limits one network address", () => {
    expect(isLimited("emailSent", { target: 0, ip: 9 })).toBe(false);
    expect(isLimited("emailSent", { target: 0, ip: 10 })).toBe(true);
  });

  it("takes the client from the first forwarded address", () => {
    expect(clientIpFrom("41.226.1.2, 10.0.0.1")).toBe("41.226.1.2");
    expect(clientIpFrom(null)).toBeNull();
    expect(isLoopback("::1")).toBe(true);
    expect(isLoopback("41.226.1.2")).toBe(false);
  });
});
