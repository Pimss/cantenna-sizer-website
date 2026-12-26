export const C = 299792458;
export const TE11 = 1.8412;
export const TM01 = 2.4048;
export const CUTOFF = TE11 / Math.PI;
export const MULTIMODE = TM01 / Math.PI;
export const MODES = [["TE11", TE11], ["TM01", TM01], ["TE21", 3.0542],
  ["TE01 / TM11", 3.8317], ["TE31", 4.2012]];

export const wavelength = f => C / (f * 1000);
export const frequency = lambda => C / (lambda * 1000);
export const cutoffWavelength = (d, p = TE11) => Math.PI * d / p;
export const cutoffFrequency = (d, p = TE11) => frequency(cutoffWavelength(d, p));
export const ratioFrequency = (r, d) => frequency(d / r);
export function guideWavelength(f, d) {
  const lambda = wavelength(f);
  const cutoff = cutoffWavelength(d);
  return lambda >= cutoff ? null : lambda / Math.sqrt(1 - (lambda / cutoff) ** 2);
}
export function recommendedCan(f) {
  if (!Number.isFinite(f) || f <= 0) throw new RangeError("Frequency must be finite and positive.");
  const d = 0.675 * wavelength(f);
  return { d, length: guideWavelength(f, d), extension: 0 };
}
export function minFrequency(d, available) {
  let lo = cutoffFrequency(d) * (1 + 1e-9);
  let hi = cutoffFrequency(d, TM01);
  const need = f => 0.75 * guideWavelength(f, d);
  if (need(hi) > available) return null;
  if (need(lo) <= available) return lo;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (need(mid) > available) lo = mid;
    else hi = mid;
  }
  return hi;
}
export function canBand(d, length, extension = 0) {
  const low = ratioFrequency(0.60, d);
  const high = ratioFrequency(0.75, d);
  const limit = minFrequency(d, length + Math.max(0, extension));
  const usable = limit !== null && limit <= high;
  return { d, length, extension, cutoff: cutoffFrequency(d), tm01: cutoffFrequency(d, TM01),
    low, high, sweet: (low + high) / 2, limit,
    usableLow: usable ? Math.max(low, limit) : null, usableHigh: usable ? high : null };
}
export function suggestFrequency(band) {
  if (band.usableLow === null) return band.sweet;
  return band.sweet >= band.usableLow && band.sweet <= band.usableHigh
    ? band.sweet : (band.usableLow + band.usableHigh) / 2;
}
export function evaluate(d, length, f, extension = 0) {
  if (![d, length, f].every(v => Number.isFinite(v) && v > 0)
      || !Number.isFinite(extension)) throw new RangeError("Design values must be finite and positive.");
  extension = Math.max(extension, 0);
  const lambda0 = wavelength(f);
  const band = canBand(d, length, extension);
  const ratio = d / lambda0;
  const guide = guideWavelength(f, d);
  const des = { d, length, f, extension, lambda0, lambdaC: cutoffWavelength(d),
    cutoff: band.cutoff, tm01: band.tm01, ratio, idealLow: 0.60 * lambda0,
    idealHigh: 0.75 * lambda0, idealSweet: 0.675 * lambda0, guide,
    probeDistance: null, probeLength: null, minimum: null, recommended: null,
    action: "impossible", cut: 0, extend: 0, extendMinimum: 0, missing: 0,
    finalLength: length, level: "bad", zone: "below_cutoff", messages: [] };
  const add = (level, text) => des.messages.push({ level, text });
  if (guide === null) {
    add("bad", "At or below TE11 cutoff: no travelling wave or usable probe position. Choose a higher frequency or a wider can.");
    return des;
  }
  if (ratio < 0.60) {
    des.zone = "marginal_low";
    add("warn", "Just above cutoff: narrow bandwidth, a long guide wavelength and sensitive probe placement. A higher frequency or wider can gives more margin.");
  } else if (ratio <= 0.75) {
    des.zone = "ok";
    add("ok", "Diameter is in the recommended window (D / wavelength = 0.60 to 0.75).");
  } else if (ratio <= MULTIMODE) {
    des.zone = "marginal_high";
    add("warn", "Still single-mode, but close to the TM01 edge. Choose a lower frequency or smaller inner diameter for more margin.");
  } else {
    des.zone = "multimode";
    add("bad", "Too wide for this frequency: higher modes can propagate and distort the pattern. The probe dimensions below are theoretical, not a reliable build recommendation. Use a lower frequency or a nested smaller metal tube.");
  }
  des.probeDistance = guide / 4;
  des.probeLength = lambda0 / 4;
  des.minimum = 0.75 * guide;
  des.recommended = guide;
  if (length >= guide) {
    if (length - guide > 1) {
      des.action = "cut";
      des.cut = length - guide;
      des.finalLength = guide;
      add("ok", "Cutting the extra length from the OPEN end is optional; a longer can still works but adds size.");
    } else {
      des.action = "ok";
      add("ok", "Length is right; no cutting is needed.");
    }
  } else if (length >= des.minimum) {
    des.action = "ok";
    add("ok", "Length is between the minimum and recommended depth.");
  } else {
    des.extendMinimum = des.minimum - length;
    if (extension >= des.extendMinimum) {
      des.action = "extend";
      des.extend = Math.min(extension, guide - length);
      des.finalLength = length + des.extend;
      add("warn", "Extend the OPEN end with the same inner diameter and a continuous electrical joint around the rim.");
    } else {
      des.action = "too_short";
      des.missing = des.extendMinimum - extension;
      add("bad", "Too short even with the available extension. Use a longer can, add more extension, or choose a higher frequency.");
    }
  }
  des.level = des.messages.some(m => m.level === "bad") ? "bad"
    : des.messages.some(m => m.level === "warn") ? "warn" : "ok";
  return des;
}
export function bessel(n, x) {
  let factorial = 1;
  for (let i = 2; i <= n; i++) factorial *= i;
  let term = (x / 2) ** n / factorial;
  let sum = 0;
  for (let k = 0; k < 80; k++) {
    sum += term;
    term *= -((x / 2) ** 2) / ((k + 1) * (k + 1 + n));
    if (Math.abs(term) < 1e-18) break;
  }
  return sum;
}
export function te11Field(radius, phi) {
  const x = TE11 * radius;
  const jOverX = Math.abs(x) < 1e-9 ? 0.5 : bessel(1, x) / x;
  const prime = Math.abs(x) < 1e-9 ? 0.5 : bessel(0, x) - jOverX;
  return [jOverX * Math.sin(phi), prime * Math.cos(phi)];
}
export function decay(f, d, p = TE11) {
  const k0 = 2 * Math.PI / (wavelength(f) / 1000);
  const kc = 2 * Math.PI / (cutoffWavelength(d, p) / 1000);
  return k0 >= kc ? null : Math.sqrt(kc * kc - k0 * k0);
}
export const NP_TO_DB = 20 / Math.log(10);
