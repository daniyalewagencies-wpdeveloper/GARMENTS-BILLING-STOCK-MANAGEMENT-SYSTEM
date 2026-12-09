import { afterEach, describe, expect, it } from "vitest";
import { hasSupabaseConfig } from "@/lib/auth/config";

describe("hasSupabaseConfig", () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  });

  it("returns false when Supabase public configuration is absent", () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    expect(hasSupabaseConfig()).toBe(false);
  });

  it("returns true only when URL and anon key are both present", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test_key";
    expect(hasSupabaseConfig()).toBe(true);
  });
});
