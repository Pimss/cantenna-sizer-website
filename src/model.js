import * as core from "./core.js";

export const LENGTH_UNITS = { mm: 1, cm: 10, in: 25.4 };
export const FREQ_UNITS = { MHz: 1, GHz: 1000 };
export const DEFAULTS = { diameter: "83", length: "200", extension: "0",
  frequency: "2437", length_unit: "mm", freq_unit: "MHz" };
export const CAN_PRESETS = [
  ["Small tin (approx. 65 x 100 mm)", 65, 100],
  ["Food can 400 g (approx. 73 x 110 mm)", 73, 110],
  ["Tall tube (approx. 73 x 230 mm)", 73, 230],
  ["Large can 800 g (approx. 99 x 118 mm)", 99, 118],
  ["Catering can (approx. 153 x 175 mm)", 153, 175]
];
export const FREQ_PRESETS = [
  ["ISM 433 MHz", 433.92], ["SRD 868 MHz (EU)", 868], ["ISM 915 MHz", 915],
  ["ADS-B 1090 MHz", 1090], ["Ham 23 cm (1296 MHz)", 1296],
  ["GPS L1 1575.42 MHz", 1575.42], ["Wi-Fi 2.4 GHz ch 1", 2412],
  ["Wi-Fi 2.4 GHz ch 6", 2437], ["Wi-Fi 2.4 GHz ch 13", 2472],
  ["Wi-Fi 5 GHz ch 36", 5180], ["Wi-Fi 5 GHz ch 100", 5500]
];
export class InputError extends Error {
  constructor(message, field = "") {
    super(message);
    this.name = "InputError";
    this.field = field;
  }
}
export function parseNumber(text, label, field = "") {
  const normalized = String(text ?? "").trim().replaceAll(" ", "").replaceAll(",", ".");
  if (!normalized) throw new InputError(`${label}: enter a value.`, field);
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized)) {
    throw new InputError(`${label}: enter a complete finite number.`, field);
  }
  const value = Number(normalized);
  if (!Number.isFinite(value)) throw new InputError(`${label}: value must be finite.`, field);
  return value;
}
function factor(units, unit, field) {
  if (!Object.hasOwn(units, unit)) throw new InputError(`Unsupported unit: ${unit}.`, field);
  return units[unit];
}
export function parseCan(inputs, exact = {}) {
  const k = factor(LENGTH_UNITS, inputs.length_unit, "length_unit");
  const read = (key, label) => exact[key] ?? parseNumber(
    key === "extension" && !inputs[key].trim() ? "0" : inputs[key], label, key) * k;
  const d = read("diameter", "Inner diameter");
  const length = read("length", "Inner depth");
  const extension = read("extension", "Extension");
  if (!Number.isFinite(d) || d < 5 || d > 2000) {
    throw new InputError("Inner diameter must be 5 to 2000 mm. Check the unit.", "diameter");
  }
  if (!Number.isFinite(length) || length <= 0 || length > 20000) {
    throw new InputError("Inner depth must be positive and at most 20000 mm. Check the unit.", "length");
  }
  if (!Number.isFinite(extension) || extension < 0 || !Number.isFinite(length + extension)) {
    throw new InputError("Extension must be finite and nonnegative.", "extension");
  }
  return { d, length, extension };
}
export function parseFrequency(inputs, exact = {}) {
  const k = factor(FREQ_UNITS, inputs.freq_unit, "freq_unit");
  const f = exact.frequency ?? parseNumber(inputs.frequency, "Frequency", "frequency") * k;
  if (!Number.isFinite(f) || f < 50 || f > 100000) {
    throw new InputError("Frequency must be 50 MHz to 100 GHz. Check the unit.", "frequency");
  }
  return f;
}
export function compute(inputs, exact = {}) {
  let can;
  try { can = parseCan(inputs, exact); }
  catch (error) {
    if (!(error instanceof InputError)) throw error;
    return { band: null, design: null, error };
  }
  const band = core.canBand(can.d, can.length, can.extension);
  try {
    return { band, design: core.evaluate(can.d, can.length, parseFrequency(inputs, exact), can.extension),
      error: null };
  } catch (error) {
    if (!(error instanceof InputError)) throw error;
    return { band, design: null, error };
  }
}
export const displayNumber = value => Number(value.toPrecision(10)).toString();
export const fmtFrequency = f => f >= 1000 ? `${(f / 1000).toFixed(3)} GHz` : `${f.toFixed(1)} MHz`;
export const fmtLength = mm => `${mm.toFixed(1)} mm (${(mm / 25.4).toFixed(2)} in)`;
export const fmtMaybeLength = mm => mm === null ? "Unavailable at or below cutoff" : fmtLength(mm);
export function actionText(des) {
  return { ok: "No change needed", cut: `Optional cut: ${fmtLength(des.cut)}`,
    extend: `Add ${fmtLength(des.extend)}; minimum ${fmtLength(des.extendMinimum)}`,
    too_short: `Still missing ${fmtLength(des.missing)}`, impossible: "Cannot work at this frequency" }[des.action];
}
export function resultRows(band, des) {
  if (!band) return [];
  const rows = [
    ["TE11 cutoff", fmtFrequency(band.cutoff)],
    ["TM01 edge", fmtFrequency(band.tm01)],
    ["Recommended diameter band", `${fmtFrequency(band.low)} - ${fmtFrequency(band.high)}`],
    ["Usable band (including depth)", band.usableLow === null ? "None: insufficient available depth"
      : `${fmtFrequency(band.usableLow)} - ${fmtFrequency(band.usableHigh)}`],
    ["Suggested frequency", fmtFrequency(core.suggestFrequency(band))]
  ];
  if (!des) return rows;
  return rows.concat([
    ["Free-space wavelength", fmtLength(des.lambda0)],
    ["D / wavelength", `${des.ratio.toFixed(3)} (target 0.60 - 0.75)`],
    ["Recommended inner diameter", `${des.idealLow.toFixed(1)} - ${des.idealHigh.toFixed(1)} mm`],
    ["Guide wavelength", fmtMaybeLength(des.guide)],
    ["Probe from inside back wall", fmtMaybeLength(des.probeDistance)],
    ["Probe length from inside wall", fmtMaybeLength(des.probeLength)],
    ["Minimum depth (0.75 guide wavelength)", fmtMaybeLength(des.minimum)],
    ["Ideal depth for current frequency (1 guide wavelength)", fmtMaybeLength(des.recommended)],
    ["Length action", actionText(des)]
  ]);
}
export function importProject(text) {
  let raw;
  try { raw = JSON.parse(text); }
  catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new InputError("Not valid JSON. Select a cantenna project file.");
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || raw.app !== "cantenna") {
    throw new InputError("Not a cantenna project file.");
  }
  if (raw.version !== 1) throw new InputError("Unsupported project version; expected version 1.");
  const inputs = {};
  for (const key of Object.keys(DEFAULTS)) {
    if (typeof raw[key] !== "string") throw new InputError(`Project field '${key}' must be text.`);
    inputs[key] = raw[key];
  }
  parseCan(inputs);
  parseFrequency(inputs);
  return inputs;
}
export function exportProject(inputs, exact = {}) {
  const can = parseCan(inputs, exact);
  const f = parseFrequency(inputs, exact);
  const k = LENGTH_UNITS[inputs.length_unit];
  return JSON.stringify({ app: "cantenna", version: 1, ...inputs,
    diameter: String(can.d / k), length: String(can.length / k), extension: String(can.extension / k),
    frequency: String(f / FREQ_UNITS[inputs.freq_unit]) }, null, 2);
}
export function convertedInputs(inputs, exact, field, newUnit) {
  const length = field === "length_unit";
  const units = length ? LENGTH_UNITS : FREQ_UNITS;
  const oldFactor = factor(units, inputs[field], field);
  const newFactor = factor(units, newUnit, field);
  const keys = length ? ["diameter", "length", "extension"] : ["frequency"];
  const next = { ...inputs, [field]: newUnit };
  const canonical = { ...exact };
  for (const key of keys) {
    const raw = key === "extension" && !inputs[key].trim() ? "0" : inputs[key];
    const base = exact[key] ?? parseNumber(raw, key, key) * oldFactor;
    if (!Number.isFinite(base)) throw new InputError(`${key}: conversion is outside the finite range.`, key);
    canonical[key] = base;
    next[key] = displayNumber(base / newFactor);
  }
  return { inputs: next, exact: canonical };
}
