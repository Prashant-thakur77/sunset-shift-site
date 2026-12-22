/** Milliseconds between two log lines while the night plays. */
const BEAT = 130;

/**
 * Plays a night on the station board: each log line moves its module's lamp to the station it
 * reached and gives it its state. The page opens on the finished night; the first press starts at
 * the beginning. The slider goes to any moment of the night.
 */
export function wireReplay(root: HTMLElement): void {
  const lines = [...root.querySelectorAll<HTMLLIElement>(".register li")];
  const register = root.querySelector<HTMLElement>(".register");
  const run = root.querySelector<HTMLButtonElement>('[data-replay="run"]');
  const step = root.querySelector<HTMLButtonElement>('[data-replay="step"]');
  const scrub = root.querySelector<HTMLInputElement>('[data-replay="scrub"]');
  const time = root.querySelector<HTMLOutputElement>('[data-replay="time"]');
  const stations = [...root.querySelectorAll<HTMLButtonElement>(".yd-st")];
  if (lines.length === 0 || register === null || run === null || step === null) return;
  if (scrub === null || time === null) return;
  const piles = stations.map((s) => s.querySelector<HTMLElement>(".yd-pile"));
  const counts = stations.map((s) => s.querySelector<HTMLElement>(".yd-n"));
  const lamps = new Map(
    [...root.querySelectorAll<HTMLElement>(".yd-pile .yl")].map((l) => [l.dataset.m ?? "", l]),
  );
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // `at` lines have been shown: 0 is before the night, `lines.length` is the finished night.
  let at = lines.length;
  let timer: number | undefined;

  const recount = () => {
    piles.forEach((p, i) => {
      const n = counts[i];
      if (p !== null && n !== null && n !== undefined) n.textContent = String(p.childElementCount);
    });
  };
  /** Sends a lamp down to the rail, along it and up onto the pile of its new station. */
  const shunt = (lamp: HTMLElement, pile: HTMLElement) => {
    const from = lamp.getBoundingClientRect();
    pile.append(lamp);
    if (still) return;
    const to = lamp.getBoundingClientRect();
    const rail = pile.getBoundingClientRect().bottom - to.bottom;
    const x = from.left - to.left;
    const y = from.top - to.top;
    lamp.animate(
      [
        { transform: `translate(${x}px, ${y}px)` },
        { transform: `translate(${x}px, ${rail}px)`, offset: 0.25 },
        { transform: `translate(0, ${rail}px)`, offset: 0.75 },
        { transform: "none" },
      ],
      { duration: 620, easing: "cubic-bezier(.22,.61,.36,1)" },
    );
  };
  const show = (line: HTMLLIElement, move: boolean) => {
    const lamp = lamps.get(line.dataset.m ?? "");
    const pile = piles[Number(line.dataset.to)];
    if (lamp === undefined || pile === null || pile === undefined) return;
    if (lamp.parentElement !== pile) {
      if (move) shunt(lamp, pile);
      else pile.append(lamp);
    }
    lamp.dataset.state = line.dataset.state ?? "queued";
  };
  const mark = () => {
    lines.forEach((li, i) => {
      li.classList.toggle("seen", i < at);
      li.classList.toggle("now", i === at - 1 && at < lines.length);
    });
    const now = lines[Math.max(0, at - 1)];
    if (now !== undefined) {
      // Only the log scrolls, never the page.
      register.scrollTop = now.offsetTop - register.offsetTop - register.clientHeight / 2;
      time.textContent = `${now.querySelector(".quiet")?.textContent ?? ""} UTC`;
    }
    scrub.value = String(at);
    recount();
  };
  const goTo = (to: number) => {
    const yard = piles[0];
    if (yard !== null && yard !== undefined && to < at) {
      for (const lamp of lamps.values()) {
        yard.append(lamp);
        lamp.dataset.state = "queued";
      }
      at = 0;
    }
    for (; at < to; at += 1) {
      const line = lines[at];
      if (line !== undefined) show(line, false);
    }
    mark();
  };
  const advance = (): boolean => {
    const line = lines[at];
    if (line === undefined) return false;
    show(line, true);
    at += 1;
    mark();
    return at < lines.length;
  };
  const stop = () => {
    window.clearInterval(timer);
    timer = undefined;
    run.textContent = at >= lines.length ? "Play the night" : "Carry on";
  };
  run.addEventListener("click", () => {
    if (timer !== undefined) return stop();
    if (at >= lines.length) goTo(0);
    run.textContent = "Hold";
    timer = window.setInterval(() => {
      if (!advance()) stop();
    }, BEAT);
  });
  step.addEventListener("click", () => {
    if (at >= lines.length) goTo(0);
    advance();
    stop();
  });
  scrub.addEventListener("input", () => {
    goTo(Number(scrub.value));
    stop();
  });

  /* The stations are tabs: a click or the arrow keys choose which one is listed below. */
  const choose = (i: number, focus: boolean) => {
    stations.forEach((s, k) => {
      s.setAttribute("aria-selected", String(k === i));
      s.tabIndex = k === i ? 0 : -1;
      const panel = document.getElementById(s.getAttribute("aria-controls") ?? "");
      if (panel !== null) panel.hidden = k !== i;
    });
    if (focus) stations[i]?.focus();
  };
  stations.forEach((s, i) => {
    s.addEventListener("click", () => choose(i, false));
    s.addEventListener("keydown", (e) => {
      const last = stations.length - 1;
      const to =
        e.key === "ArrowRight"
          ? Math.min(last, i + 1)
          : e.key === "ArrowLeft"
            ? Math.max(0, i - 1)
            : e.key === "Home"
              ? 0
              : e.key === "End"
                ? last
                : -1;
      if (to < 0) return;
      e.preventDefault();
      choose(to, true);
    });
  });
}
