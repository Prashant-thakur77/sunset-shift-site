/** Filters the rows of a list while the reader types, and says how many are left. */
export function wireFind(): void {
  for (const list of document.querySelectorAll<HTMLElement>("[data-list]")) {
    const input = list.querySelector<HTMLInputElement>("[data-find]");
    const found = list.querySelector<HTMLElement>("[data-found]");
    const rows = [...list.querySelectorAll<HTMLElement>("[data-row]")].map((el) => ({
      el,
      text: (el.textContent ?? "").toLowerCase(),
    }));
    if (input === null || found === null) continue;
    const all = found.textContent ?? "";
    input.addEventListener("input", () => {
      const words = input.value
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w !== "");
      let shown = 0;
      for (const r of rows) {
        const hit = words.every((w) => r.text.includes(w));
        r.el.hidden = !hit;
        if (hit) shown += 1;
      }
      found.textContent = words.length === 0 ? all : `${shown.toLocaleString("en-US")} of ${all}`;
    });
  }
}
