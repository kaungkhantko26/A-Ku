import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { builtinWidgetPage, customWidgetPage, WIDGET_CSP } from "./desktop-widget-pages.mjs";

export const WIDGET_SCHEME = "aku-widget";
const KINDS = new Set(["clock", "notes", "tasks"]);
const ID = /^(?:clock|notes|tasks|[a-f0-9-]{36})$/;
const LIMIT = 1024 * 1024;
const widgets = new WeakSet();
export const isDesktopWidgetWindow = win => widgets.has(win);

export function widgetBounds(saved, area) {
  const width = Math.max(260, Math.min(Number(saved?.width) || 340, area.width, 1000));
  const height = Math.max(170, Math.min(Number(saved?.height) || 280, area.height, 1000));
  const within = (value, min, max) => Math.round(Math.min(Math.max(value, min), Math.max(min, max)));
  return { width, height, x: within(Number.isFinite(saved?.x) ? saved.x : area.x + 40, area.x, area.x + area.width - width), y: within(Number.isFinite(saved?.y) ? saved.y : area.y + 60, area.y, area.y + area.height - height) };
}

/** All control channels are guarded app-shell actions. Widget pages receive no preload and cannot call them. */
export function installDesktopWidgets({ app, ipcMain, guard, BrowserWindow, session, dialog, screen, owner, directory, t, log = () => {} }) {
  const opened = new Map(), configured = new Set();
  let quitting = false;
  const file = path.join(directory, "widgets.json");
  const read = () => {
    try {
      const rows = JSON.parse(fs.readFileSync(file, "utf8"));
      if (!Array.isArray(rows)) throw new Error("Invalid widget registry");
      return rows.filter(row => ID.test(row?.id) && typeof row.name === "string" && (KINDS.has(row.kind) || row.kind === "custom")).slice(0, 15);
    } catch (error) { if (error.code === "ENOENT") return []; throw new Error(t("native.desktopWidgets.readError")); }
  };
  const write = rows => {
    fs.mkdirSync(directory, { recursive: true });
    const temporary = `${file}.${randomUUID()}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(rows), { mode: 0o600, flag: "wx" });
    fs.renameSync(temporary, file);
  };
  const update = (id, patch) => write(read().map(row => row.id === id ? { ...row, ...patch } : row));
  const list = () => read().map(({ id, kind, name, pinned }) => ({ id, kind, name, pinned: pinned !== false, open: Boolean(opened.get(id) && !opened.get(id).isDestroyed()) }));
  function open(id) {
    if (!ID.test(id)) throw new Error("Unknown widget");
    const row = read().find(item => item.id === id);
    if (!row) throw new Error("Unknown widget");
    const existing = opened.get(id);
    if (existing && !existing.isDestroyed()) { if (existing.isMinimized?.()) existing.restore(); existing.show(); existing.focus(); return list(); }
    const partition = session.fromPartition(`persist:aku-widget-${id}`);
    const url = `${WIDGET_SCHEME}://${id}/index.html`;
    if (!configured.has(id)) {
      partition.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
      partition.setPermissionCheckHandler(() => false);
      partition.on("will-download", event => event.preventDefault());
      partition.webRequest.onBeforeRequest((details, callback) => callback({ cancel: details.url !== url && !details.url.startsWith("data:") }));
      partition.protocol.handle(WIDGET_SCHEME, request => {
        if (request.url !== url) return new Response("Not found", { status: 404 });
        try {
          const html = row.kind === "custom"
            ? customWidgetPage(fs.readFileSync(path.join(directory, `${id}.html`), { encoding: "utf8", flag: fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW }))
            : builtinWidgetPage(row.kind, t);
          return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": WIDGET_CSP, "X-Content-Type-Options": "nosniff" } });
        } catch { return new Response("Widget unavailable", { status: 404 }); }
      });
      configured.add(id);
    }
    const win = new BrowserWindow({
      ...widgetBounds(row.bounds, screen.getPrimaryDisplay().workArea), minWidth: 260, minHeight: 170,
      title: `${row.name} · A Ku`, alwaysOnTop: row.pinned !== false, show: false, autoHideMenuBar: true,
      webPreferences: { session: partition, sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true, backgroundThrottling: true },
    });
    widgets.add(win); opened.set(id, win); update(id, { enabled: true });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    for (const event of ["will-navigate", "will-redirect", "will-frame-navigate"]) win.webContents.on(event, detail => detail.preventDefault());
    win.webContents.on("will-attach-webview", event => event.preventDefault());
    // Imported code cannot veto the owner closing its widget.
    win.webContents.on("will-prevent-unload", event => event.preventDefault());
    win.once("ready-to-show", () => { if (!win.isDestroyed()) win.show(); });
    win.on("close", () => {
      if (opened.get(id) === win) opened.delete(id);
      try { if (!win.isDestroyed()) update(id, { bounds: win.getBounds(), ...(quitting ? {} : { enabled: false }) }); } catch (error) { log(error.message); }
    });
    win.once("closed", () => { if (opened.get(id) === win) opened.delete(id); });
    void win.loadURL(url).catch(error => log(`widget load failed: ${error.message}`));
    return list();
  }
  ipcMain.handle("desktop-widgets:list", guard("desktop-widgets:list", () => list()));
  ipcMain.handle("desktop-widgets:open", guard("desktop-widgets:open", (_event, id) => {
    if (!ID.test(id)) throw new Error("Unknown widget");
    if (KINDS.has(id) && !read().some(row => row.id === id)) write([...read(), { id, kind: id, name: t(`native.desktopWidgets.${id}`), pinned: true }]);
    return open(id);
  }));
  ipcMain.handle("desktop-widgets:import", guard("desktop-widgets:import", async () => {
    const chosen = await dialog.showOpenDialog(owner(), { properties: ["openFile"], filters: [{ name: "HTML widget", extensions: ["html", "htm"] }] });
    if (chosen.canceled || !chosen.filePaths?.[0]) return list();
    if (read().filter(row => row.kind === "custom").length >= 12) throw new Error(t("native.desktopWidgets.limit"));
    const selected = chosen.filePaths[0];
    if (!/\.html?$/i.test(selected)) throw new Error(t("native.desktopWidgets.fileError"));
    if (!fs.lstatSync(selected).isFile()) throw new Error(t("native.desktopWidgets.fileError"));
    const handle = fs.openSync(selected, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
    let html;
    try {
      const stat = fs.fstatSync(handle);
      if (!stat.isFile() || stat.size > LIMIT) throw new Error(t("native.desktopWidgets.fileError"));
      const buffer = Buffer.alloc(LIMIT + 1);
      const length = fs.readSync(handle, buffer, 0, buffer.length, 0);
      if (length > LIMIT) throw new Error(t("native.desktopWidgets.fileError"));
      html = buffer.subarray(0, length).toString("utf8");
    } finally { fs.closeSync(handle); }
    const id = randomUUID(); fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, `${id}.html`), html, { mode: 0o600, flag: "wx" });
    write([...read(), { id, kind: "custom", name: path.basename(selected).slice(0, 80), pinned: true }]);
    return open(id);
  }));
  ipcMain.handle("desktop-widgets:pin", guard("desktop-widgets:pin", (_event, id, pinned) => {
    if (!ID.test(id) || typeof pinned !== "boolean") throw new Error("Invalid widget setting");
    update(id, { pinned }); opened.get(id)?.setAlwaysOnTop(pinned); return list();
  }));
  ipcMain.handle("desktop-widgets:close", guard("desktop-widgets:close", (_event, id) => {
    if (!ID.test(id)) throw new Error("Unknown widget");
    update(id, { enabled: false }); opened.get(id)?.close(); return list();
  }));
  ipcMain.handle("desktop-widgets:remove", guard("desktop-widgets:remove", (_event, id) => {
    if (!ID.test(id) || KINDS.has(id)) throw new Error("Only imported widgets can be removed");
    opened.get(id)?.close();
    write(read().filter(row => row.id !== id));
    try { fs.unlinkSync(path.join(directory, `${id}.html`)); } catch (error) { if (error.code !== "ENOENT") throw error; }
    return list();
  }));
  app.on("before-quit", () => { quitting = true; });
  return { restore() {
    try { for (const row of read()) if (row.enabled) { try { open(row.id); } catch (error) { log(error.message); } } } catch (error) { log(error.message); }
  } };
}
