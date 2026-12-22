import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  applyMacKeychainPolicy,
  codesignIdentityFromOutput,
  isDistributionSigned,
  macAppBundlePath,
  MOCK_KEYCHAIN_SWITCH,
  readMacCodesignIdentity,
  shouldUseMockKeychain,
} from "./mac-keychain.mjs";

const DEVELOPMENT = "Authority=Apple Development: Example (ABCDE12345)\nAuthority=Apple Worldwide Developer Relations Certification Authority\nTeamIdentifier=ABCDE12345\n";
const DEVELOPER_ID = "Authority=Developer ID Application: Example (ABCDE12345)\nAuthority=Developer ID Certification Authority\nTeamIdentifier=ABCDE12345\n";
const APPLE_DISTRIBUTION = "Authority=Apple Distribution: Example (ABCDE12345)\nTeamIdentifier=ABCDE12345\n";

test("only macOS without a distribution signature uses the mock keychain", () => {
  assert.equal(shouldUseMockKeychain({ platform: "linux", packaged: false }), false);
  assert.equal(shouldUseMockKeychain({ platform: "win32", packaged: true }), false);
  assert.equal(shouldUseMockKeychain({ platform: "darwin", packaged: false }), true);
  assert.equal(shouldUseMockKeychain({ platform: "darwin", packaged: true, distributionSigned: false }), true);
  assert.equal(shouldUseMockKeychain({ platform: "darwin", packaged: true, distributionSigned: true }), false);
  assert.equal(shouldUseMockKeychain({ platform: "darwin", packaged: false, alreadyRequested: true }), false);
});

test("Apple Development signatures keep a Team ID but are not distribution signatures", () => {
  assert.deepEqual(codesignIdentityFromOutput("Signature=adhoc\nTeamIdentifier=not set\n"), { teamIdentifier: null, authorities: [] });
  assert.deepEqual(codesignIdentityFromOutput("code object is not signed at all\n"), { teamIdentifier: null, authorities: [] });
  assert.equal(isDistributionSigned(codesignIdentityFromOutput(DEVELOPMENT)), false);
  assert.equal(codesignIdentityFromOutput(DEVELOPMENT).teamIdentifier, "ABCDE12345");
  assert.equal(isDistributionSigned(codesignIdentityFromOutput(DEVELOPER_ID)), true);
  assert.equal(isDistributionSigned(codesignIdentityFromOutput(APPLE_DISTRIBUTION)), true);
  assert.equal(isDistributionSigned({ teamIdentifier: null, authorities: ["Developer ID Application: Example"] }), false);
});

test("the bundle path is the .app that owns the running executable", () => {
  assert.equal(macAppBundlePath("/Applications/A Ku.app/Contents/MacOS/A Ku"), "/Applications/A Ku.app");
  assert.equal(macAppBundlePath("/usr/bin/electron"), null);
});

test("a failed codesign read is treated as unsigned", () => {
  assert.deepEqual(readMacCodesignIdentity({
    execPath: "/Applications/A Ku.app/Contents/MacOS/A Ku",
    spawn: () => { throw new Error("codesign missing"); },
  }), { teamIdentifier: null, authorities: [] });
  assert.deepEqual(readMacCodesignIdentity({
    execPath: "/Applications/A Ku.app/Contents/MacOS/A Ku",
    spawn: () => ({ stderr: "TeamIdentifier=not set\n", stdout: "" }),
  }), { teamIdentifier: null, authorities: [] });
});

test("the policy appends the mock switch unless the app is distribution-signed", () => {
  const applied = [];
  const commandLine = {
    hasSwitch: (name) => applied.includes(name),
    appendSwitch: (name) => applied.push(name),
  };
  assert.equal(applyMacKeychainPolicy({
    commandLine, platform: "darwin", packaged: true, execPath: "/Applications/A Ku.app/Contents/MacOS/A Ku",
    readCodesignIdentity: () => codesignIdentityFromOutput(DEVELOPER_ID),
  }), false);
  assert.deepEqual(applied, []);

  assert.equal(applyMacKeychainPolicy({
    commandLine, platform: "darwin", packaged: true, execPath: "/Applications/A Ku.app/Contents/MacOS/A Ku",
    readCodesignIdentity: () => codesignIdentityFromOutput(DEVELOPMENT),
  }), true);
  assert.deepEqual(applied, [MOCK_KEYCHAIN_SWITCH]);

  const unpackaged = [];
  assert.equal(applyMacKeychainPolicy({
    commandLine: { hasSwitch: (name) => unpackaged.includes(name), appendSwitch: (name) => unpackaged.push(name) },
    platform: "darwin", packaged: false,
    readCodesignIdentity: () => { throw new Error("unpackaged must not need codesign"); },
  }), true);
  assert.deepEqual(unpackaged, [MOCK_KEYCHAIN_SWITCH]);
});

test("the desktop entry applies the keychain policy before main.mjs loads", () => {
  const boot = readFileSync(new URL("./boot.mjs", import.meta.url), "utf8");
  assert.ok(boot.indexOf("applyMacKeychainPolicy(") < boot.indexOf('await import("./main.mjs")'));
  assert.match(boot, /applyMacKeychainPolicy\(\{ commandLine: app\.commandLine, packaged: app\.isPackaged \}\)/);
});
