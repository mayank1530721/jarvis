// Small touches that make the screen feel alive: a light that follows the pointer, a gentle tilt of the core,
// and ripples on buttons. Everything here is optional; it does nothing when the
// system asks for reduced motion, and it never runs work that would slow a small computer.
(function () {
  "use strict";
  if (typeof document === "undefined") return;
  // A small computer (4 GB or less, or two cores) gets the glow without the heavy blur so nothing stutters.
  if ((navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)) document.body.classList.add("lite");
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm) return;
  var raf = 0, px = 0, py = 0, panel = null;
  document.addEventListener("pointermove", function (e) {
    px = e.clientX; py = e.clientY; panel = e.target && e.target.closest ? e.target.closest(".panel") : null;
    if (raf) return;
    raf = requestAnimationFrame(function () {
      raf = 0;
      if (panel) { var r = panel.getBoundingClientRect(); panel.style.setProperty("--mx", (px - r.left) + "px"); panel.style.setProperty("--my", (py - r.top) + "px"); }
      var s = document.querySelector(".stage");
      if (s && window.innerWidth > 900) {
        var nx = (px / window.innerWidth - .5), ny = (py / window.innerHeight - .5);
        s.style.transform = "perspective(1100px) rotateY(" + (nx * 3.2).toFixed(2) + "deg) rotateX(" + (-ny * 2.4).toFixed(2) + "deg)";
      }
    });
  }, { passive: true });
  document.addEventListener("pointerleave", function () { var s = document.querySelector(".stage"); if (s) s.style.transform = ""; });
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest("form button, #chips button, .top button") : null;
    if (!b) return;
    var r = b.getBoundingClientRect(), d = Math.max(r.width, r.height), i = document.createElement("i");
    i.className = "ripple"; i.style.width = i.style.height = d + "px"; i.style.left = (e.clientX - r.left - d / 2) + "px"; i.style.top = (e.clientY - r.top - d / 2) + "px";
    b.appendChild(i); setTimeout(function () { i.remove(); }, 600);
  });
})();
