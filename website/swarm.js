/* Decorative, local-only motion; no pointer coordinates leave the page. */
(function () {
  "use strict";
  var canvas = document.getElementById("cursorSwarm");
  var toggle = document.getElementById("motionToggle");
  if (!canvas || !toggle) return;
  var context = canvas.getContext("2d");
  if (!context) return;
  var preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  var finePointer = window.matchMedia("(pointer: fine)");
  var width = 1, height = 1, ratio = 1, frame = null, last = 0, elapsed = 0;
  var paused = false, pointerActive = false, pointerX = 0, pointerY = 0;
  var particles = [];
  var dark = document.documentElement.classList.contains("dark");
  var themeObserver = new MutationObserver(function () { dark = document.documentElement.classList.contains("dark"); });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  function resize() {
    width = window.innerWidth; height = window.innerHeight;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    var count = width < 700 ? 14 : 32;
    particles = Array.from({ length: count }, function (_, index) {
      var angle = index / count * Math.PI * 2;
      return { x: width / 2 + Math.cos(angle) * width * .6, y: height / 2 + Math.sin(angle) * height * .6, phase: angle, size: 1.5 + index % 3 * .6 };
    });
  }
  function stopped() { return paused || preference.matches || document.hidden; }
  function paint(now) {
    frame = null;
    if (stopped()) return;
    var dt = last ? Math.min((now - last) / 1000, .05) : 1 / 60;
    last = now; elapsed += dt;
    context.clearRect(0, 0, width, height);
    var intro = Math.max(0, 1 - elapsed / 2.2);
    var centerX = pointerActive ? pointerX : width * (.5 + Math.sin(elapsed * .23) * .28);
    var centerY = pointerActive ? pointerY : height * (.42 + Math.cos(elapsed * .29) * .18);
    var radius = pointerActive ? 24 : Math.min(width, height) * .2;
    var follow = 1 - Math.exp(-dt * (pointerActive ? 6 : 2.2));
    particles.forEach(function (particle, index) {
      var angle = particle.phase + elapsed * (.32 + index % 4 * .06);
      var orbit = radius + (index % 5) * (pointerActive ? 6 : 12) + intro * 70;
      var targetX = centerX + Math.cos(angle) * orbit;
      var targetY = centerY + Math.sin(angle * 1.3) * orbit * .7;
      var previousX = particle.x, previousY = particle.y;
      particle.x += (targetX - particle.x) * follow;
      particle.y += (targetY - particle.y) * follow;
      context.strokeStyle = dark ? "rgba(255,130,145,.24)" : "rgba(224,36,60,.2)";
      context.lineWidth = particle.size * .65;
      context.beginPath(); context.moveTo(previousX, previousY); context.lineTo(particle.x, particle.y); context.stroke();
      context.fillStyle = index % 4 === 0 ? (dark ? "rgba(255,245,247,.65)" : "rgba(180,25,51,.5)") : (dark ? "rgba(255,107,130,.6)" : "rgba(238,62,85,.46)");
      context.beginPath(); context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2); context.fill();
    });
    frame = requestAnimationFrame(paint);
  }
  function sync() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null; last = 0;
    canvas.hidden = stopped();
    toggle.hidden = preference.matches;
    toggle.textContent = paused ? "Resume effects" : "Pause effects";
    toggle.setAttribute("aria-pressed", String(!paused));
    if (!stopped()) frame = requestAnimationFrame(paint);
  }
  window.addEventListener("pointermove", function (event) {
    if (!finePointer.matches || event.pointerType === "touch") return;
    pointerActive = true; pointerX = event.clientX; pointerY = event.clientY;
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", function () { pointerActive = false; });
  window.addEventListener("blur", function () { pointerActive = false; });
  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", sync);
  preference.addEventListener("change", sync);
  toggle.addEventListener("click", function () { paused = !paused; sync(); });
  window.addEventListener("pagehide", function () { if (frame !== null) cancelAnimationFrame(frame); frame = null; themeObserver.disconnect(); });
  window.addEventListener("pageshow", function () { themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] }); sync(); });
  resize(); sync();
})();
