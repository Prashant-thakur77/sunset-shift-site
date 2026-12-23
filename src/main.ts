import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { wireBands } from "./art/band.ts";
import { wireCap } from "./art/cap.ts";
import { wireFlap, wireHeroFlaps } from "./art/flap.ts";
import { wireHeroReplay } from "./art/heroReplay.ts";
import { wireHorizon } from "./art/horizon.ts";
import { wireBlock, wireGauge, wireStationClock, wireToken } from "./art/instruments.ts";
import { wireLever } from "./art/lever.ts";
import { wirePlug } from "./art/plug.ts";
import { wireKills } from "./art/tally.ts";
import { wireTimeCard } from "./art/timecard.ts";
import { wireFind } from "./find.ts";
import { wireReplay } from "./replay.ts";

wireFind();

gsap.registerPlugin(ScrollTrigger);

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const OUT = "expo.out";

/* Smooth scroll, driven from the GSAP ticker. Off for reduced motion. */
let lenis: Lenis | null = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.12 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis?.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* Header: hides past 120 px going down, returns going up. */
const hdr = document.querySelector<HTMLElement>("[data-hdr]");
let lastY = window.scrollY;
window.addEventListener(
  "scroll",
  () => {
    const y = window.scrollY;
    if (hdr !== null && !hdr.classList.contains("open"))
      hdr.classList.toggle("hidden", y > 120 && y > lastY);
    lastY = y;
  },
  { passive: true },
);
// A header that holds keyboard focus is always on screen.
hdr?.addEventListener("focusin", () => hdr.classList.remove("hidden"));

/* Menu: text button, page goes inert, Escape closes, focus moves in and back. */
const btn = document.querySelector<HTMLButtonElement>("[data-menu-btn]");
const menu = document.querySelector<HTMLElement>("[data-menu]");
const main = document.querySelector<HTMLElement>("main");
const setMenu = (open: boolean) => {
  if (btn === null || menu === null) return;
  btn.setAttribute("aria-expanded", String(open));
  btn.textContent = open ? "Close" : "Menu";
  menu.hidden = !open;
  hdr?.classList.toggle("open", open);
  for (const el of [main, document.querySelector("footer")]) {
    if (el instanceof HTMLElement) el.inert = open;
  }
  if (open) {
    lenis?.stop();
    menu.querySelector("a")?.focus();
    if (!reduced)
      gsap.from(menu.querySelectorAll("li"), {
        y: 14,
        opacity: 0,
        duration: 0.2,
        stagger: 0.03,
        ease: "power3.out",
      });
  } else {
    lenis?.start();
    btn.focus();
  }
};
btn?.addEventListener("click", () => setMenu(btn.getAttribute("aria-expanded") !== "true"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && btn?.getAttribute("aria-expanded") === "true") setMenu(false);
});

/* Live clock: UTC, the time zone of the night window, the seconds move like a station clock (sweep, then wait). */
const clock = document.querySelector<HTMLElement>("[data-clock-t]");
if (clock !== null) {
  const tick = () => {
    clock.textContent = new Date().toLocaleTimeString("en-GB", { hour12: false, timeZone: "UTC" });
  };
  tick();
  window.setInterval(tick, 1000);
}

/* Blind: drops on leaving, lifts on arriving. A click never costs more than about 1 s. */
const blind = document.querySelector<HTMLElement>("[data-blind]");
const KEY = "ss-blind";
// Where the browser runs cross-page view transitions, the wipe in the stylesheet is the move and
// the blind would only add a blank frame; elsewhere the blind is the fallback.
const crossPageVT = "PageRevealEvent" in window;
if (blind !== null && !reduced && !crossPageVT) {
  if (sessionStorage.getItem(KEY) === "1") {
    sessionStorage.removeItem(KEY);
    gsap.set(blind, { scaleY: 1, transformOrigin: "bottom" });
    gsap.to(blind, { scaleY: 0, duration: 0.5, ease: "expo.inOut", delay: 0.05 });
  }
  document.addEventListener("click", (e) => {
    const a = (e.target as Element | null)?.closest("a");
    if (
      a === null ||
      a === undefined ||
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      a.target === "_blank"
    )
      return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname === location.pathname) return;
    e.preventDefault();
    sessionStorage.setItem(KEY, "1");
    gsap.set(blind, { transformOrigin: "top" });
    gsap.to(blind, {
      scaleY: 1,
      duration: 0.5,
      ease: "expo.inOut",
      onComplete: () => location.assign(url.href),
    });
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) gsap.set(blind, { scaleY: 0 });
  });
}

/* Entrances. Start states are set here, so the page reads fine without script. */
const mm = gsap.matchMedia();
mm.add("(prefers-reduced-motion: no-preference)", () => {
  const hero = document.querySelector(".hero");
  if (hero !== null) {
    const lines = hero.querySelectorAll(".ln");
    for (const ln of lines) {
      const mask = document.createElement("span");
      mask.style.cssText = "display:block;overflow:hidden;padding-bottom:0.04em";
      ln.replaceWith(mask);
      mask.append(ln);
    }
    const tl = gsap.timeline({ defaults: { ease: OUT } });
    tl.from(lines, { yPercent: 108, duration: 0.9, stagger: 0.09 }, 0.1)
      .from("[data-readout]", { y: 12, opacity: 0, duration: 0.64 }, 0.2)
      .from(
        hero.querySelectorAll("[data-intro]"),
        { y: 12, opacity: 0, duration: 0.64, stagger: 0.08 },
        0.3,
      );
    const rails = hero.querySelectorAll<SVGGeometryElement>(".rail");
    if (rails.length > 0) {
      gsap.set(rails, { strokeDasharray: 1, strokeDashoffset: 1 });
      tl.to(rails, { strokeDashoffset: 0, duration: 1.2, stagger: 0.05 }, 0.2);
      tl.from(
        hero.querySelectorAll(".lamp-c, .gate-lamp"),
        {
          scale: 0,
          transformOrigin: "center",
          duration: 0.32,
          stagger: 0.06,
          ease: "back.out(1.4)",
        },
        0.9,
      );
    }
  }
  for (const h of document.querySelectorAll<HTMLElement>("main [data-split]:not(.hero-t)")) {
    const mask = document.createElement("div");
    mask.className = "split-mask";
    mask.style.overflow = "hidden";
    h.replaceWith(mask);
    mask.append(h);
    gsap.from(h, {
      yPercent: 105,
      duration: 0.9,
      ease: OUT,
      scrollTrigger: { trigger: mask, start: "top 88%", once: true },
    });
  }
  ScrollTrigger.batch("[data-reveal]", {
    start: "top 88%",
    once: true,
    onEnter: (els) =>
      gsap.from(els, { y: 12, opacity: 0, duration: 0.64, stagger: 0.06, ease: "power3.out" }),
  });
  for (const s of document.querySelectorAll<HTMLElement>(".stamp")) {
    gsap.from(s, {
      scale: 1.25,
      opacity: 0,
      duration: 0.12,
      ease: "power4.in",
      scrollTrigger: { trigger: s, start: "top 85%", once: true },
      onComplete: () => {
        gsap.fromTo(s, { y: 2 }, { y: 0, duration: 0.12, ease: "power2.out" });
      },
    });
  }
  const ftrHand = document.querySelector("[data-ftr-mark] .mark-hand");
  const ftrTab = document.querySelector("[data-ftr-mark] .mark-tab");
  if (ftrHand !== null && ftrTab !== null) {
    ScrollTrigger.create({
      trigger: "[data-footer]",
      start: "top 75%",
      once: true,
      onEnter: () => {
        gsap.to(ftrHand, {
          rotation: 23,
          svgOrigin: "50 66",
          duration: 0.2,
          ease: "back.out(1.2)",
          delay: 0.15,
        });
        gsap.to(ftrTab, { attr: { fill: "var(--plate-green)" }, duration: 0.01, delay: 0.3 });
      },
    });
  }
});

/* The ground turns from night to dawn paper at sunrise and stays dawn to the footer. Before it,
   a low sun glow rises with the scroll so the change is a sunrise, not a switch. */
for (const s of document.querySelectorAll<HTMLElement>("[data-ground-switch]")) {
  ScrollTrigger.create({
    trigger: s,
    start: "top 55%",
    onEnter: () => {
      document.body.dataset.ground = s.dataset.groundSwitch ?? "night";
    },
    onLeaveBack: () => {
      delete document.body.dataset.ground;
    },
  });
  if (!reduced) {
    const sky = document.createElement("div");
    sky.className = "sky";
    sky.setAttribute("aria-hidden", "true");
    document.body.prepend(sky);
    gsap.fromTo(
      sky,
      { opacity: 0 },
      {
        opacity: 1,
        ease: "none",
        scrollTrigger: { trigger: s, start: "top 220%", end: "top 55%", scrub: 0.6 },
      },
    );
  }
}

for (const el of document.querySelectorAll<HTMLElement>(".interlock")) wireLever(el);
wireBlock();
wireGauge();
wireStationClock();
wireToken();
wirePlug(reduced);
wireHeroReplay(reduced);
wireHeroFlaps(reduced);
wireHorizon(reduced);
wireBands(reduced);
wireKills();
wireTimeCard(reduced);
for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href="#home-lever"]')) {
  a.addEventListener("click", () => {
    const lever = document.querySelector("#home-lever");
    window.setTimeout(() => lever?.dispatchEvent(new Event("lever-hint")), reduced ? 100 : 1100);
  });
}
wireCap(reduced);
// The gate lamps come on one by one as the lever frame scrolls in; the person's lamp stays amber.
const lvFrame = document.querySelector<HTMLElement>("[data-lv-frame]");
if (lvFrame !== null && !reduced) {
  lvFrame.classList.add("lv-dark");
  ScrollTrigger.create({
    trigger: lvFrame,
    start: "top 75%",
    once: true,
    onEnter: () => lvFrame.classList.remove("lv-dark"),
  });
}
wireFlap(reduced);
// The night strip: the shift band runs from clock-out to sunrise as it comes into view.
const nsBand = document.querySelector<HTMLElement>("[data-ns-band]");
if (nsBand !== null && !reduced) {
  gsap.from(nsBand, {
    scaleX: 0,
    duration: 1.4,
    ease: "power2.inOut",
    scrollTrigger: { trigger: nsBand, start: "top 85%", once: true },
  });
}

/* Copy buttons on code blocks: the text of the block, as shown. */
for (const pre of document.querySelectorAll<HTMLElement>("pre[data-copy]")) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "copy-btn";
  b.textContent = "Copy";
  b.addEventListener("click", async () => {
    const text = pre.querySelector("code")?.textContent ?? "";
    try {
      await navigator.clipboard.writeText(text);
      b.textContent = "Copied";
    } catch {
      b.textContent = "Select and copy";
    }
    window.setTimeout(() => {
      b.textContent = "Copy";
    }, 1600);
  });
  pre.append(b);
}

const watchEl = document.querySelector<HTMLElement>(".watch");
if (watchEl !== null) wireReplay(watchEl);
