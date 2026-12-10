import { describe, expect, it } from "vitest";
import { isEmailIdentifier, normalizeUsername, validateUsername } from "@/lib/auth/usernames";

describe("owner usernames", () => {
  it("normalizes names before the case-insensitive database check", () => {
    expect(normalizeUsername("  Rashid.Press_1 ")).toBe("rashid.press_1");
    expect(validateUsername("Rashid.Press_1").error).toBeNull();
  });

  it("accepts only 3 to 30 safe ASCII characters", () => {
    expect(validateUsername("ab").error).toBeTruthy();
    expect(validateUsername("owner name").error).toBeTruthy();
    expect(validateUsername("owner!").error).toBeTruthy();
    expect(validateUsername("a".repeat(31)).error).toBeTruthy();
    expect(validateUsername("owner-1").error).toBeNull();
  });

  it("keeps email and username identifiers separate", () => {
    expect(isEmailIdentifier("owner@example.com")).toBe(true);
    expect(isEmailIdentifier("owner-1")).toBe(false);
  });
});
