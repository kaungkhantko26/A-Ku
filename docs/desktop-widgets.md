# Desktop widgets

In the desktop app, open **Tools → Apps → Desktop widgets**. Choose Clock, Notes or Checklist, or import a single HTML file containing its CSS and JavaScript (up to 1 MB). A self-contained [focus timer example](../examples/desktop-widgets/focus-timer.html) is included.

Widgets are movable, resizable windows on Mac and Windows. Keep on top changes whether other windows cover them. Hide or the native close button closes a widget without deleting its data; Show reopens it. Widgets left open return when A Ku starts again. A Ku must remain running. These are desktop panels, separate from native macOS WidgetKit extensions.

Built-in notes and checklist data are saved in the widget's own local storage on this device. Window settings and imported HTML copies live under the app profile's `desktop-widgets` directory. Imported widget originals are not modified. Remove deletes the imported copy and its gallery entry; built-in notes are not removed by that control. The app-only cache cleaner does not delete widget storage.

Each widget uses an isolated persistent browser partition, no preload or Node access, and denied device permissions. The host blocks external network requests, local-file access, frames, popups, downloads, forms and navigation. Scripts and styles must be inline. Third-party scripts, online dashboards and API calls are not supported in this offline version. Custom code can read its own widget storage; it cannot use A Ku's account or chat bridge.
