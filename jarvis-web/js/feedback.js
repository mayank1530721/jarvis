// Click feedback for every button: it dips while pressed, flashes a ring when the click registers, and when
// nothing on screen changes within a moment it says so ("Working on: ...") so a slow job never looks ignored.
(function () {
  "use strict";
  if (typeof document === "undefined") return;
  var SEL = "button, .act-card, a.lig, .lig a, [role=button]";
  var QUIET = "#send, #box, #clock, [data-quiet], .mini, .copy, form button.mic";
  var NOISE = "#clock, #uptime, #hudUptime, #timers, #toBottom, #sysChip, .hud-corner, .hud-readout, #clickToast, [data-ticking]";
  var toast = null, toastTimer = 0, hideTimer = 0, obs = null;
  function ensureToast() {
    if (toast) return toast;
    toast = document.createElement("div"); toast.id = "clickToast"; toast.setAttribute("role", "status"); toast.setAttribute("aria-live", "polite"); toast.hidden = true;
    document.body.appendChild(toast); return toast;
  }
  if (document.body) ensureToast(); else document.addEventListener("DOMContentLoaded", ensureToast);   // made up front so adding it later is not mistaken for a screen change
  function label(b) { var t = (b.getAttribute("aria-label") || b.textContent || b.title || "").replace(/\s+/g, " ").trim(); return t.length > 44 ? t.slice(0, 44) + "..." : t; }
  function hide() { clearTimeout(toastTimer); clearTimeout(hideTimer); if (obs) { obs.disconnect(); obs = null; } if (toast) toast.hidden = true; }
  function pressTarget(e) { var b = e.target && e.target.closest ? e.target.closest(SEL) : null; return b && !b.disabled && b.getAttribute("aria-disabled") !== "true" ? b : null; }

  document.addEventListener("pointerdown", function (e) {
    var b = pressTarget(e); if (!b) return;
    b.classList.add("is-pressed");
    var off = function () { b.classList.remove("is-pressed"); document.removeEventListener("pointerup", off, true); document.removeEventListener("pointercancel", off, true); };
    document.addEventListener("pointerup", off, true); document.addEventListener("pointercancel", off, true);
    setTimeout(off, 1200);
  }, true);

  document.addEventListener("click", function (e) {
    var b = pressTarget(e); if (!b) return;
    b.classList.remove("is-ok"); void b.offsetWidth; b.classList.add("is-ok");
    setTimeout(function () { b.classList.remove("is-ok"); }, 520);
    if (b.matches(QUIET) || b.closest("#clickToast")) return;
    hide();
    var changed = false, name = label(b);
    obs = new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var t = list[i].target, el = t.nodeType === 1 ? t : t.parentElement;
        if (!el || el === b || (el.closest && el.closest(NOISE))) continue;
        if (list[i].type === "attributes" && el.getAttribute(list[i].attributeName) === list[i].oldValue) continue;   // set to the same value: nothing changed
        changed = true; hide(); return;
      }
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["open", "hidden", "disabled"], attributeOldValue: true });
    toastTimer = setTimeout(function () {
      if (changed || !name) return;
      var t = ensureToast(); t.textContent = "Clicked: " + name + " - working..."; t.hidden = false;
      hideTimer = setTimeout(function () { t.textContent = "Still working: " + name + " (some jobs take a minute)"; hideTimer = setTimeout(hide, 9000); }, 6000);
    }, 450);
    setTimeout(function () { if (!toast || toast.hidden) { if (obs) { obs.disconnect(); obs = null; } } }, 700);
  }, true);
})();
