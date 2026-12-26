import { MODES, TE11, CUTOFF, cutoffFrequency, te11Field } from "./core.js";
import { fmtFrequency, FREQ_PRESETS } from "./model.js";
import { svgColor } from "./theme.js";

const NS = "http://www.w3.org/2000/svg";
let renderCount = 0;
const colors = { ink: "#223b50", muted: "#617488", good: "#17745c",
  bad: "#b44232", light: "#e7eff3", amber: "#ac6b12", ideal: "#3569a8" };
const shape = (tag, attrs, text = "") => ({ tag, attrs, text });
const line = (x1, y1, x2, y2, color = colors.ink, extra = {}) =>
  shape("line", { x1, y1, x2, y2, stroke: color, "stroke-width": 2, ...extra });
const rect = (x, y, width, height, fill, extra = {}) =>
  shape("rect", { x, y, width, height, fill, ...extra });
const text = (x, y, value, extra = {}) =>
  shape("text", { x, y, fill: colors.ink, "font-size": 14, "text-anchor": "middle", ...extra }, value);
const circle = (cx, cy, r, fill, extra = {}) =>
  shape("circle", { cx, cy, r, fill, ...extra });
const path = (points, color, extra = {}) =>
  shape("polyline", { points: points.map(p => p.join(",")).join(" "),
    fill: "none", stroke: color, "stroke-width": 2, ...extra });
const dash = { "stroke-dasharray": "6 5" };
function dim(x1, x2, y, label, color = colors.muted) {
  return [line(x1, y, x2, y, color), line(x1, y - 5, x1, y + 5, color),
    line(x2, y - 5, x2, y + 5, color), text((x1 + x2) / 2, y - 10, label, { fill: color })];
}
function placeholder(message) { return [text(320, 155, message)]; }
export function sideGeometry(band, des) {
  if (!band) return { scale: null, shapes: placeholder("Enter valid can dimensions.") };
  const extent = Math.max(band.length, des?.recommended ?? 0);
  const vertical = Math.max(band.d, des?.idealHigh ?? 0);
  const scale = Math.min(440 / extent, 100 / vertical);
  const x = 80, center = 155, top = center - band.d * scale / 2;
  const depth = band.length * scale, height = band.d * scale;
  const shapes = [text(320, 24, "Side view - inside dimensions"),
    rect(x, top, depth, height, "#f3f7f9"),
    line(x, top, x, top + height, colors.ink, { "stroke-width": 5 }),
    line(x, top, x + depth, top), line(x, top + height, x + depth, top + height),
    ...dim(x, x + depth, 242, `${band.length.toFixed(1)} mm current depth`),
    text(x, 220, "Closed back", { "font-size": 12 }),
    text(x + depth, 220, "Open end", { "font-size": 12 }),
    text(320, 306, "Wall thickness schematic; inside dimensions in mm.", { "font-size": 12 })];
  if (des) {
    for (const diameter of [des.idealLow, des.idealHigh]) {
      const half = diameter * scale / 2;
      shapes.push(line(x, center - half, x + extent * scale, center - half, colors.good, dash),
        line(x, center + half, x + extent * scale, center + half, colors.good, dash));
    }
    shapes.push(text(320, 45, "Green dashed: recommended diameter window", { fill: colors.good, "font-size": 12 }));
    if (des.guide !== null) {
      const px = x + des.probeDistance * scale;
      const py = top + Math.min(des.probeLength * scale, height);
      shapes.push(line(px, top, px, py, colors.bad, { "stroke-width": 4 }),
        ...dim(x, px, 72, `${des.probeDistance.toFixed(1)} mm to probe`, colors.bad),
        line(px, 77, px, top, colors.bad, { ...dash, "stroke-width": 1 }));
      if (des.probeDistance > extent || des.probeLength > band.d) {
        shapes.push(text(320, 294, "Probe does not fit this can; theoretical geometry clipped.", { fill: colors.bad, "font-size": 12 }));
      }
      shapes.push(...dim(x, x + des.recommended * scale, 276,
        `${des.recommended.toFixed(1)} mm ideal depth`, colors.ideal));
    } else shapes.push(text(320, 140, "Below cutoff: no usable probe", { fill: colors.bad }));
    if (des.action === "cut") {
      const end = x + des.finalLength * scale;
      shapes.push(rect(end, top, des.cut * scale, height, "#dce8f6", {
        stroke: colors.ideal, ...dash, "data-section": "cut" }),
        line(end, top - 8, end, top + height + 8, colors.ideal, dash),
        ...dim(end, x + depth, 94, `Cut ${des.cut.toFixed(1)} mm (optional)`, colors.ideal));
    }
    if (des.action === "extend") {
      shapes.push(rect(x + depth, top, des.extend * scale, height, "#d9f0e7", {
        stroke: colors.good, ...dash, "data-section": "extension" }),
        ...dim(x + depth, x + des.finalLength * scale, 94, `Add ${des.extend.toFixed(1)} mm`, colors.good));
    }
    if (des.action === "too_short") {
      const available = Math.min(band.extension, des.extendMinimum);
      if (available > 0) shapes.push(rect(x + depth, top, available * scale, height, "#d9f0e7",
        { stroke: colors.good, ...dash, "data-section": "available-extension" }));
      const start = x + (band.length + available) * scale;
      shapes.push(rect(start, top, des.missing * scale, height, "#f9e7bf", {
        stroke: colors.amber, ...dash, "data-section": "missing" }),
        ...dim(start, x + des.minimum * scale, 94, `${des.missing.toFixed(1)} mm missing`, colors.amber));
    }
  }
  return { scale, shapes };
}
export function frontGeometry(band, des) {
  if (!band) return placeholder("Enter valid can dimensions.");
  const scale = 170 / Math.max(band.d, des?.idealHigh ?? 0);
  const radius = band.d * scale / 2;
  const cx = 260, cy = 146;
  const shapes = [text(320, 24, "Front view - looking into the open end"),
    circle(cx, cy, radius + 3, colors.ink), circle(cx, cy, radius, "#f3f7f9"),
    ...dim(cx - radius, cx + radius, 265, `${band.d.toFixed(1)} mm inner diameter`)];
  if (des) {
    for (const d of [des.idealLow, des.idealHigh]) {
      shapes.push(circle(cx, cy, d * scale / 2, "none", { stroke: colors.good, ...dash }));
    }
    if (des.probeLength !== null) {
      const top = cy - radius, tip = top + Math.min(des.probeLength * scale, 2 * radius);
      const dx = cx + radius + 30;
      shapes.push(line(cx, top, cx, tip, colors.bad, { "stroke-width": 4 }),
        line(cx + 5, top, dx, top, colors.bad, { ...dash, "stroke-width": 1 }),
        line(cx + 5, tip, dx, tip, colors.bad, { ...dash, "stroke-width": 1 }),
        line(dx, top, dx, tip, colors.bad),
        line(dx - 5, top, dx + 5, top, colors.bad), line(dx - 5, tip, dx + 5, tip, colors.bad),
        text(dx + 12, (top + tip) / 2, `${des.probeLength.toFixed(1)} mm`, {
          fill: colors.bad, "text-anchor": "start" }),
        text(dx + 12, (top + tip) / 2 + 19, "Probe wire length", {
          fill: colors.bad, "text-anchor": "start", "font-size": 12 }));
    }
  }
  shapes.push(text(320, 45, "Red: probe / polarisation axis", { fill: colors.bad, "font-size": 12 }));
  return shapes;
}
export function gaugeGeometry(band, des) {
  if (!band) return placeholder("Enter valid can dimensions.");
  const target = des?.f;
  const lo = Math.min(band.cutoff * 0.8, target ?? Infinity);
  const hi = Math.max(band.tm01 * 1.12, target ?? 0);
  const x = f => 60 + (f - lo) / (hi - lo) * 520;
  const shapes = [text(320, 24, "Frequency range for this can"),
    rect(60, 95, x(band.cutoff) - 60, 35, "#f8dcd5"),
    rect(x(band.cutoff), 95, x(band.tm01) - x(band.cutoff), 35, "#f4e6c8"),
    rect(x(band.low), 95, x(band.high) - x(band.low), 35, "#badfd1"),
    rect(x(band.tm01), 95, 580 - x(band.tm01), 35, "#f8dcd5")];
  if (band.usableLow !== null) {
    shapes.push(rect(x(band.usableLow), 143, x(band.usableHigh) - x(band.usableLow), 14, colors.good));
  }
  for (const [f, label, y] of [[band.cutoff, "TE11", 76], [band.tm01, "TM01", 76],
    [band.low, "Rec. low", 190], [band.high, "Rec. high", 222]]) {
    shapes.push(line(x(f), 90, x(f), 164, colors.muted, dash),
      text(x(f), y, `${label}: ${fmtFrequency(f)}`, { "font-size": 12 }));
  }
  if (target !== undefined) shapes.push(line(x(target), 50, x(target), 163, colors.bad, { "stroke-width": 3 }),
    circle(x(target), 95, 5, colors.bad), text(320, 45, `Target: ${fmtFrequency(target)}`, { fill: colors.bad }));
  const visible = FREQ_PRESETS.filter(([, f]) => f >= lo && f <= hi);
  visible.forEach(([label, f], i) => {
    shapes.push(circle(x(f), 246, 3, colors.muted));
  });
  shapes.push(text(320, 269, "Frequency (MHz / GHz)", { "font-size": 12 }),
    text(320, 290, "Green: recommended diameter band; dark strip: also long enough.", { "font-size": 12 }),
    text(320, 310, "Dots: common frequency presets. Red regions: cutoff / multimode.", { "font-size": 12 }));
  return shapes;
}
export function fieldGeometry(band, des) {
  if (!band) return placeholder("Enter valid dimensions to see your field.");
  const cx = 320, cy = 155, radius = 98;
  const shapes = [text(320, 24, "TE11 electric field cross-section"),
    circle(cx, cy, radius, "#f3f7f9", { stroke: colors.ink, "stroke-width": 3 })];
  for (let gx = -0.9; gx <= 0.91; gx += 0.15) {
    for (let gy = -0.9; gy <= 0.91; gy += 0.15) {
      const rho = Math.hypot(gx, gy);
      if (rho > 0.94) continue;
      const phi = Math.atan2(-gy, gx);
      const [er, ep] = te11Field(rho, phi);
      const dx = (er * Math.cos(phi) - ep * Math.sin(phi)) * 20;
      const dy = -(er * Math.sin(phi) + ep * Math.cos(phi)) * 20;
      const x = cx + gx * radius, y = cy + gy * radius;
      shapes.push(line(x - dx / 2, y - dy / 2, x + dx / 2, y + dy / 2, colors.good,
        { "stroke-width": 1.5, "marker-end": "url(#field-arrow)" }));
    }
  }
  if (des?.probeLength !== null && des?.probeLength !== undefined) {
    shapes.push(line(cx, cy - radius, cx, cy - radius + Math.min(2 * radius, des.probeLength / band.d * 2 * radius),
      colors.bad, { "stroke-width": 4 }));
  }
  shapes.push(line(cx - radius, 270, cx + radius, 270, colors.muted),
    line(205, cy - radius, 205, cy + radius, colors.muted),
    text(150, cy, "y across can (mm)", { transform: `rotate(-90 150 ${cy})`, "font-size": 12 }),
    text(cx, 312, "x across can (mm)", { "font-size": 12 }));
  for (const [fraction, value] of [[-1, -band.d / 2], [0, 0], [1, band.d / 2]]) {
    const px = cx + fraction * radius, py = cy - fraction * radius;
    shapes.push(line(px, 265, px, 275, colors.muted),
      text(px, 291, value.toFixed(1), { "font-size": 11 }),
      line(200, py, 210, py, colors.muted),
      text(195, py + 4, value.toFixed(1), { "font-size": 11, "text-anchor": "end" }));
  }
  shapes.push(text(320, 334, "Uniform vertical field near the axis; arrows meet the wall normally.", { "font-size": 12 }),
    text(320, 354, "Ideal mode shape, not measured radiation or field strength.", { "font-size": 12 }));
  return shapes;
}
export function dispersionGeometry(band, des) {
  if (!band) return placeholder("Enter valid dimensions to see dispersion.");
  const x = r => 70 + (r - 0.6) / 1.9 * 500;
  const y = r => 280 - (r - 0.6) / 4.4 * 190;
  const shapes = [text(320, 24, "Guide wavelength / free-space wavelength & mode cutoffs"),
    rect(x(0.6), 90, x(1) - x(0.6), 190, "#f8dcd5"),
    rect(x(0.60 / CUTOFF), 90, x(0.75 / CUTOFF) - x(0.60 / CUTOFF), 190, "#d9f0e7"),
    rect(x(MODES[1][1] / TE11), 90, x(2.5) - x(MODES[1][1] / TE11), 190, "#f9e7bf"),
    rect(70, 90, 500, 190, "none", { stroke: colors.muted }),
    text(18, 185, "lambda_g / lambda0 (unitless)", {
      transform: "rotate(-90 18 185)", "font-size": 12 })];
  for (const r of [0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.5]) {
    shapes.push(line(x(r), 280, x(r), 285, colors.muted), text(x(r), 302, String(r), { "font-size": 12 }));
  }
  for (const r of [1, 2, 3, 4, 5]) {
    shapes.push(line(70, y(r), 570, y(r), colors.light, dash),
      text(55, y(r) + 4, String(r), { "font-size": 12 }));
  }
  for (const [name, root] of MODES) {
    const r = root / TE11;
    shapes.push(line(x(r), 90, x(r), 280, colors.muted, { ...dash, "stroke-width": 1 }),
      text(x(r), 56, name, { "font-size": 11 }),
      text(x(r), 74, fmtFrequency(cutoffFrequency(band.d, root)), { "font-size": 10 }));
  }
  const points = [];
  const start = 1 / Math.sqrt(1 - 1 / 25);
  for (let i = 0; i <= 300; i++) {
    const r = start + (2.5 - start) * i / 300;
    points.push([x(r), y(1 / Math.sqrt(1 - 1 / r ** 2))]);
  }
  shapes.push(path(points, colors.ideal, { "stroke-width": 3 }),
    line(70, y(1), 570, y(1), colors.muted, dash),
    text(555, y(1) - 10, "Free-space limit: lambda_g = lambda0", {
      "font-size": 11, "text-anchor": "end" }));
  let note = "Enter a valid frequency to mark your operating point.";
  if (des?.guide !== null && des?.guide !== undefined) {
    const r = des.f / band.cutoff, g = des.guide / des.lambda0;
    if (r <= 2.5 && g <= 5) shapes.push(circle(x(r), y(g), 6, colors.bad, { "data-operating-point": "" }));
    note = `Your point: f/fc = ${r.toFixed(3)}, lambda_g/lambda0 = ${g.toFixed(2)}${r > 2.5 || g > 5 ? " (outside plot)" : ""}.`;
  } else if (des) {
    note = `At or below cutoff: f/fc = ${(des.f / band.cutoff).toFixed(3)}; no travelling wave.`;
    if (des.f / band.cutoff >= 0.6) {
      shapes.push(line(x(des.f / band.cutoff), 90, x(des.f / band.cutoff), 280, colors.bad, dash));
    }
  }
  shapes.push(text(320, 328, "f / TE11 cutoff frequency (unitless)", { "font-size": 12 }),
    rect(70, 348, 14, 12, "#f8dcd5"), text(90, 359, "Below cutoff", { "font-size": 11, "text-anchor": "start" }),
    rect(225, 348, 14, 12, "#d9f0e7"), text(245, 359, "Recommended window", { "font-size": 11, "text-anchor": "start" }),
    rect(420, 348, 14, 12, "#f9e7bf"), text(440, 359, "TM01 also propagates", { "font-size": 11, "text-anchor": "start" }),
    text(320, 389, note, { fill: colors.bad, "font-size": 12 }),
    text(320, 410, "Mode labels give cutoff frequencies for your can; curve above 5 is omitted.", { "font-size": 11 }));
  return shapes;
}
export function standingGeometry(band, des) {
  if (!des || des.guide === null) return placeholder("No standing-wave design at or below cutoff.");
  const zmax = Math.max(des.length, 1.25 * des.guide);
  const x = z => 70 + z / zmax * 500;
  const y = amplitude => 265 - amplitude * 100;
  const end = x(des.length), probe = x(des.probeDistance);
  const shapes = [text(320, 24, "Why the probe sits at lambda_g/4 from the back"),
    rect(65, 55, 5, 55, colors.ink), rect(65, 55, end - 65, 5, colors.ink),
    rect(65, 105, end - 65, 5, colors.ink),
    text(78, 80, "Back wall", { "text-anchor": "start", "font-size": 11 }),
    text(78, 97, "z = 0", { "text-anchor": "start", "font-size": 11 }),
    text(end, 48, "Open end", { "font-size": 11, "text-anchor": "end" }),
    rect(probe - 6, 44, 12, 11, "#ac6b12"),
    line(probe, 60, probe, 84, colors.bad, { "stroke-width": 3 }),
    text(probe + 10, 44, "Probe", { fill: colors.bad, "font-size": 12, "text-anchor": "start" }),
    text(320, 130, "Can depth to scale along z; diameter schematic.", { "font-size": 11 }),
    line(70, 155, 70, 265, colors.ink), line(70, 265, 570, 265, colors.ink),
    text(50, 269, "0", { "font-size": 11 }), text(50, 169, "1", { "font-size": 11 }),
    text(20, 210, "Relative |E| (unitless)", { transform: "rotate(-90 20 210)", "font-size": 12 })];
  const curve = (limit, color, attrs = {}) => {
    const points = [];
    for (let i = 0; i <= 320; i++) {
      const z = limit * i / 320;
      points.push([x(z), y(Math.abs(Math.sin(2 * Math.PI * z / des.guide)))]);
    }
    return path(points, color, attrs);
  };
  shapes.push(curve(des.length, colors.muted, { ...dash, "stroke-width": 1.5, "data-wave": "reflection" }),
    curve(Math.min(des.probeDistance, des.length), colors.ideal, {
      "stroke-width": 3, "data-wave": "standing" }));
  if (des.length > des.probeDistance) {
    shapes.push(line(probe, y(1), end, y(1), colors.ideal, {
      "stroke-width": 3, "data-wave": "travelling" }));
    if (end - probe > 150) shapes.push(text((probe + end) / 2, 152, "Travelling: constant amplitude",
      { fill: colors.ideal, "font-size": 11 }));
  }
  for (let k = 1; k <= 4; k++) {
    const z = k * des.guide / 4;
    const color = k === 1 ? colors.bad : colors.muted;
    shapes.push(line(x(z), k === 1 ? 85 : 143, x(z), 270, color, dash),
      text(x(z), 287, ["", "lg/4: probe", "lg/2: null", "3lg/4", "lg: null"][k], { fill: color, "font-size": 11 }),
      text(x(z), 303, `${z.toFixed(1)} mm`, { fill: color, "font-size": 11 }));
  }
  shapes.push(text(320, 328, "Distance z from inside back wall (mm); lg = guide wavelength", { "font-size": 12 }),
    line(70, 357, 100, 357, colors.muted, { ...dash, "stroke-width": 1.5 }),
    text(110, 361, "Reflection alone", { "text-anchor": "start", "font-size": 12 }),
    line(350, 357, 380, 357, colors.ideal, { "stroke-width": 3 }),
    text(390, 361, "Standing / travelling wave", { "text-anchor": "start", "font-size": 12 }));
  return shapes;
}
export function probeLengthGeometry(band, des) {
  const start = 140, tip = 265, wireY = 135;
  const shapes = [
    rect(14, 14, 292, 258, "#f3f7f9", { rx: 8 }),
    rect(320, 14, 306, 258, "#f0f5f1", { rx: 8 }),
    text(160, 39, "A. Wall-to-tip measurement", { "font-size": 14 }),
    text(473, 39, "B. Ground-plane analogy", { "font-size": 14 }),
    text(73, 73, "Outside", { "font-size": 12 }),
    text(225, 73, "Inside", { "font-size": 12 }),
    rect(128, 90, 12, 30, colors.ink),
    rect(128, 150, 12, 87, colors.ink),
    rect(84, 116, 56, 38, "#e7eff3", { stroke: colors.muted }),
    line(46, wireY, start, wireY, colors.amber, { "stroke-width": 5 }),
    line(start, wireY, tip, wireY, colors.bad, {
      "stroke-width": 5, "data-measurement": "exposed-conductor" }),
    line(start, 141, start, 190, colors.bad, { ...dash, "stroke-width": 1 }),
    line(tip, 141, tip, 190, colors.bad, { ...dash, "stroke-width": 1 }),
    ...dim(start, tip, 188, des && des.guide !== null
      ? `lambda0/4 = ${des.probeLength.toFixed(1)} mm`
      : "lambda0/4 (unavailable)", colors.bad),
    text(205, 101, "Inside wall", { "font-size": 12 }),
    line(169, 105, start, 118, colors.muted, { "stroke-width": 1 }),
    text(tip, 119, "Tip", { fill: colors.bad, "font-size": 12 }),
    text(68, 215, "Centre pin", { "font-size": 12 }),
    line(68, 201, 85, 138, colors.muted, { "stroke-width": 1 }),
    text(219, 235, "Insulator", { "font-size": 12 }),
    line(193, 223, 116, 151, colors.muted, { "stroke-width": 1 }),
    line(345, 145, 602, 145, colors.ink, { "stroke-width": 4 }),
    line(469, 82, 469, 145, colors.bad, { "stroke-width": 5, "data-image": "actual" }),
    line(469, 145, 469, 208, colors.muted, { "stroke-width": 4, ...dash, "data-image": "virtual" }),
    text(489, 105, "lambda0/4", { fill: colors.bad, "text-anchor": "start", "font-size": 12 }),
    text(489, 184, "lambda0/4", { "text-anchor": "start", "font-size": 12 }),
    line(427, 82, 427, 208, colors.muted), line(422, 82, 432, 82, colors.muted),
    line(422, 208, 432, 208, colors.muted),
    text(406, 145, "lambda0/2", { transform: "rotate(-90 406 145)", "font-size": 12 }),
    text(477, 242, "Virtual image (not physical)", { "font-size": 12 }),
    line(45, 298, 70, 298, colors.bad, { "stroke-width": 4 }),
    text(79, 302, "Exposed wire", { "text-anchor": "start", "font-size": 12 }),
    line(226, 298, 251, 298, colors.ink, { "stroke-width": 4 }),
    text(260, 302, "Wall / ground", { "text-anchor": "start", "font-size": 12 }),
    line(435, 298, 460, 298, colors.muted, dash),
    text(469, 302, "Virtual image", { "text-anchor": "start", "font-size": 12 })
  ];
  return shapes;
}
export function renderSvg(svg, shapes, title, height = 320) {
  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 640 ${height}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", title);
  const defs = document.createElementNS(NS, "defs");
  const marker = document.createElementNS(NS, "marker");
  const markerId = `field-arrow-${++renderCount}`;
  for (const [key, value] of Object.entries({ id: markerId, markerWidth: 5, markerHeight: 5,
    refX: 4, refY: 2.5, orient: "auto", markerUnits: "userSpaceOnUse" })) {
    marker.setAttribute(key, String(value));
  }
  const arrow = document.createElementNS(NS, "path");
  arrow.setAttribute("d", "M0,0 L5,2.5 L0,5 Z");
  arrow.setAttribute("fill", svgColor(colors.good));
  marker.append(arrow);
  defs.append(marker);
  svg.append(defs);
  for (const item of shapes) {
    const element = document.createElementNS(NS, item.tag);
    for (const [key, value] of Object.entries(item.attrs)) {
      element.setAttribute(key, key === "marker-end" ? `url(#${markerId})`
        : ["fill", "stroke"].includes(key) ? svgColor(value) : String(value));
    }
    if (item.text) element.textContent = item.text;
    svg.append(element);
  }
}
