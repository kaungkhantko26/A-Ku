import { spawnSync } from "node:child_process";
import path from "node:path";

// Chromium stores the OSCrypt key as "<productName> Safe Storage" in the login keychain (Electron 43).
// macOS binds that item's ACL to the app's designated requirement. Unsigned, ad-hoc, and Apple Development
// signatures do not keep Always Allow across local rebuilds, so the Keychain asks for the login password
// on every launch. Developer ID Application and Apple Distribution signatures do.
export const MOCK_KEYCHAIN_SWITCH = "use-mock-keychain";

const DISTRIBUTION_AUTHORITY = /^(?:Developer ID Application:|Apple Distribution:)/;

export function macAppBundlePath(execPath) {
  const bundle = path.resolve(path.dirname(execPath), "..", "..");
  return bundle.endsWith(".app") ? bundle : null;
}

export function codesignIdentityFromOutput(output) {
  const text = String(output ?? "");
  const team = /(?:^|\n)TeamIdentifier=([^\r\n]+)/.exec(text)?.[1]?.trim() ?? "";
  return {
    teamIdentifier: team && team !== "not set" ? team : null,
    authorities: [...text.matchAll(/(?:^|\n)Authority=([^\r\n]+)/g)].map((match) => match[1].trim()),
  };
}

export function isDistributionSigned({ teamIdentifier = null, authorities = [] } = {}) {
  return Boolean(teamIdentifier) && authorities.some((authority) => DISTRIBUTION_AUTHORITY.test(authority));
}

export function readMacCodesignIdentity({ execPath, spawn = spawnSync } = {}) {
  const bundle = macAppBundlePath(execPath);
  if (!bundle) return { teamIdentifier: null, authorities: [] };
  try {
    const result = spawn("codesign", ["-dv", "--verbose=2", bundle], { encoding: "utf8", timeout: 5_000 });
    return codesignIdentityFromOutput(`${result.stderr ?? ""}\n${result.stdout ?? ""}`);
  } catch {
    return { teamIdentifier: null, authorities: [] };
  }
}

export function shouldUseMockKeychain({
  platform = process.platform,
  packaged = false,
  alreadyRequested = false,
  distributionSigned = false,
} = {}) {
  if (platform !== "darwin" || alreadyRequested) return false;
  if (!packaged) return true;
  return !distributionSigned;
}

export function applyMacKeychainPolicy({
  commandLine,
  platform = process.platform,
  packaged = false,
  execPath = process.execPath,
  readCodesignIdentity = readMacCodesignIdentity,
} = {}) {
  const alreadyRequested = commandLine.hasSwitch?.(MOCK_KEYCHAIN_SWITCH) === true;
  const identity = platform === "darwin" && packaged && !alreadyRequested
    ? readCodesignIdentity({ execPath })
    : { teamIdentifier: null, authorities: [] };
  if (!shouldUseMockKeychain({
    platform, packaged, alreadyRequested, distributionSigned: isDistributionSigned(identity),
  })) return false;
  commandLine.appendSwitch(MOCK_KEYCHAIN_SWITCH);
  return true;
}
