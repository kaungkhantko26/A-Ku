import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { installDesktopWidgets, isDesktopWidgetWindow, widgetBounds } from "./desktop-widgets.mjs";
import { customWidgetPage, WIDGET_CSP } from "./desktop-widget-pages.mjs";

function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "aku-widget-test-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const handlers = new Map(), sessions = new Map(), windows = [], guarded = [];
  class Window extends EventEmitter {
    constructor(options) { super(); this.options = options; this.webContents = new EventEmitter(); this.webContents.setWindowOpenHandler = handler => { this.popup = handler; }; windows.push(this); }
    isDestroyed() { return Boolean(this.closed); }
    show() { this.shown = true; }
    focus() {}
    getBounds() { return { x: 100, y: 120, width: 340, height: 280 }; }
    setAlwaysOnTop(value) { this.pinned = value; }
    async loadURL(url) { this.url = url; }
    close() { this.emit("close"); this.closed = true; this.emit("closed"); }
  }
  const session = { fromPartition(id) {
    if (!sessions.has(id)) sessions.set(id, {
      on(name, handler) { this[name] = handler; },
      setPermissionRequestHandler(handler) { this.permission = handler; },
      setPermissionCheckHandler(handler) { this.check = handler; },
      webRequest: { onBeforeRequest(handler) { this.handler = handler; } },
      protocol: { handle(scheme, handler) { this.scheme = scheme; this.handler = handler; } },
    });
    return sessions.get(id);
  } };
  const app = new EventEmitter();
  const dialog = { result: { canceled: true }, async showOpenDialog() { return this.result; } };
  const args = { app, ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    guard: (name, handler) => { guarded.push(name); return (event, ...rest) => { if (!event?.shell) throw Error("Forbidden"); return handler(event, ...rest); }; },
    BrowserWindow: Window, session, dialog, screen: { getPrimaryDisplay: () => ({ workArea: { x: 0, y: 0, width: 1440, height: 900 } }) },
    owner: () => null, directory, t: key => key.split(".").at(-1),
  };
  return { ...args, handlers, sessions, windows, guarded, manager: installDesktopWidgets(args), call: (name, ...rest) => handlers.get(`desktop-widgets:${name}`)({ shell: true }, ...rest) };
}

test("widgets use isolated, sandboxed sessions with no preload or app permissions", async t => {
  const f = fixture(t); f.call("open", "clock");
  const win = f.windows[0], preferences = win.options.webPreferences;
  assert.equal(isDesktopWidgetWindow(win), true);
  assert.equal(preferences.sandbox, true); assert.equal(preferences.nodeIntegration, false); assert.equal(preferences.webSecurity, true);
  assert.equal(preferences.contextIsolation, true); assert.equal(preferences.preload, undefined);
  assert.equal(win.url, "aku-widget://clock/index.html");
  const session = f.sessions.get("persist:aku-widget-clock");
  let downloadBlocked = false; session["will-download"]({ preventDefault() { downloadBlocked = true; } }); assert.equal(downloadBlocked, true);
  assert.equal(session.check(), false); let permitted = true; session.permission(null, "camera", value => { permitted = value; }); assert.equal(permitted, false);
  let cancelled; session.webRequest.handler({ url: "https://example.com/" }, result => { cancelled = result.cancel; }); assert.equal(cancelled, true);
  const response = await session.protocol.handler({ url: win.url }); assert.equal(response.headers.get("Content-Security-Policy"), WIDGET_CSP);
  assert.match(await response.text(), /setInterval/); assert.deepEqual(win.popup(), { action: "deny" });
  let prevented = 0; for (const name of ["will-navigate", "will-redirect", "will-frame-navigate", "will-attach-webview", "will-prevent-unload"]) win.webContents.emit(name, { preventDefault() { prevented++; } }); assert.equal(prevented, 5);
  assert.equal(f.guarded.length, 6); assert.throws(() => f.handlers.get("desktop-widgets:open")({}, "clock"), /Forbidden/);
  assert.throws(() => f.call("open", "../../secret"), /Unknown/);
});

test("showing a widget reuses its window and explicit close disables restoration", t => {
  const f = fixture(t); f.call("open", "notes"); f.call("open", "notes"); assert.equal(f.windows.length, 1);
  f.call("pin", "notes", false); assert.equal(f.windows[0].pinned, false);
  f.call("close", "notes"); f.manager.restore(); assert.equal(f.windows.length, 1);
  const rows = JSON.parse(fs.readFileSync(path.join(f.directory, "widgets.json"))); assert.equal(rows[0].enabled, false); assert.equal(rows[0].bounds.x, 100);
});

test("quitting preserves enabled widgets and their position for a future launch", t => {
  const f = fixture(t); f.call("open", "tasks"); f.app.emit("before-quit"); f.windows[0].close(); f.manager.restore(); assert.equal(f.windows.length, 2);
  assert.equal(f.windows[1].options.x, 100); assert.equal(f.windows[1].options.y, 120);
});

test("imports only a chosen bounded regular HTML file, copies it into owned storage, and removes only that copy", async t => {
  const f = fixture(t); const html = path.join(f.directory, "chosen.html"); fs.writeFileSync(html, '<h1>My widget</h1><script>document.body.dataset.ready="yes"</script>');
  f.dialog.result = { canceled: false, filePaths: [html] }; const rows = await f.call("import");
  assert.equal(rows.length, 1); const id = rows[0].id; assert.equal(rows[0].kind, "custom");
  const response = await f.sessions.get(`persist:aku-widget-${id}`).protocol.handler({ url: f.windows[0].url }); assert.match(await response.text(), /My widget/);
  f.call("remove", id); assert.equal(f.call("list").length, 0); assert.equal(fs.existsSync(html), true); assert.equal(fs.existsSync(path.join(f.directory, `${id}.html`)), false);
  fs.writeFileSync(html, "x".repeat(1024 * 1024 + 1)); await assert.rejects(f.call("import"), /fileError/);
  const link = path.join(f.directory, "link.html"); fs.symlinkSync(html, link); f.dialog.result.filePaths = [link]; await assert.rejects(f.call("import"));
});

test("custom documents get a policy before their markup, blocking external connections and frames", () => {
  const html = customWidgetPage('<script src="https://example.com/code.js"></script>');
  assert.ok(html.indexOf("Content-Security-Policy") < html.indexOf('<script src='));
  for (const policy of ["connect-src 'none'", "frame-src 'none'", "base-uri 'none'", "form-action 'none'"]) assert.ok(WIDGET_CSP.includes(policy));
});

test("restored bounds stay inside the current screen", () => {
  assert.deepEqual(widgetBounds({ x: 9000, y: -4000, width: 340, height: 280 }, { x: 0, y: 0, width: 1440, height: 900 }), { x: 1100, y: 0, width: 340, height: 280 });
});

test("a late closed event cannot discard a newly reopened widget", t => {
  const f = fixture(t); f.call("open", "notes"); const old = f.windows[0];
  old.close = () => old.emit("close");
  f.call("close", "notes"); f.call("open", "notes");
  assert.equal(f.windows.length, 2); old.emit("closed");
  assert.equal(f.call("list")[0].open, true);
});

test("a damaged registry is preserved and cannot prevent normal app startup", t => {
  const f = fixture(t); const file = path.join(f.directory, "widgets.json"); fs.writeFileSync(file, "broken-json");
  assert.doesNotThrow(() => f.manager.restore());
  assert.throws(() => f.call("open", "notes"), /readError/);
  assert.equal(fs.readFileSync(file, "utf8"), "broken-json");
});
