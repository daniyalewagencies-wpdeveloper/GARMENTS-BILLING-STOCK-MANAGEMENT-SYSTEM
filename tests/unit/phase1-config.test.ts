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
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test_key";
    expect(hasSupabaseConfig()).toBe(true);
  });

  it("accepts legacy anon JWT keys but rejects elevated JWT keys", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "header.eyJyb2xlIjoiYW5vbiJ9.signature";
    expect(hasSupabaseConfig()).toBe(true);

    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "header.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.signature";
    expect(hasSupabaseConfig()).toBe(false);
  });
});
