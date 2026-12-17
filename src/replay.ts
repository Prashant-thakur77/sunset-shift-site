const LAMP: Record<string, string> = {
  module_started: "var(--amber)",
  module_merged: "var(--merged)",
  module_refused: "var(--refused)",
  module_parked: "var(--parked)",
  module_skipped: "var(--quiet)",
};

/** Replays the register: lights each module's section as its log lines are reached. */
export function wireReplay(root: HTMLElement): void {
  const lines = [...root.querySelectorAll<HTMLLIElement>(".register li")];
  const hold = root.querySelector<HTMLButtonElement>('[data-replay="hold"]');
  const step = root.querySelector<HTMLButtonElement>('[data-replay="step"]');
  const run = root.querySelector<HTMLButtonElement>('[data-replay="run"]');
  if (lines.length === 0 || hold === null || step === null || run === null) return;
  const lamps = (key: string) =>
    root.querySelectorAll<SVGCircleElement>(`.sec[data-key="${CSS.escape(key)}"] .lamp-c`);
  let at = -1;
  let timer: number | undefined;
  const reset = () => {
    for (const c of root.querySelectorAll<SVGCircleElement>(".sec .lamp-c"))
      c.setAttribute("fill", "none");
    for (const li of lines) li.classList.remove("seen", "now");
    at = -1;
  };
  const advance = (): boolean => {
    if (at >= lines.length - 1) return false;
    lines[at]?.classList.remove("now");
    at += 1;
    const li = lines[at];
    if (li === undefined) return false;
    li.classList.add("seen", "now");
    li.scrollIntoView({ block: "nearest" });
    const fill = LAMP[li.dataset.kind ?? ""];
    if (fill !== undefined && li.dataset.where)
      for (const c of lamps(li.dataset.where)) c.setAttribute("fill", fill);
    return true;
  };
  const stop = () => {
    window.clearInterval(timer);
    timer = undefined;
    hold.setAttribute("aria-pressed", "true");
  };
  // The page opens showing the whole night; the first press starts the replay from the beginning.
  let started = false;
  const begin = () => {
    if (!started) {
      started = true;
      reset();
    }
  };
  run.addEventListener("click", () => {
    begin();
    if (at >= lines.length - 1) reset();
    hold.setAttribute("aria-pressed", "false");
    window.clearInterval(timer);
    timer = window.setInterval(() => {
      if (!advance()) stop();
    }, 280);
  });
  hold.addEventListener("click", stop);
  step.addEventListener("click", () => {
    begin();
    stop();
    advance();
  });
}
