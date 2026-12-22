import { spawnSync } from "node:child_process";
import path from "node:path";

// Chromium stores the OSCrypt key as "<productName> Safe Storage" in the login keychain (Electron 43).
// macOS binds that item's ACL to the app's designated requirement, so an unsigned or ad-hoc signature
// makes the Keychain ask for the login password on every launch. A Team ID signature keeps Always Allow.
export const MOCK_KEYCHAIN_SWITCH = "use-mock-keychain";

export function macAppBundlePath(execPath) {
  const bundle = path.resolve(path.dirname(execPath), "..", "..");
  return bundle.endsWith(".app") ? bundle : null;
}

export function teamIdentifierFromCodesign(output) {
  const match = /(?:^|\n)TeamIdentifier=([^\r\n]+)/.exec(String(output ?? ""));
  const value = match?.[1]?.trim() ?? "";
  return value && value !== "not set" ? value : null;
}

export function readMacTeamIdentifier({ execPath, spawn = spawnSync } = {}) {
  const bundle = macAppBundlePath(execPath);
  if (!bundle) return null;
  try {
    const result = spawn("codesign", ["-dv", "--verbose=2", bundle], { encoding: "utf8", timeout: 5_000 });
    return teamIdentifierFromCodesign(`${result.stderr ?? ""}\n${result.stdout ?? ""}`);
  } catch {
    return null;
  }
}

export function shouldUseMockKeychain({
  platform = process.platform,
  packaged = false,
  alreadyRequested = false,
  teamIdentifier = null,
} = {}) {
  if (platform !== "darwin" || alreadyRequested) return false;
  if (!packaged) return true;
  return !teamIdentifier;
}

export function applyMacKeychainPolicy({
  commandLine,
  platform = process.platform,
  packaged = false,
  execPath = process.execPath,
  readTeamIdentifier = readMacTeamIdentifier,
} = {}) {
  const alreadyRequested = commandLine.hasSwitch?.(MOCK_KEYCHAIN_SWITCH) === true;
  const teamIdentifier = platform === "darwin" && packaged && !alreadyRequested
    ? readTeamIdentifier({ execPath })
    : null;
  if (!shouldUseMockKeychain({ platform, packaged, alreadyRequested, teamIdentifier })) return false;
  commandLine.appendSwitch(MOCK_KEYCHAIN_SWITCH);
  return true;
}
