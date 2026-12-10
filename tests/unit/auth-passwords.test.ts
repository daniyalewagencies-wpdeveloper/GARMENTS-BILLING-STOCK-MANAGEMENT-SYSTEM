import { describe, expect, it } from "vitest";
import {
  normalizeAuthEmail,
  publicAuthError,
  recoveryDestination,
  validateNewPassword,
} from "@/lib/auth/passwords";

describe("owner authentication and password policy", () => {
  it("normalizes email whitespace and case", () => {
    expect(normalizeAuthEmail("  OWNER@EXAMPLE.COM  ")).toBe("owner@example.com");
  });

  it("requires an eight-character password and matching confirmation", () => {
    expect(validateNewPassword("short7", "short7")).toMatch(/8 characters/);
    expect(validateNewPassword("long-enough", "different-password")).toMatch(/do not match/);
    expect(validateNewPassword("long-enough", "long-enough")).toBeNull();
  });

  it("maps auth failures to safe and useful user messages", () => {
    expect(publicAuthError({ code: "invalid_credentials", status: 400 }, "login"))
      .toBe("Username/email or password is incorrect.");
    expect(publicAuthError({ code: "over_request_rate_limit", status: 429 }, "recovery"))
      .toMatch(/few minutes/);
    expect(publicAuthError({ code: "over_email_send_rate_limit", status: 429 }, "recovery"))
      .toMatch(/email limit/);
    expect(publicAuthError({ message: "fetch failed" }, "login"))
      .toMatch(/connection/);
    expect(publicAuthError({ code: "weak_password", status: 422 }, "update"))
      .toMatch(/authentication policy/);
  });

  it("allows only the password-update recovery destination", () => {
    expect(recoveryDestination("/reset-password/update")).toBe("/reset-password/update");
    expect(recoveryDestination("//attacker.example")).toBe("/dashboard");
    expect(recoveryDestination("https://attacker.example")).toBe("/dashboard");
  });
});
