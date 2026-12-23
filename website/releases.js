(function () {
  "use strict";
  var repo = "https://github.com/kaungkhantko26/A-Ku";
  var status = document.getElementById("release-status");
  function safeLink(raw) {
    try {
      var url = new URL(raw);
      return url.origin === "https://github.com" && url.pathname.startsWith("/kaungkhantko26/A-Ku/releases/") ? url.href : null;
    } catch (_) { return null; }
  }
  function fill(selector, text) {
    document.querySelectorAll(selector).forEach(function (el) { el.textContent = text; });
  }
  async function refresh() {
    try {
      var response = await fetch("https://api.github.com/repos/kaungkhantko26/A-Ku/releases?per_page=10", {
        headers: { Accept: "application/vnd.github+json" }, cache: "no-cache", signal: AbortSignal.timeout(12000)
      });
      if (!response.ok) throw new Error("Release service unavailable");
      var data = await response.json();
      if (!Array.isArray(data)) throw new Error("Invalid release list");
      var releases = data.filter(function (r) { return !r.draft && !r.prerelease && typeof r.tag_name === "string" && safeLink(r.html_url); });
      releases.sort(function (a, b) { return (Date.parse(b.published_at) || 0) - (Date.parse(a.published_at) || 0); });
      if (!releases.length) throw new Error("No published releases");
      var latest = releases[0];
      fill("[data-release-version]", latest.tag_name);
      fill("[data-release-mac-label]", "Download for Mac · " + latest.tag_name);
      fill("[data-release-label]", "Download A Ku · " + latest.tag_name);
      var assets = Array.isArray(latest.assets) ? latest.assets : [];
      var mac = assets.find(function (a) { return a.state === "uploaded" && /-arm64\.dmg$/.test(a.name) && safeLink(a.browser_download_url); });
      var windows = assets.find(function (a) { return a.state === "uploaded" && /-setup\.exe$/.test(a.name) && safeLink(a.browser_download_url); });
      document.querySelectorAll("[data-release-download]").forEach(function (el) {
        var asset = el.dataset.releaseDownload === "windows" ? windows : mac;
        el.href = asset ? safeLink(asset.browser_download_url) : safeLink(latest.html_url);
      });
      if (mac) fill("[data-release-filename]", mac.name);
      var list = document.getElementById("release-changelog");
      if (list) {
        list.replaceChildren();
        releases.slice(0, 5).forEach(function (release, index) {
          var entry = document.createElement("details"); entry.className = "release-entry"; entry.open = index === 0;
          var summary = document.createElement("summary"); summary.textContent = release.name || release.tag_name;
          var time = document.createElement("time");
          var date = new Date(release.published_at);
          if (!Number.isNaN(date.getTime())) { time.dateTime = date.toISOString(); time.textContent = date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }); }
          var notes = document.createElement("pre"); notes.textContent = release.body || "See the release on GitHub for details.";
          var link = document.createElement("a"); link.href = safeLink(release.html_url); link.textContent = "View release on GitHub ↗"; link.target = "_blank"; link.rel = "noreferrer";
          entry.append(summary, time, notes, link); list.append(entry);
        });
      }
      if (status) status.textContent = "Latest release: " + latest.tag_name + " · Updated from GitHub";
    } catch (_) {
      if (status) status.textContent = "Release details are temporarily unavailable. Use the GitHub links below for current downloads and changes.";
    }
  }
  refresh();
  setInterval(function () { if (!document.hidden) refresh(); }, 300000);
})();
