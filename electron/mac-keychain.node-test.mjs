import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  applyMacKeychainPolicy,
  macAppBundlePath,
  MOCK_KEYCHAIN_SWITCH,
  readMacTeamIdentifier,
  shouldUseMockKeychain,
  teamIdentifierFromCodesign,
} from "./mac-keychain.mjs";

test("only macOS without a stable Team ID signature uses the mock keychain", () => {
  assert.equal(shouldUseMockKeychain({ platform: "linux", packaged: false }), false);
  assert.equal(shouldUseMockKeychain({ platform: "win32", packaged: true }), false);
  assert.equal(shouldUseMockKeychain({ platform: "darwin", packaged: false }), true);
  assert.equal(shouldUseMockKeychain({ platform: "darwin", packaged: true, teamIdentifier: null }), true);
  assert.equal(shouldUseMockKeychain({ platform: "darwin", packaged: true, teamIdentifier: "ABCDE12345" }), false);
  assert.equal(shouldUseMockKeychain({ platform: "darwin", packaged: false, alreadyRequested: true }), false);
});

test("codesign output yields a Team ID only when macOS recorded one", () => {
  assert.equal(teamIdentifierFromCodesign("Signature=adhoc\nTeamIdentifier=not set\n"), null);
  assert.equal(teamIdentifierFromCodesign("code object is not signed at all\n"), null);
  assert.equal(teamIdentifierFromCodesign("Authority=Developer ID Application: Example\nTeamIdentifier=ABCDE12345\n"), "ABCDE12345");
});

test("the bundle path is the .app that owns the running executable", () => {
  assert.equal(macAppBundlePath("/Applications/A Ku.app/Contents/MacOS/A Ku"), "/Applications/A Ku.app");
  assert.equal(macAppBundlePath("/usr/bin/electron"), null);
});

test("a failed codesign read is treated as no Team ID", () => {
  assert.equal(readMacTeamIdentifier({
    execPath: "/Applications/A Ku.app/Contents/MacOS/A Ku",
    spawn: () => { throw new Error("codesign missing"); },
  }), null);
  assert.equal(readMacTeamIdentifier({
    execPath: "/Applications/A Ku.app/Contents/MacOS/A Ku",
    spawn: () => ({ stderr: "TeamIdentifier=not set\n", stdout: "" }),
  }), null);
});

test("the policy appends the mock switch only when the real keychain cannot keep Always Allow", () => {
  const applied = [];
  const commandLine = {
    hasSwitch: (name) => applied.includes(name),
    appendSwitch: (name) => applied.push(name),
  };
  assert.equal(applyMacKeychainPolicy({
    commandLine, platform: "darwin", packaged: true, execPath: "/Applications/A Ku.app/Contents/MacOS/A Ku",
    readTeamIdentifier: () => "ABCDE12345",
  }), false);
  assert.deepEqual(applied, []);

  assert.equal(applyMacKeychainPolicy({
    commandLine, platform: "darwin", packaged: true, execPath: "/Applications/A Ku.app/Contents/MacOS/A Ku",
    readTeamIdentifier: () => null,
  }), true);
  assert.deepEqual(applied, [MOCK_KEYCHAIN_SWITCH]);

  const unpackaged = [];
  assert.equal(applyMacKeychainPolicy({
    commandLine: { hasSwitch: (name) => unpackaged.includes(name), appendSwitch: (name) => unpackaged.push(name) },
    platform: "darwin", packaged: false,
    readTeamIdentifier: () => { throw new Error("unpackaged must not need codesign"); },
  }), true);
  assert.deepEqual(unpackaged, [MOCK_KEYCHAIN_SWITCH]);
});

test("the desktop entry applies the keychain policy before main.mjs loads", () => {
  const boot = readFileSync(new URL("./boot.mjs", import.meta.url), "utf8");
  assert.ok(boot.indexOf("applyMacKeychainPolicy(") < boot.indexOf('await import("./main.mjs")'));
  assert.match(boot, /applyMacKeychainPolicy\(\{ commandLine: app\.commandLine, packaged: app\.isPackaged \}\)/);
});
