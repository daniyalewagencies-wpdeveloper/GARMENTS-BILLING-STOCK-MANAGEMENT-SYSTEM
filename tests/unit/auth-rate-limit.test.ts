import { describe, expect, it } from "vitest";
import { allowAuthAttempt } from "@/lib/auth/rate-limit";

describe("authentication request limits", () => {
  it("allows only the configured number of attempts during a window", () => {
    expect(allowAuthAttempt("test-login", 2, 60_000, 10_000)).toBe(true);
    expect(allowAuthAttempt("test-login", 2, 60_000, 10_001)).toBe(true);
    expect(allowAuthAttempt("test-login", 2, 60_000, 10_002)).toBe(false);
    expect(allowAuthAttempt("test-login", 2, 60_000, 70_000)).toBe(true);
  });

  it("keeps separate keys isolated", () => {
    expect(allowAuthAttempt("test-login-a", 1, 60_000, 20_000)).toBe(true);
    expect(allowAuthAttempt("test-login-b", 1, 60_000, 20_000)).toBe(true);
  });
});
