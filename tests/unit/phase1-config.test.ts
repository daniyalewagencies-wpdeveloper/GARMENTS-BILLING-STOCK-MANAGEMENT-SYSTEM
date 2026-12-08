import { afterEach, describe, expect, it } from "vitest";
import { hasSupabaseConfig } from "@/lib/auth/config";

describe("Phase 1 Supabase configuration", () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  });

  it("rejects missing configuration", () => {
    expect(hasSupabaseConfig()).toBe(false);
  });

  it("rejects the documented placeholder values", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://your-project-ref.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "your-browser-safe-anon-key";
    expect(hasSupabaseConfig()).toBe(false);
  });

  it("accepts both real-shaped public values", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "browser-safe-test-key";
    expect(hasSupabaseConfig()).toBe(true);
  });
});
