import { spawnSync } from "node:child_process";

/** This preflight only avoids unsupported downloads; Squirrel still performs its full signature validation. */
export function macUpdateSigningEligible(executable, run = spawnSync) {
  try {
    const result = run("/usr/bin/codesign", ["--display", "--verbose=4", executable], { encoding: "utf8", timeout: 5000, maxBuffer: 64 * 1024 });
    const detail = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
    return result.status === 0 && !/^Signature=adhoc$/m.test(detail)
      && /^Authority=Developer ID Application:/m.test(detail)
      && /^TeamIdentifier=(?!not set\s*$)[A-Z0-9]+$/m.test(detail);
  } catch { return false; }
}
