/* Progressive enhancement: the site reads fine without any of this. */
import { makeFacets, matches, readItem } from "./facets";
import { startParallax } from "./parallax";

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(sel));

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

/* Theme toggle (per-viewer convenience) */
$("#theme-toggle")?.addEventListener("click", () => {
  const root = document.documentElement;
  const attr = root.getAttribute("data-theme");
  const current = attr || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  const next = current === "dark" ? "light" : "dark";
  root.setAttribute("data-theme", next);
  try { localStorage.setItem("theme", next); } catch { /* storage may be blocked */ }
});

/* Reading progress bar */
const progress = $(".progress");
const onScroll = () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  progress?.style.setProperty("--p", max > 0 ? String(Math.min(1, scrollY / max)) : "0");
};
addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* Scroll reveal, with a count-up for numeric stats */
const countUp = (el: HTMLElement) => {
  const target = Number(el.dataset.count);
  if (reduced || !Number.isFinite(target)) return;
  const start = performance.now();
  const dur = 1100;
  const tick = (t: number) => {
    const k = Math.min(1, (t - start) / dur);
    el.textContent = String(Math.round(target * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(tick);
  };
  el.textContent = "0";
  requestAnimationFrame(tick);
};
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const el = e.target as HTMLElement;
    el.classList.add("is-in");
    setTimeout(() => el.classList.add("settled"), 1400);
    $$<HTMLElement>("[data-count]", el).forEach(countUp);
    if (el.matches("[data-count]")) countUp(el);
    io.unobserve(el);
  }
}, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
$$(".reveal").forEach((el) => io.observe(el));

/* Hero mosaic: --u goes from 0 to 1 as the hero scrolls away. The page itself scrolls normally. */
const hero = $<HTMLElement>("[data-hero]");
if (hero && !reduced) {
  const unfurl = () => {
    const u = Math.min(1, Math.max(0, scrollY / (hero.offsetHeight || 1)));
    hero.style.setProperty("--u", u.toFixed(3));
  };
  addEventListener("scroll", unfurl, { passive: true });
  unfurl();
}

/* Project gallery: two rows drift in opposite directions. It waits while someone points at a card,
   tabs into it or swipes it, and it stops entirely with the pause button or reduced motion. */
const gallery = $<HTMLElement>("[data-gallery]");
const motionBtn = $<HTMLButtonElement>("[data-motion]");
if (gallery && motionBtn && !reduced) {
  motionBtn.hidden = false;
  type Track = { lane: HTMLElement; dir: number; pos: number; resumeAt: number };
  const known = new WeakMap<HTMLElement, Track>();
  const tracks = () => $$<HTMLElement>(".lane-strip", gallery).map((lane, i) => {
    let track = known.get(lane);
    if (!track) known.set(lane, (track = { lane, dir: i % 2 ? -1 : 1, pos: -1, resumeAt: 0 }));
    return track;
  });
  let paused = false, visible = false, last = 0, raf = 0, touching = false, touchEnd = 0;
  /* While a finger is on the rows the loop must not write scrollLeft: on phones that fights the swipe and the page
     will not scroll up or down. Hold until the finger lifts, then give a fling time to settle. */
  gallery.addEventListener("touchstart", () => { touching = true; }, { passive: true });
  const lift = () => { touching = false; touchEnd = performance.now(); };
  gallery.addEventListener("touchend", lift, { passive: true });
  gallery.addEventListener("touchcancel", lift, { passive: true });
  const tick = (now: number) => {
    const elapsed = last ? Math.min(now - last, 48) : 0;
    last = now;
    // Only a card under the mouse holds the rows. The gaps around the cards do not.
    const onCard = finePointer && !!gallery.querySelector(".group a:hover");
    const held = touching || now - touchEnd < 1200;
    for (const t of tracks()) {
      const period = (t.lane.firstElementChild as HTMLElement).offsetWidth;
      if (!period) continue;
      if (t.pos < 0) {
        // A row put back where it was (see restoreRows) carries on from there.
        const start = t.lane.dataset.start;
        t.pos = start ? Number(start) % period : t.dir > 0 ? 0 : period;
        t.lane.scrollLeft = t.pos;
      }
      // A scroll the loop did not make came from the visitor: follow it, then wait.
      if (Math.abs(t.lane.scrollLeft - t.pos) > 2) { t.pos = t.lane.scrollLeft; t.resumeAt = now + 1500; }
      if (held || now < t.resumeAt || onCard || gallery.matches(":focus-within")) continue;
      t.pos = (t.pos + t.dir * elapsed * 0.03 + period) % period;
      t.lane.scrollLeft = t.pos;
    }
    raf = requestAnimationFrame(tick);
  };
  const sync = () => {
    cancelAnimationFrame(raf);
    last = 0;
    if (visible && !paused) raf = requestAnimationFrame(tick);
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(gallery);
  motionBtn.addEventListener("click", () => {
    paused = !paused;
    motionBtn.textContent = (paused ? motionBtn.dataset.resume : motionBtn.dataset.pause) || "";
    sync();
  });
}


/* Touch screens: the rows are not native scrollers there (see ProjectGallery.astro), so the browser keeps every
   up/down swipe for the page. A sideways swipe is handled here: the row follows the finger and keeps a little
   momentum. While the copies are shown the row wraps, so it never runs out. */
if (gallery) {
  let swipe: { lane: HTMLElement; id: number; x: number; y: number; base: number; on: boolean; lx: number; lt: number; v: number } | null = null;
  let fling = 0, justSwiped = false;
  const wrap = (lane: HTMLElement, v: number) => {
    const groups = lane.children;
    const period = (groups[0] as HTMLElement | undefined)?.offsetWidth || 0;
    const loops = groups.length > 1 && (groups[1] as HTMLElement).offsetWidth > 0;
    lane.scrollLeft = loops && period ? ((v % period) + period) % period : v;
  };
  gallery.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" || swipe) return;
    const lane = (e.target as Element).closest<HTMLElement>(".lane-strip");
    if (!lane || getComputedStyle(lane).overflowX !== "hidden") return;
    cancelAnimationFrame(fling);
    swipe = { lane, id: e.pointerId, x: e.clientX, y: e.clientY, base: lane.scrollLeft, on: false, lx: e.clientX, lt: e.timeStamp, v: 0 };
  });
  gallery.addEventListener("pointermove", (e) => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const dx = e.clientX - swipe.x;
    if (!swipe.on) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - swipe.y)) return;
      swipe.on = true;
      swipe.x = e.clientX;
      swipe.base = swipe.lane.scrollLeft;
      return;
    }
    const dt = e.timeStamp - swipe.lt;
    if (dt > 0) swipe.v = 0.7 * ((swipe.lx - e.clientX) / dt) + 0.3 * swipe.v;
    swipe.lx = e.clientX;
    swipe.lt = e.timeStamp;
    wrap(swipe.lane, swipe.base - dx);
  });
  const end = (e: PointerEvent) => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const { lane, on } = swipe;
    let v = e.type === "pointerup" && on ? swipe.v : 0;
    swipe = null;
    if (!on) return;
    justSwiped = true;
    setTimeout(() => { justSwiped = false; }, 50);
    let last = performance.now();
    const glide = (now: number) => {
      const dt = Math.min(now - last, 48);
      last = now;
      v *= Math.pow(0.995, dt);
      if (Math.abs(v) < 0.02) return;
      wrap(lane, lane.scrollLeft + v * dt);
      fling = requestAnimationFrame(glide);
    };
    fling = requestAnimationFrame(glide);
  };
  gallery.addEventListener("pointerup", end);
  gallery.addEventListener("pointercancel", end);
  // A swipe that ends on a card must not open it.
  gallery.addEventListener("click", (e) => { if (justSwiped) { e.preventDefault(); e.stopPropagation(); } }, true);
}


/* 3D view: the projects stand in a circle. Nothing turns until the visitor drags, presses an arrow or picks a card. */
const ringRoot = $<HTMLElement>("[data-ring]");
const makeRing = (root: HTMLElement) => {
  const SLOTS = 9;
  const stage = $<HTMLElement>("[data-stage]", root)!;
  const ring = $<HTMLElement>("[data-ring-items]", root)!;
  const all = $$<HTMLElement>("li", ring);
  let items = all, turn = 0, drag = 0, startX = 0, pressed = false, moved = false, radius = 0;
  const index = () => ((turn % items.length) + items.length) % items.length;
  const draw = () => {
    if (root.hidden) return;
    const n = items.length;
    /* From eight cards up they close a full circle. With fewer, a full circle would push the neighbours behind
       the viewer, so the angle between cards stays fixed and they form an arc around the front one. */
    const arc = n < SLOTS - 1;
    const step = 360 / (arc ? SLOTS : n);
    const width = all.find((li) => !li.hidden)?.offsetWidth || 400;
    // The extra gap leaves room for the enlarged front card.
    radius = Math.round((width / 2 + width * 0.2) / Math.tan(Math.PI / (arc ? SLOTS : n)));
    const angle = arc ? 0 : -turn * step + drag;
    const zoom = Number(getComputedStyle(stage).getPropertyValue("--zoom")) || 1;
    const depth = parseFloat(getComputedStyle(stage).perspective) || 1600;
    const lift = Math.round(depth * (1 - 1 / zoom));
    ring.style.transform = `translateZ(${-radius}px) rotateY(${angle}deg)`;
    items.forEach((li, i) => {
      // Places from the front: negative is left, positive is right.
      let place = (((i - index()) % n) + n) % n;
      if (place > n / 2) place -= n;
      const own = arc ? place * step + drag : i * step;
      const away = Math.abs(((((own + angle) % 360) + 540) % 360) - 180);
      const front = i === index();
      // In an arc a card can wrap from one end to the other. It reappears there instead of sweeping across the front.
      const wrapped = arc && li.dataset.place !== undefined && Math.abs(place - Number(li.dataset.place)) > 1 && Math.sign(place) !== Math.sign(Number(li.dataset.place));
      if (arc) li.dataset.place = String(place);
      else delete li.dataset.place;
      if (wrapped) li.style.transition = "none";
      // The front card steps toward the viewer and perspective enlarges it. Scaling it instead left it clipped.
      li.style.transform = `rotateY(${own}deg) translateZ(${radius + (front ? lift : 0)}px)`;
      li.style.visibility = away > 95 ? "hidden" : "visible";
      li.classList.toggle("front", front);
      const opacity = away < step / 2 ? 1 : away < step * 1.5 ? 0.75 : 0.45;
      li.style.opacity = String(opacity);
      if (wrapped) {
        void li.offsetWidth; // apply the jump before easing comes back
        li.style.removeProperty("transition");
        if (!reduced) li.animate([{ opacity: 0 }, { opacity }], 450);
      }
      li.querySelector("a")!.tabIndex = front ? 0 : -1;
    });
    const name = $("[data-ring-name]", root)!;
    const current = items[index()].dataset.name || "";
    if (name.textContent !== current) name.textContent = current;
    // Cards differ a little in height: give them all the tallest one's, then size the stage around the front card.
    all.forEach((li) => { li.querySelector("a")!.style.minHeight = ""; });
    const tallest = Math.max(...items.map((li) => li.offsetHeight));
    items.forEach((li) => { li.querySelector("a")!.style.minHeight = tallest + "px"; });
    stage.style.height = Math.ceil(tallest * zoom) + 56 + "px";
  };
  const go = (by: number) => { turn += by; draw(); };
  const bring = (i: number) => {
    let by = (i - index() + items.length) % items.length;
    if (by > items.length / 2) by -= items.length;
    go(by);
  };
  $("[data-ring-prev]", root)?.addEventListener("click", () => go(-1));
  $("[data-ring-next]", root)?.addEventListener("click", () => go(1));
  stage.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    go(e.key === "ArrowLeft" ? -1 : 1);
    stage.focus({ preventScroll: true });
  });
  // A click on a side card turns it to the front. A click on the front card opens it.
  all.forEach((li) => li.querySelector("a")!.addEventListener("click", (e) => {
    if (moved && e.detail !== 0) { e.preventDefault(); return; }
    const i = items.indexOf(li);
    if (i !== index()) { e.preventDefault(); bring(i); }
  }));
  stage.addEventListener("pointerdown", (e) => { if (e.button === 0) { pressed = true; moved = false; startX = e.clientX; } });
  stage.addEventListener("pointermove", (e) => {
    if (!pressed) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > 6) { moved = true; stage.setPointerCapture(e.pointerId); stage.classList.add("dragging"); }
    if (moved) { drag = dx * 0.18; draw(); }
  });
  const release = () => {
    if (!pressed) return;
    pressed = false;
    stage.classList.remove("dragging");
    if (moved) { turn -= Math.round(drag / (360 / Math.max(items.length, SLOTS))); drag = 0; draw(); }
  };
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);
  stage.addEventListener("pointerleave", () => { if (!moved) pressed = false; });
  addEventListener("resize", draw, { passive: true });
  return {
    draw,
    setItems(ids: Set<string>) {
      all.forEach((li) => { li.hidden = !ids.has(li.dataset.id || ""); });
      items = all.filter((li) => !li.hidden);
      all.forEach((li) => { delete li.dataset.place; li.classList.remove("front"); });
      turn = 0;
      $$<HTMLButtonElement>("[data-ring-prev], [data-ring-next]", root).forEach((b) => { b.disabled = items.length < 2; });
      draw();
    },
  };
};
const ringView = ringRoot ? makeRing(ringRoot) : null;
const syncPause = () => {
  const button = $<HTMLButtonElement>("[data-motion]");
  if (button) button.hidden = reduced || !ringRoot?.hidden || !$("[data-gallery] .lane-strip");
};

/* Home: the visitor chooses between the two slow rows and the 3D circle. The choice is remembered. */
const views = $<HTMLElement>("[data-views]");
if (views && ringRoot && ringView) {
  views.hidden = false;
  const buttons = $$<HTMLButtonElement>("button[data-view]", views);
  const rows = $<HTMLElement>("[data-gallery]")!;
  const pause = $<HTMLButtonElement>("[data-motion]");
  const apply = (ringOn: boolean) => {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.view === "ring") === ringOn)));
    rows.hidden = ringOn;
    ringRoot.hidden = !ringOn;
    syncPause();
    if (ringOn) ringView.draw();
  };

  /* Smart animate: a project's card in one view gets the same transition name as its card in
     the other, so the browser moves and resizes it from one place to the other. Everything else cross-fades. */
  const pictures = (ringOn: boolean) => {
    const links = ringOn
      ? $$<HTMLAnchorElement>("li", ringRoot).filter((li) => !li.hidden && li.style.visibility !== "hidden").map((li) => $<HTMLAnchorElement>("a", li)!)
      : $$<HTMLAnchorElement>("li a", rows);
    // The rows repeat each project to loop, and a name may be used once: keep the copy nearest the middle of the screen.
    const best = new Map<string, { el: HTMLElement; distance: number }>();
    for (const link of links) {
      const el = link;
      const r = el.getBoundingClientRect();
      if (r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight) continue;
      const id = link.pathname.split("/").filter(Boolean).pop()!;
      const distance = Math.abs(r.left + r.width / 2 - innerWidth / 2);
      const held = best.get(id);
      if (!held || distance < held.distance) best.set(id, { el, distance });
    }
    return best;
  };
  const named = new Set<HTMLElement>();
  const unname = () => { named.forEach((el) => el.style.removeProperty("view-transition-name")); named.clear(); };
  const name = (ringOn: boolean) => pictures(ringOn).forEach(({ el }, id) => {
    el.style.setProperty("view-transition-name", "shot-" + id);
    named.add(el);
  });
  let latest = 0;
  const animate = (ringOn: boolean) => {
    const doc = document as Document & { startViewTransition?: (update: () => Promise<void>) => { finished: Promise<void>; ready: Promise<void> } };
    if (reduced || !doc.startViewTransition || ringRoot.hidden !== ringOn) return apply(ringOn);
    const run = ++latest;
    const root = document.documentElement;
    root.classList.add("switching");
    unname();
    name(!ringOn);
    const transition = doc.startViewTransition(async () => {
      unname();
      // The ring's own easing waits, so the browser measures where each picture ends up.
      ringRoot.classList.add("instant");
      apply(ringOn);
      name(ringOn);
      // Pictures in the view that was hidden may not be decoded yet. Wait briefly so they do not arrive blank.
      const loading = [...named].flatMap((el) => $$<HTMLImageElement>("img", el)).map((img) => {
        img.loading = "eager";
        return img.decode().catch(() => {});
      });
      await Promise.race([Promise.all(loading), new Promise((done) => setTimeout(done, 400))]);
    });
    // A quick second click skips the running transition; only the newest one cleans up.
    transition.ready.catch(() => {});
    transition.finished.catch(() => {}).finally(() => {
      if (run !== latest) return;
      unname();
      root.classList.remove("switching");
      ringRoot.classList.remove("instant");
    });
  };
  const pick = (view: string) => {
    animate(view === "ring");
    try { localStorage.setItem("view", view === "ring" ? "ring" : "rows"); } catch { /* storage may be blocked */ }
  };
  buttons.forEach((b) => b.addEventListener("click", () => pick(b.dataset.view!)));
  let saved: string | null = null;
  try { saved = localStorage.getItem("view"); } catch { /* storage may be blocked */ }
  if (saved === "ring") apply(true);
}

/* Home: the filters above the cards. */
const homeFacets = $<HTMLElement>("[data-facets]");
const board = $<HTMLElement>("[data-gallery]");
if (homeFacets && board) {
  homeFacets.hidden = false;
  /* Rows hold each card several times so they can loop; keep one original of each, in project order. */
  const cards = $$<HTMLElement>(".group:not(.copy) li", board).map((li) => ({ li, id: li.dataset.id!, ...readItem(li) }));
  const DRIFT_FROM = 7;
  let showing = cards.map((c) => c.id).join();
  /* The drifting rows remember where they were when a project is opened, so coming back (Back button or "All work")
     finds the same card in the same place and it can shrink back into it. */
  const ROWS_KEY = "gallery-rows";
  const saveRows = () => {
    const lanes = $$<HTMLElement>(".lane-strip", board);
    if (!lanes.length) return;
    try { sessionStorage.setItem(ROWS_KEY, JSON.stringify({ ids: showing, pos: lanes.map((l) => Math.round(l.scrollLeft)) })); } catch { /* storage may be blocked */ }
  };
  const restoreRows = () => {
    let saved: { ids: string; pos: number[] } | null = null;
    try { saved = JSON.parse(sessionStorage.getItem(ROWS_KEY) || "null"); } catch { /* storage may be blocked */ }
    if (!saved || saved.ids !== showing) return;
    $$<HTMLElement>(".lane-strip", board).forEach((lane, i) => {
      const pos = saved!.pos[i];
      if (typeof pos !== "number") return;
      lane.scrollLeft = pos;
      lane.dataset.start = String(pos);
    });
  };
  board.addEventListener("click", (e) => { if ((e.target as Element).closest("a[href]")) saveRows(); });
  addEventListener("pagehide", saveRows);
  const build = (list: typeof cards) => {
    const drifts = list.length >= DRIFT_FROM;
    const shell = $<HTMLTemplateElement>(`template[data-shell="${drifts ? "drift" : "still"}"]`)!;
    const set = (shell.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLElement;
    const lane = set.firstElementChild as HTMLElement;
    const group = lane.firstElementChild as HTMLElement;
    group.remove();
    const half = Math.ceil(list.length / 2);
    const parts = drifts ? [list.slice(0, half), list.slice(half)] : [list];
    parts.forEach((part, row) => {
      const strip = row === 0 ? lane : (set.appendChild(lane.cloneNode(false)) as HTMLElement);
      for (let copy = 0; copy < (drifts ? 4 : 1); copy++) {
        const ul = group.cloneNode(false) as HTMLElement;
        if (copy) { ul.classList.add("copy"); ul.setAttribute("aria-hidden", "true"); }
        part.forEach((card) => {
          const li = card.li.cloneNode(true) as HTMLElement;
          const link = li.querySelector("a")!;
          link.style.removeProperty("view-transition-name");
          if (copy) link.tabIndex = -1;
          else link.removeAttribute("tabindex");
          ul.appendChild(li);
        });
        strip.appendChild(ul);
      }
    });
    board.replaceChildren(set);
    restoreRows();
  };
  const facets = makeFacets(homeFacets, cards, $("[data-quick-status]"), (state) => {
    const list = cards.filter((card) => matches(card, state));
    const ids = list.map((card) => card.id);
    if (ids.join() === showing) return;
    showing = ids.join();
    build(list);
    ringView?.setItems(new Set(ids));
    syncPause();
  });
  if (facets.fromAddress) homeFacets.scrollIntoView({ behavior: "auto" });
  restoreRows();
  // Used once: a later change of filters starts its rows fresh.
  try { sessionStorage.removeItem(ROWS_KEY); } catch { /* storage may be blocked */ }
}

startParallax();


/* Smart animate into a project page: the card's picture with its window bar takes the name the project page's main
   picture already has, so supporting browsers grow one into the other. Only one element may hold a name, so it is set on click.
   The way back is handled in Base.astro, which must run before the first frame. */
let opening: HTMLElement[] = [];
const releaseOpening = () => {
  opening.forEach((el) => el.style.removeProperty("view-transition-name"));
  opening = [];
};
addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || reduced) return;
  const link = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
  if (!link || link.target) return;
  const card = link.closest<HTMLElement>("[data-gallery] li, [data-ring-items] li");
  if (!card) return;
  const id = link.pathname.match(/\/work\/([^/]+)\/?$/)?.[1];
  if (!id) return;
  releaseOpening();
  const shot = link.querySelector<HTMLElement>(".shot");
  if (shot) {
    shot.style.setProperty("view-transition-name", "hero-" + id);
    shot.style.setProperty("view-transition-class", "hero");
    opening.push(shot);
  }
});
// Coming back from the browser's page cache must not leave the name behind.
addEventListener("pageshow", releaseOpening);


/* Active nav link while scrolling the home page */
const navLinks = $$<HTMLAnchorElement>("[data-nav]");
const sections = ["home", "work", "experience", "about", "contact"]
  .map((id) => document.getElementById(id))
  .filter((el): el is HTMLElement => !!el);
const homePath = document.body.dataset.home || "/";
if (location.pathname === homePath && sections.length) {
  const nav = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      navLinks.forEach((a) => {
        if (a.dataset.nav === e.target.id) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
    }
  }, { rootMargin: "-45% 0px -50% 0px" });
  sections.forEach((s) => nav.observe(s));
}

/* Lightbox for project galleries */
const dlg = $<HTMLDialogElement>("#lightbox");
const zooms = $$<HTMLButtonElement>("[data-zoom]");
if (dlg && zooms.length) {
  const img = $<HTMLImageElement>("img", dlg)!;
  const cap = $<HTMLElement>(".lb-cap", dlg)!;
  let idx = 0;
  const show = (i: number) => {
    idx = (i + zooms.length) % zooms.length;
    const src = $<HTMLImageElement>("img", zooms[idx])!;
    img.src = src.currentSrc || src.src;
    img.alt = src.alt;
    cap.textContent = zooms[idx].dataset.caption || "";
  };
  zooms.forEach((z, i) => z.addEventListener("click", () => { show(i); dlg.showModal(); }));
  $(".x", dlg)?.addEventListener("click", () => dlg.close());
  $(".p", dlg)?.addEventListener("click", () => show(idx - 1));
  $(".n", dlg)?.addEventListener("click", () => show(idx + 1));
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") show(idx - 1);
    if (e.key === "ArrowRight") show(idx + 1);
  });
}

/* Switching language keeps the reader's place. Both languages share the same markup, so the n-th block on one page
   is the same block on the other: remember which block sits at the top of the screen, and how far down, then put
   that block back in the same spot on the other side. Filters ride along in the address. */
const SPOT_KEY = "lang-spot";
const blocks = () => $$<HTMLElement>("main :is(h1, h2, h3, h4, p, li, figure, dt, dd, .plate, [data-lanyard], [data-ring])");
$<HTMLAnchorElement>("[data-lang-switch]")?.addEventListener("click", (e) => {
  const a = e.currentTarget as HTMLAnchorElement;
  a.search = location.search;
  const top = ($<HTMLElement>(".top")?.offsetHeight ?? 0) + 8;
  const list = blocks();
  const i = list.findIndex((el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > top; });
  if (i < 0 || scrollY < 40) return;
  try { sessionStorage.setItem(SPOT_KEY, JSON.stringify({ path: a.pathname, i, offset: list[i].getBoundingClientRect().top })); } catch { /* storage may be blocked */ }
});
(() => {
  let spot: { path: string; i: number; offset: number } | null = null;
  try { spot = JSON.parse(sessionStorage.getItem(SPOT_KEY) || "null"); sessionStorage.removeItem(SPOT_KEY); } catch { /* storage may be blocked */ }
  if (!spot || spot.path.replace(/\/$/, "") !== location.pathname.replace(/\/$/, "")) return;
  const place = () => {
    const el = blocks()[spot!.i];
    if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - spot!.offset, behavior: "instant" });
  };
  place();
  // The web font can change line lengths after the first layout; settle once more when it is in.
  document.fonts.ready.then(place);
})();
