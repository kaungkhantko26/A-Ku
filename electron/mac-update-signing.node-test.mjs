import assert from "node:assert/strict";
import test from "node:test";
import { macUpdateSigningEligible } from "./mac-update-signing.mjs";

test("only a distribution identity is eligible, while native verification remains authoritative", () => {
  const metadata = text => () => ({ status: 0, stderr: text });
  assert.equal(macUpdateSigningEligible("/fixture/app", metadata("Authority=Developer ID Application: Example (ABC123)\nTeamIdentifier=ABC123\n")), true);
  for (const text of ["Signature=adhoc\nTeamIdentifier=not set", "Authority=Apple Development: Example\nTeamIdentifier=ABC123", "Authority=Developer ID Application: Example\nTeamIdentifier=not set", ""]) {
    assert.equal(macUpdateSigningEligible("/fixture/app", metadata(text)), false);
  }
  assert.equal(macUpdateSigningEligible("/fixture/app", () => ({ status: 1 })), false);
  assert.equal(macUpdateSigningEligible("/fixture/app", () => { throw Error("unavailable"); }), false);
});
