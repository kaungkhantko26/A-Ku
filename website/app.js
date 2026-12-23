/* A Ku — landing site interactions (vanilla, no dependencies) */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- theme toggle ---------- */
  var themeBtn = document.getElementById("themeToggle");
  function syncThemeButton() {
    if (!themeBtn) return;
    var dark = root.classList.contains("dark");
    themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    themeBtn.title = dark ? "Switch to light theme" : "Switch to dark theme";
  }
  if (themeBtn) {
    syncThemeButton();
    themeBtn.addEventListener("click", function () {
      var dark = !root.classList.contains("dark");
      root.classList.toggle("dark", dark);
      try { localStorage.setItem("aku-theme", dark ? "dark" : "light"); } catch {}
      syncThemeButton();
      var meta = document.getElementById("themeColor");
      if (meta) meta.setAttribute("content", dark ? "#070708" : "#ffffff");
    });
  }

  /* ---------- mobile nav ---------- */
  var menuBtn = document.getElementById("menuToggle");
  var mobileNav = document.getElementById("mobileNav");
  if (menuBtn && mobileNav) {
    function setMenu(open) {
      mobileNav.hidden = !open;
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    }
    menuBtn.addEventListener("click", function () { setMenu(mobileNav.hidden); });
    mobileNav.addEventListener("click", function (e) {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !mobileNav.hidden) { setMenu(false); menuBtn.focus(); }
    });
    window.addEventListener("resize", function () { if (window.innerWidth >= 1060) setMenu(false); });
  }

  /* ---------- hero wordmark hop ---------- */
  var heroWord = document.getElementById("heroWord");
  if (heroWord && !reduceMotion) {
    var lastHop = 0;
    function hop() {
      var now = Date.now();
      if (now - lastHop < 420) return;
      lastHop = now;
      heroWord.classList.remove("hop");
      void heroWord.offsetWidth;
      heroWord.classList.add("hop");
    }
    heroWord.addEventListener("click", hop);
    heroWord.addEventListener("mouseenter", hop);
  }

  /* ---------- rotating tagline word ---------- */
  var swapWord = document.getElementById("swapWord");
  var swapSizer = document.getElementById("swapSizer");
  var SWAP_WORDS = ["work", "code", "inbox", "research", "notes", "day"];
  if (swapWord && swapSizer) {
    var wrap = swapWord.parentElement;
    var sizerSpans = SWAP_WORDS.map(function (w) {
      var s = document.createElement("span");
      s.textContent = w;
      swapSizer.appendChild(s);
      return s;
    });

    function wordWidth(i) { return Math.ceil(sizerSpans[i].getBoundingClientRect().width) + "px"; }

    function renderWord(i, animateIn) {
      swapWord.textContent = "";
      swapWord.classList.remove("in", "out");
      var word = SWAP_WORDS[i];
      for (var c = 0; c < word.length; c++) {
        var s = document.createElement("span");
        s.style.setProperty("--i", c);
        s.textContent = word[c];
        swapWord.appendChild(s);
      }
      if (animateIn) {
        void swapWord.offsetWidth;
        swapWord.classList.add("in");
      }
    }

    function setWrapWidth(i) {
      wrap.style.width = wordWidth(i);
    }

    var idx = 0;
    setWrapWidth(0);
    renderWord(0, true);
    window.addEventListener("resize", function () {
      wrap.style.transition = "none";
      wrap.style.width = wordWidth(idx);
      requestAnimationFrame(function () { wrap.style.transition = ""; });
    });

    if (!reduceMotion) {
      var swapTimer = null;
      var swapWordTimeout = null;
      swapTimer = window.setInterval(function () {
        if (document.hidden) return;
        swapWord.classList.remove("in", "out");
        void swapWord.offsetWidth;
        swapWord.classList.add("out");
        swapWordTimeout = window.setTimeout(function () {
          idx = (idx + 1) % SWAP_WORDS.length;
          setWrapWidth(idx);
          renderWord(idx, true);
        }, 360);
      }, 3000);
      window.addEventListener("beforeunload", function () {
        clearInterval(swapTimer);
        clearTimeout(swapWordTimeout);
      });
    }
  }

  /* ---------- scripted app preview ---------- */
  var tryBtn = document.getElementById("tryPreview");
  var apMessages = document.getElementById("apMessages");
  if (tryBtn && apMessages) {
    var runId = 0;
    var timers = [];
    function later(fn, ms) { timers.push(window.setTimeout(fn, ms)); }
    function clearTimers() { timers.forEach(clearTimeout); timers = []; }

    function scrollBottom() { apMessages.scrollTop = apMessages.scrollHeight; }

    function addEl(tag, cls, html) {
      var el = document.createElement(tag);
      if (cls) el.className = cls;
      if (html != null) el.innerHTML = html;
      apMessages.appendChild(el);
      scrollBottom();
      return el;
    }

    function addTyping() {
      var t = addEl("div", "ap-typing", "<i></i><i></i><i></i>");
      return function replace(cls, text) {
        if (!t.parentNode) return null;
        t.remove();
        var b = addEl("div", cls);
        b.textContent = text;
        return b;
      };
    }

    function runScript() {
      var myRun = ++runId;
      clearTimers();
      apMessages.textContent = "";
      apMessages.classList.add("is-live");
      tryBtn.textContent = "Replay the scripted preview";

      addEl("div", "ap-day", "Today · 8:30 AM");

      later(function () {
        if (myRun !== runId) return;
        var finish = addTyping();
        later(function () {
          if (myRun !== runId) return;
          finish("ap-bubble ap-answer", "မင်္ဂလာနံနက်ခင်းပါ. While you were away: three emails need a reply, the build is green, and your 2:00 PM overlaps with the design review.");
          later(function () {
            if (myRun !== runId) return;
            var finish2 = addTyping();
            later(function () {
              if (myRun !== runId) return;
              finish2("ap-bubble ap-answer", "I drafted replies to all three and a short agenda for the review. Holding them until you say send.");

              var card = addEl("div", "ap-approval");
              card.innerHTML = '<b>Send 3 replies + move Design review</b><span>Held for your approval — nothing is sent yet.</span><div class="ap-approval-actions"><button type="button" class="ap-btn" data-approve>Approve</button><button type="button" class="ap-btn ghost" data-decline>Not now</button></div>';
              var approveBtn = card.querySelector("[data-approve]");
              var declineBtn = card.querySelector("[data-decline]");

              function settle(choice) {
                if (myRun !== runId) return;
                approveBtn.disabled = true;
                declineBtn.disabled = true;
                approveBtn.classList.add("is-done");
                declineBtn.classList.add("is-done");
                addEl("div", "ap-bubble ap-user").textContent = choice === "approve" ? "Approve" : "Not now";
                later(function () {
                  if (myRun !== runId) return;
                  var finish3 = addTyping();
                  later(function () {
                    if (myRun !== runId) return;
                    finish3("ap-bubble ap-answer", choice === "approve"
                      ? "Sent all three. The review moved to 4:00 PM and your afternoon is clear for deep work. I will flag anything that needs you before lunch."
                      : "Holding everything. Say the word when you want me to send.");
                  }, 900);
                }, 350);
              }
              approveBtn.addEventListener("click", function () { settle("approve"); });
              declineBtn.addEventListener("click", function () { settle("decline"); });
            }, 900);
          }, 500);
        }, 900);
      }, 250);
    }
    tryBtn.addEventListener("click", runScript);
  }

  /* ---------- job tabs ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".job-tab"));
  var panels = Array.prototype.slice.call(document.querySelectorAll(".job-panel"));
  if (tabs.length && panels.length) {
    function selectJob(index, focus) {
      tabs.forEach(function (t, i) {
        var on = i === index;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
      });
      panels.forEach(function (p, i) { p.hidden = i !== index; });
      if (focus) tabs[index].focus();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { selectJob(i, false); });
      tab.addEventListener("keydown", function (e) {
        var next = null;
        if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
        else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = tabs.length - 1;
        if (next !== null) { e.preventDefault(); selectJob(next, true); }
      });
    });
    tabs.forEach(function (t, i) { t.tabIndex = i === 0 ? 0 : -1; });
  }

  /* ---------- reveal on scroll ---------- */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
  if (revealEls.length) {
    if (reduceMotion || !("IntersectionObserver" in window)) {
      revealEls.forEach(function (el) { el.classList.add("is-visible"); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
      revealEls.forEach(function (el) { io.observe(el); });
    }
  }

  var copyExample = document.getElementById("copyExample");
  var example = document.getElementById("settingsExample");
  var feedback = document.getElementById("copyFeedback");
  if (copyExample && example && feedback) {
    copyExample.addEventListener("click", async function () {
      try {
        if (!navigator.clipboard) throw new Error("Clipboard unavailable");
        await navigator.clipboard.writeText(example.textContent);
        feedback.textContent = "Example copied. This illustrates the app; it is not an import configuration.";
      } catch (_) {
        feedback.textContent = "Copy unavailable. Select the example text and copy it manually.";
      }
    });
  }
  var descriptions = {
    chat: "Chat-only answers with no terminal, file editing or computer actions. Connect your supported ChatGPT account inside A Ku.",
    codex: "Work on files and code with Codex Agent. Tool access follows your bot permissions. Connect your Codex account inside A Ku.",
    claude: "Choose Claude for your assistant and connect a supported account inside A Ku. Available models and usage limits depend on your provider.",
    local: "Connect a compatible local model endpoint, such as Ollama. When the model and tools run locally, inference can stay on your device."
  };
  var providerDescription = document.getElementById("providerDescription");
  var providerButtons = Array.from(document.querySelectorAll("[data-provider]"));
  providerButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      if (!providerDescription || !descriptions[button.dataset.provider]) return;
      providerButtons.forEach(function (other) { other.setAttribute("aria-pressed", String(other === button)); });
      providerDescription.textContent = descriptions[button.dataset.provider];
    });
  });
  var backTop = document.getElementById("backTop");
  if (backTop) {
    function updateBackTop() { backTop.hidden = window.scrollY < 700; }
    window.addEventListener("scroll", updateBackTop, { passive: true });
    updateBackTop();
    backTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduceMotion ? "instant" : "smooth" }); });
  }
})();
