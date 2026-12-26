import * as core from "./core.js";
import * as model from "./model.js";
import * as diagrams from "./diagrams.js";
import { QUICK_GUIDE, buildSteps, makeReport } from "./content.js";
import { lessonSections } from "./lesson.js";
import { initializeTheme } from "./theme.js";

const $ = id => document.getElementById(id);
let inputs = { ...model.DEFAULTS };
let exact = {};
let current;
const fields = Object.keys(model.DEFAULTS);
function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}
function announce(message, bad = false) {
  $("action-status").textContent = message;
  $("action-status").style.color = bad ? "var(--figure-probe)" : "var(--green)";
}
function showError(error) {
  if (!(error instanceof model.InputError)) console.error(error);
  announce(error.message || "Unexpected error; see the browser console.", true);
}
function syncFields() {
  fields.forEach(key => { $(key).value = inputs[key]; });
  document.querySelectorAll(".unit-label").forEach(el => { el.textContent = inputs.length_unit; });
}
function setDimensions(can) {
  const k = model.LENGTH_UNITS[inputs.length_unit];
  for (const [key, value] of [["diameter", can.d], ["length", can.length], ["extension", can.extension]]) {
    inputs[key] = model.displayNumber(value / k);
    exact[key] = value;
  }
}
function draw(id, shapes, title) { diagrams.renderSvg($(id), shapes, title); }
function renderLesson() {
  const fragment = document.createDocumentFragment();
  const figures = {
    field: { geometry: diagrams.fieldGeometry, height: 370 },
    dispersion: { geometry: diagrams.dispersionGeometry, height: 430 },
    standing: { geometry: diagrams.standingGeometry, height: 380, caption: null },
    "probe-length": { geometry: diagrams.probeLengthGeometry, height: 320,
      title: "Probe wire length: measurement and ground-plane analogy", caption: null }
  };
  for (const item of lessonSections(current.band, current.design)) {
    const section = node("section", undefined, "article-block");
    section.append(node("h3", item.title), node("p", item.body),
      ...(item.paragraphs ?? []).map(paragraph => node("p", paragraph)), node("pre", item.equation),
      node("p", item.numbers, "numerical"));
    for (const key of item.figures ?? (item.figure ? [item.figure] : [])) {
      const config = figures[key];
      const figure = node("figure");
      figure.dataset.lessonFigure = key;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      diagrams.renderSvg(svg, config.geometry(current.band, current.design), config.title ?? item.title, config.height);
      figure.append(svg);
      if (config.caption !== null) {
        figure.append(node("figcaption", config.caption ?? "Ideal waveguide illustration using the current valid inputs."));
      }
      section.append(figure);
    }
    fragment.append(section);
  }
  $("lesson-content").replaceChildren(fragment);
}
function render() {
  current = model.compute(inputs, exact);
  const { band, design: des, error } = current;
  for (const key of ["diameter", "length", "extension", "frequency"]) {
    $(key).removeAttribute("aria-invalid");
    $(`${key}-error`).textContent = "";
  }
  if (error?.field && $(`${error.field}-error`)) {
    $(error.field).setAttribute("aria-invalid", "true");
    $(`${error.field}-error`).textContent = error.message;
  }
  const level = des?.level ?? (band ? "warn" : "bad");
  $("verdict").className = `verdict ${level}`;
  const title = error ? "Check your inputs" : des.action === "impossible"
    ? "This can cannot work here" : des.level === "bad" ? "This design needs a change"
    : des.level === "warn" ? "Workable, with adjustments" : "A good starting design";
  $("verdict-title").textContent = title;
  $("verdict-detail").textContent = error ? error.message
    : `${model.fmtFrequency(des.f)} | ${model.actionText(des)}`;
  [["key-distance", des?.probeDistance], ["key-probe", des?.probeLength], ["key-depth", des?.recommended]]
    .forEach(([id, value]) => { $(id).textContent = value == null ? "Unavailable" : `${value.toFixed(1)} mm`; });
  const messages = document.createDocumentFragment();
  for (const message of des?.messages ?? [{ level, text: error.message }]) {
    const item = node("li", undefined, message.level);
    item.append(node("strong", { ok: "Good", warn: "Caution", bad: "Problem" }[message.level]),
      document.createTextNode(message.text));
    messages.append(item);
  }
  $("messages").replaceChildren(messages);
  $("results").replaceChildren(...model.resultRows(band, des).flatMap(([label, value]) =>
    [node("dt", label), node("dd", value)]));
  draw("side-view", diagrams.sideGeometry(band, des).shapes, "Can side view and probe dimensions");
  draw("front-view", diagrams.frontGeometry(band, des), "Can front view and probe orientation");
  draw("frequency-gauge", diagrams.gaugeGeometry(band, des), "Can frequency bands and target");
  $("band-caption").textContent = band ? band.usableLow === null
    ? "No usable recommended band with this available depth."
    : `Usable band: ${model.fmtFrequency(band.usableLow)} to ${model.fmtFrequency(band.usableHigh)}.`
    : "Enter valid can dimensions to see your frequency range.";
  $("preset-markers").replaceChildren(...(band ? model.FREQ_PRESETS.filter(([, f]) =>
    f >= band.cutoff * 0.8 && f <= Math.max(band.tm01 * 1.12, des?.f ?? 0)) : [])
    .map(([label, f]) => node("li", `${label}: ${model.fmtFrequency(f)}`)));
  $("build-steps").replaceChildren(...buildSteps(band, des).map(([title, body]) => {
    const item = node("li"); item.append(node("h3", title), node("p", body)); return item;
  }));
  renderLesson();
  $("save").disabled = !des;
  $("report").disabled = !band;
  $("print").disabled = !band;
  $("export-help").textContent = !band ? "Enter valid dimensions to export or print. Load JSON remains available."
    : !des ? "Report and print are can-only until frequency is valid. JSON save requires a valid frequency."
    : "Downloads stay on your device. No files are uploaded.";
}
function download(text, filename, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = node("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function action(id, handler) {
  $(id).addEventListener("click", () => {
    try { handler(); } catch (error) { showError(error); }
  });
}
for (const key of ["diameter", "length", "extension", "frequency"]) {
  $(key).addEventListener("input", () => {
    inputs[key] = $(key).value;
    delete exact[key];
    $(key === "frequency" ? "freq-preset" : "can-preset").value = "";
    announce("");
    render();
  });
}
for (const field of ["length_unit", "freq_unit"]) {
  $(field).addEventListener("change", () => {
    try {
      const converted = model.convertedInputs(inputs, exact, field, $(field).value);
      inputs = converted.inputs;
      exact = converted.exact;
      announce("");
    } catch (error) { showError(error); }
    syncFields();
    render();
  });
}
$("inputs").addEventListener("submit", event => event.preventDefault());
for (const [index, [label]] of model.CAN_PRESETS.entries()) {
  const option = node("option", label); option.value = String(index); $("can-preset").append(option);
}
for (const [index, [label]] of model.FREQ_PRESETS.entries()) {
  const option = node("option", label); option.value = String(index); $("freq-preset").append(option);
}
$("can-preset").addEventListener("change", () => {
  if (!$("can-preset").value) return;
  const [, d, length] = model.CAN_PRESETS[Number($("can-preset").value)];
  const k = model.LENGTH_UNITS[inputs.length_unit];
  inputs.diameter = model.displayNumber(d / k);
  inputs.length = model.displayNumber(length / k);
  exact.diameter = d;
  exact.length = length;
  syncFields(); render(); announce("Approximate can dimensions applied. Measure your actual can.");
});
$("freq-preset").addEventListener("change", () => {
  if (!$("freq-preset").value) return;
  const [, f] = model.FREQ_PRESETS[Number($("freq-preset").value)];
  exact.frequency = f;
  inputs.frequency = model.displayNumber(f / model.FREQ_UNITS[inputs.freq_unit]);
  syncFields(); render(); announce("Frequency preset applied.");
});
action("suggest", () => {
  const can = model.parseCan(inputs, exact);
  const band = core.canBand(can.d, can.length, can.extension);
  exact.frequency = core.suggestFrequency(band);
  inputs.frequency = model.displayNumber(exact.frequency / model.FREQ_UNITS[inputs.freq_unit]);
  $("freq-preset").value = "";
  syncFields(); render();
  announce(band.usableLow === null
    ? "Sweet spot suggested, but no usable recommended band exists with this depth. A longer can or more extension is still needed."
    : "Suggested frequency applied. Check the updated design.", band.usableLow === null);
});
action("recommended", () => {
  const f = model.parseFrequency(inputs, exact);
  const can = core.recommendedCan(f);
  const k = model.LENGTH_UNITS[inputs.length_unit];
  const candidate = { ...inputs, diameter: String(can.d / k), length: String(can.length / k), extension: "0" };
  model.parseCan(candidate);
  setDimensions(can);
  $("can-preset").value = "";
  syncFields(); render(); announce("Recommended starting dimensions applied; extension reset. Final RF tuning is still required.");
});
action("save", () => {
  download(model.exportProject(inputs, exact), "my_cantenna.json", "application/json");
  announce("Project download requested. Check your browser downloads.");
});
action("report", () => {
  download(makeReport(current.band, current.design), "cantenna_report.txt", "text/plain");
  announce("Report download requested. Check your browser downloads.");
});
action("print", () => window.print());
action("load", () => $("project-file").click());
$("project-file").addEventListener("change", async () => {
  const file = $("project-file").files[0];
  if (!file) return;
  $("load").disabled = true;
  try {
    if (file.size > 100000) throw new model.InputError("Project file is too large; maximum 100 KB.");
    const candidate = model.importProject(await file.text());
    inputs = candidate;
    exact = {};
    $("can-preset").value = "";
    $("freq-preset").value = "";
    syncFields(); render(); announce(`Loaded ${file.name}.`);
  } catch (error) { showError(error); }
  finally { $("project-file").value = ""; $("load").disabled = false; }
});
document.querySelectorAll("[data-panel]").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-panel]").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    document.querySelectorAll(".view-panel").forEach(panel => { panel.hidden = panel.id !== button.dataset.panel; });
  });
});
$("quick-content").replaceChildren(...QUICK_GUIDE.map(([title, body]) => {
  const section = node("section", undefined, "article-block");
  section.append(node("h3", title), node("p", body)); return section;
}));
window.addEventListener("error", event => announce(`Application error: ${event.message}. See browser console.`, true));
window.addEventListener("unhandledrejection", event => showError(event.reason));
initializeTheme($("theme-toggle"));
syncFields();
render();
