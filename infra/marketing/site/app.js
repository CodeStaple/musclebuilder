// Footer year.
document.getElementById("yr").textContent = new Date().getFullYear();

// Embed the live 3D arena from the app (same RealAnatomyFigure + demo heatmap).
(function () {
  const frame = document.getElementById("arena-embed");
  if (!frame) return;
  const appHost = frame.dataset.appHost || "https://app.musclebuilder.io";
  frame.src = `${appHost}/embed/arena`;
})();

// Scroll-reveal: fade/slide elements in as they enter the viewport.
(function () {
  const els = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e, i) => {
        if (e.isIntersecting) {
          // tiny stagger for siblings revealed together
          setTimeout(() => e.target.classList.add("in"), Math.min(i * 60, 240));
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
  );
  els.forEach((el) => io.observe(el));
})();
