import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { createClient } from "@supabase/supabase-js";

const envPath = new URL("../.env.local", import.meta.url);
const completedPath = new URL("../.owner-password-reset.done", import.meta.url);

function loadLocalEnv() {
  if (!existsSync(envPath)) throw new Error(".env.local was not found in the project root.");
  const values = {};
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1].startsWith("#")) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }
  return values;
}

function projectRefFromUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is not a valid URL.");
  }
  if (url.protocol !== "https:" || !url.hostname.endsWith(".supabase.co")) {
    throw new Error("The configured URL is not a hosted Supabase project URL.");
  }
  return url.hostname.slice(0, -".supabase.co".length);
}

function isAdminKey(key) {
  if (/^sb_secret_[A-Za-z0-9_-]+$/.test(key)) return true;
  const parts = key.split(".");
  if (parts.length !== 3) return false;
  try {
    const encoded = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(encoded));
    return payload.role === "service_role";
  } catch {
    return false;
  }
}

function readHidden(prompt) {
  if (!stdin.isTTY || !stdout.isTTY || typeof stdin.setRawMode !== "function") {
    throw new Error("Run this procedure in an interactive local terminal.");
  }

  return new Promise((resolve, reject) => {
    let value = "";
    const cleanup = () => {
      stdin.removeListener("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
    };
    const onData = (chunk) => {
      for (const character of String(chunk)) {
        if (character === "\u0003") {
          cleanup();
          reject(new Error("Cancelled by user."));
          return;
        }
        if (character === "\r" || character === "\n") {
          cleanup();
          resolve(value);
          return;
        }
        if (character === "\u007f" || character === "\b") {
          const chars = Array.from(value);
          if (chars.length) {
            chars.pop();
            value = chars.join("");
            stdout.write("\b \b");
          }
          continue;
        }
        if (character >= " " && character !== "\u007f") {
          value += character;
          stdout.write("*");
        }
      }
    };

    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();
    stdin.on("data", onData);
  });
}

async function main() {
  if (existsSync(completedPath)) {
    throw new Error("The one-time owner password reset has already completed on this workspace.");
  }

  const env = loadLocalEnv();
  const projectUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const adminKey = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  if (!projectUrl) throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing from .env.local.");
  if (!adminKey || !isAdminKey(adminKey)) {
    throw new Error("Add this project's sb_secret_ key as SUPABASE_SECRET_KEY in .env.local. A legacy service_role key is also accepted.");
  }

  const projectRef = projectRefFromUrl(projectUrl);
  let ownerEmail;
  let ownerId;
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    stdout.write("One-time local owner password reset\n");
    stdout.write(`Configured Supabase project ref: ${projectRef}\n`);
    const expectedProjectRef = (await rl.question("Type the project ref shown in Supabase Dashboard to confirm: ")).trim();
    if (expectedProjectRef !== projectRef) throw new Error("Project ref did not match. No changes were made.");

    ownerEmail = (await rl.question("Existing owner's email: ")).trim().toLowerCase();
    ownerId = (await rl.question("Existing owner's Auth user UUID: ")).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) throw new Error("Owner email format is invalid.");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ownerId)) {
      throw new Error("Owner ID must be a UUID copied from the existing Auth user.");
    }

    const admin = createClient(projectUrl, adminKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const { data: existing, error: lookupError } = await admin.auth.admin.getUserById(ownerId);
    if (lookupError || !existing.user) {
      throw new Error(`Could not verify the existing Auth user (status ${lookupError?.status ?? "unknown"}, code ${lookupError?.code ?? "unknown"}). No changes were made.`);
    }
    if (existing.user.id !== ownerId || existing.user.email?.trim().toLowerCase() !== ownerEmail) {
      throw new Error("The project, owner email, and Auth user ID did not match. No changes were made.");
    }

    stdout.write(`\nVerified existing Auth user: ${existing.user.email}\n`);
    stdout.write(`Verified owner user ID: ${existing.user.id}\n`);
    const confirmation = await rl.question(`To authorize the one-time change, type RESET ${projectRef}/${ownerId}: `);
    if (confirmation.trim() !== `RESET ${projectRef}/${ownerId}`) throw new Error("Confirmation did not match. No changes were made.");
  } finally {
    rl.close();
  }

  const firstPassword = await readHidden("New password (at least 8 characters; input masked): ");
  const secondPassword = await readHidden("Confirm new password (input masked): ");
  if (firstPassword.length < 8) throw new Error("Password must contain at least 8 characters. No changes were made.");
  if (firstPassword !== secondPassword) throw new Error("Passwords did not match. No changes were made.");

  const admin = createClient(projectUrl, adminKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const { data: updateResult, error: updateError } = await admin.auth.admin.updateUserById(ownerId, {
    password: firstPassword,
  });
  if (updateError || !updateResult.user) {
    throw new Error(`Supabase Admin API did not confirm the password update (status ${updateError?.status ?? "unknown"}, code ${updateError?.code ?? "unknown"}).`);
  }
  if (updateResult.user.id !== ownerId || updateResult.user.email?.trim().toLowerCase() !== ownerEmail) {
    throw new Error("The Admin API returned an unexpected user identity. Stop and verify the project before continuing.");
  }

  const marker = JSON.stringify({ completedAt: new Date().toISOString(), projectRef, ownerId }, null, 2);
  writeFileSync(completedPath, `${marker}\n`, { flag: "wx", mode: 0o600 });
  stdout.write("Password reset completed for the existing owner. Email and user ID are unchanged.\n");
  stdout.write("The password and administrative key were not written to disk or printed. Remove SUPABASE_SECRET_KEY from .env.local now.\n");

  // Drop references as soon as the operation completes; neither value is logged or persisted.
  void firstPassword;
  void secondPassword;
  void adminKey;
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : "Unexpected failure. No secret values were logged.";
  console.error(message);
  process.exitCode = 1;
});
