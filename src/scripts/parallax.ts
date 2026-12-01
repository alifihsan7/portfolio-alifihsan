/* Scroll-linked entrances, in the manner of the reference page but without pinning: the page always scrolls normally.
   Each [data-scene] gets --in, from 0 (just entering the bottom of the screen) to 1 (settled). It runs backwards too.
   The movement itself is written in CSS under html.parallax. */
export function startParallax() {
  const scenes = Array.from(document.querySelectorAll<HTMLElement>("[data-scene]"))
    .map((el) => ({ el, now: -1, goal: 0, held: false }));
  if (!scenes.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.classList.add("parallax");

  let frame = 0;
  const step = () => {
    frame = 0;
    let moving = false;
    // On a tall screen the last block may never travel far enough up, so the end of the page settles everything.
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    for (const s of scenes) {
      const top = s.el.getBoundingClientRect().top;
      s.goal = s.held || (atEnd && top < innerHeight) ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.98 - top) / (innerHeight * 0.45)));
      // The first frame lands directly, so a page opened part-way down does not replay the entrance.
      const next = s.now < 0 ? s.goal : s.now + (s.goal - s.now) * 0.18;
      const value = Math.abs(s.goal - next) < 0.002 ? s.goal : next;
      if (value !== s.now) {
        s.now = value;
        s.el.style.setProperty("--in", value.toFixed(3));
      }
      if (value !== s.goal) moving = true;
    }
    if (moving) frame = requestAnimationFrame(step);
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(step); };
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", wake, { passive: true });
  // A scene can move without a scroll, for example when a filter changes the height above it.
  new ResizeObserver(wake).observe(document.body);
  // Keyboard users must never land on something still hidden mid-entrance.
  for (const s of scenes) {
    s.el.addEventListener("focusin", (e) => {
      if (!(e.target as HTMLElement).matches(":focus-visible")) return;
      s.held = true;
      s.now = -1;
      wake();
    });
    s.el.addEventListener("focusout", () => { s.held = false; wake(); });
  }
  step();
}
