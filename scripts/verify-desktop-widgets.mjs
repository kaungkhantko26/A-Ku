import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

if (!process.versions.electron) {
  const output = mkdtempSync(join(tmpdir(), "aku-widget-evidence-"));
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  const child = spawn(createRequire(import.meta.url)("electron"), [fileURLToPath(import.meta.url), output], { env, stdio: "inherit" });
  const timer = setTimeout(() => child.kill(), 60_000);
  const code = await new Promise(resolve => { child.on("error", () => resolve(1)); child.on("exit", result => resolve(result)); });
  clearTimeout(timer);
  console.log(`Widget evidence: ${output}`);
  assert.equal(code, 0);
  assert.equal(JSON.parse(readFileSync(join(output, "receipt.json"))).passed, true);
} else {
  const { app, BrowserWindow, session, protocol, screen, nativeTheme } = createRequire(import.meta.url)("electron");
  const { installDesktopWidgets, WIDGET_SCHEME } = await import("../electron/desktop-widgets.mjs");
  const text = createRequire(import.meta.url)("../electron/native-text.cjs").englishText;
  const output = process.argv[2];
  const profile = join(output, "profile"); mkdirSync(profile, { recursive: true });
  app.setName("A Ku widget fixture"); app.setPath("userData", profile); app.setPath("sessionData", profile);
  app.commandLine.appendSwitch("disable-background-networking");
  protocol.registerSchemesAsPrivileged([{ scheme: WIDGET_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: false, allowServiceWorkers: false } }]);
  app.on("window-all-closed", () => {});
  void app.whenReady().then(async () => {
  nativeTheme.themeSource = "light";
  const handlers = new Map(), windows = [];
  const chosen = join(output, "custom.html");
  writeFileSync(chosen, '<h1>Custom JavaScript widget</h1><script>document.body.dataset.probe=typeof require+"|"+typeof window.ogb;fetch("https://example.com/").then(()=>document.body.dataset.network="allowed",()=>document.body.dataset.network="blocked");</script>');
  const manager = installDesktopWidgets({ app, ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    guard: (_name, handler) => handler,
    BrowserWindow: function (options) { const window = new BrowserWindow(options); windows.push(window); return window; },
    session, dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: [chosen] }) }, screen, owner: () => null,
    directory: join(profile, "desktop-widgets"), t: text.t, log: console.log,
  });
  const call = (name, ...args) => handlers.get(`desktop-widgets:${name}`)({}, ...args);
  const loaded = async window => {
    if (window.webContents.isLoadingMainFrame()) await new Promise((resolve, reject) => { window.webContents.once("did-finish-load", resolve); window.webContents.once("did-fail-load", (_event, code, message) => reject(Error(`${code}: ${message}`))); });
    await new Promise(resolve => setTimeout(resolve, 100));
  };
  try {
    call("open", "clock"); await loaded(windows.at(-1));
    assert.match(await windows.at(-1).webContents.executeJavaScript("document.getElementById('time').textContent"), /\d/);
    writeFileSync(join(output, "clock.png"), (await windows.at(-1).webContents.capturePage()).toPNG());
    call("open", "notes"); let notes = windows.at(-1); await loaded(notes);
    await notes.webContents.executeJavaScript("document.getElementById('notes').value='Fixture note';document.getElementById('notes').dispatchEvent(new Event('input'));true");
    call("close", "notes"); call("open", "notes"); notes = windows.at(-1); await loaded(notes);
    assert.equal(await notes.webContents.executeJavaScript("document.getElementById('notes').value"), "Fixture note");
    writeFileSync(join(output, "notes.png"), (await notes.webContents.capturePage()).toPNG());
    call("open", "tasks"); const tasks = windows.at(-1); await loaded(tasks);
    await tasks.webContents.executeJavaScript("document.getElementById('task').value='Verify desktop widget';document.getElementById('form').dispatchEvent(new Event('submit',{cancelable:true}));true");
    assert.match(await tasks.webContents.executeJavaScript("document.getElementById('tasks').textContent"), /Verify desktop widget/);
    writeFileSync(join(output, "tasks.png"), (await tasks.webContents.capturePage()).toPNG());
    nativeTheme.themeSource = "dark";
    await new Promise(resolve => setTimeout(resolve, 120));
    writeFileSync(join(output, "notes-dark.png"), (await notes.webContents.capturePage()).toPNG());
    await call("import"); const custom = windows.at(-1); await loaded(custom);
    assert.equal(await custom.webContents.executeJavaScript("document.body.dataset.probe"), "undefined|undefined");
    assert.equal(await custom.webContents.executeJavaScript("document.body.dataset.network"), "blocked");
    assert.equal(await custom.webContents.executeJavaScript("window.isSecureContext"), true);
    await custom.webContents.executeJavaScript("window.onbeforeunload=()=>false;true");
    call("close", call("list").find(row => row.kind === "custom").id);
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.equal(custom.isDestroyed(), true);
    writeFileSync(join(output, "receipt.json"), JSON.stringify({ passed: true, clock: true, notesReopen: true, tasks: true, customJavaScript: true, noBridge: true, networkBlocked: true }));
    console.log("PASS: real widget clock, persisted notes, checklist, custom JS, bridge isolation and network policy");
  } catch (error) { console.error(error); process.exitCode = 1; }
  finally { app.exit(process.exitCode || 0); }
  });
}
