export const SVG_COLORS = {
  "#223b50": "ink", "#617488": "muted", "#17745c": "good",
  "#b44232": "probe", "#3569a8": "ideal", "#ac6b12": "amber",
  "#e7eff3": "grid", "#f3f7f9": "surface", "#f0f5f1": "surface",
  "#f8dcd5": "bad-area", "#f4e6c8": "warn-area", "#badfd1": "good-area",
  "#d9f0e7": "good-area", "#f9e7bf": "warn-area", "#dce8f6": "ideal-area"
};
export function svgColor(value) {
  return SVG_COLORS[value] ? `var(--figure-${SVG_COLORS[value]}, ${value})` : String(value);
}
export function initializeTheme(button, root = document.documentElement) {
  const preference = matchMedia("(prefers-color-scheme: dark)");
  let manual = false;
  const apply = dark => {
    root.dataset.theme = dark ? "dark" : "light";
    button.textContent = dark ? "Light mode" : "Dark mode";
    button.setAttribute("aria-pressed", String(dark));
  };
  apply(preference.matches);
  preference.addEventListener("change", event => {
    if (!manual) apply(event.matches);
  });
  button.addEventListener("click", () => {
    manual = true;
    apply(root.dataset.theme !== "dark");
  });
}
