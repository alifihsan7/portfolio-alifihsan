/* Two filters that work together: kind of work (AI, Full-Stack, ...) and project type (internship, academic, ...).
   Used by the home gallery and the Work page. ?track= and ?type= keep the choice in the address. */
export type Facet = "kind" | "context";
export type FacetState = Record<Facet, string>;
export type FacetItem = { tracks: string[]; context: string };

const PARAMS: Record<Facet, string> = { kind: "track", context: "type" };

export const matches = (item: FacetItem, state: FacetState) =>
  (state.kind === "all" || item.tracks.includes(state.kind)) &&
  (state.context === "all" || item.context === state.context);

export const readItem = (el: HTMLElement): FacetItem => ({
  tracks: (el.dataset.tracks || "").split(" ").filter(Boolean),
  context: el.dataset.context || "",
});

export function makeFacets(root: HTMLElement, items: FacetItem[], status: HTMLElement | null, onChange: (state: FacetState) => void) {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>("button[data-facet]"));
  const count = (state: FacetState) => items.filter((item) => matches(item, state)).length;
  const find = (facet: Facet, key: string) => buttons.find((b) => b.dataset.facet === facet && b.dataset.key === key);
  let state: FacetState = { kind: "all", context: "all" };

  const set = (patch: Partial<FacetState>, announce = true) => {
    const next = { ...state, ...patch };
    (["kind", "context"] as Facet[]).forEach((facet) => { if (!find(facet, next[facet])) next[facet] = "all"; });
    // A jump or a typed address can ask for an empty pair. The choice just made wins and the other one resets.
    if (!count(next)) next[patch.kind !== undefined ? "context" : "kind"] = "all";
    state = next;
    for (const button of buttons) {
      const facet = button.dataset.facet as Facet;
      const key = button.dataset.key!;
      // Each number says how many projects that button would show next to the other filter's current choice.
      const n = count({ ...state, [facet]: key });
      const label = button.querySelector(".n");
      if (label) label.textContent = String(n);
      button.disabled = n === 0 && key !== "all";
      button.setAttribute("aria-pressed", String(state[facet] === key));
    }
    onChange(state);
    if (status && announce) {
      const names = (["kind", "context"] as Facet[]).filter((f) => state[f] !== "all").map((f) => find(f, state[f])?.dataset.label);
      status.textContent = (status.dataset.template || "")
        .replace("{n}", String(count(state)))
        .replace("{label}", names.join(", ") || find("kind", "all")?.dataset.label || "");
    }
    const url = new URL(location.href);
    (["kind", "context"] as Facet[]).forEach((facet) => {
      if (state[facet] === "all") url.searchParams.delete(PARAMS[facet]);
      else url.searchParams.set(PARAMS[facet], state[facet]);
    });
    history.replaceState(history.state, "", url);
  };

  buttons.forEach((b) => b.addEventListener("click", () => set({ [b.dataset.facet!]: b.dataset.key! })));
  const query = new URLSearchParams(location.search);
  const fromAddress = query.has(PARAMS.kind) || query.has(PARAMS.context);
  if (fromAddress) set({ kind: query.get(PARAMS.kind) || "all", context: query.get(PARAMS.context) || "all" }, false);
  return { set, fromAddress };
}
