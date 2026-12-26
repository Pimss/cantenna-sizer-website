import { fmtFrequency, fmtLength, resultRows, actionText } from "./model.js";

export const QUICK_GUIDE = [
  ["How a can becomes an antenna", "A metal can with a solid closed back is a short circular waveguide. A wire probe launches a wave toward the open end. Measure the INNER diameter and depth, not the outside. The probe sets the polarisation."],
  ["Diameter and frequency", "Diameter cannot be changed by cutting. Aim for D / free-space wavelength between 0.60 and 0.75. Below TE11 cutoff nothing propagates; above TM01 the field becomes multimode. A narrow can needs a higher frequency or a wider replacement. A wide can needs a lower frequency or a nested smaller metal tube."],
  ["Depth and extension", "Use at least 0.75 guide wavelength of inner depth; one guide wavelength is a recommended starting point. Cutting a longer can is optional. Extend only at the open end, with the same inner diameter and a continuous conductive joint around the rim."],
  ["Probe placement", "The probe is a quarter FREE-SPACE wavelength long, placed a quarter GUIDE wavelength from the inside of the closed back. It points inward, normal to the side wall. Vertical probe means vertical polarisation; match the other end of the link."],
  ["Accuracy and limitations", "These are standard rules of thumb, accurate only to a few percent. Probe thickness, connector geometry, coatings and open-end reflection affect tuning. No impedance, matching network, gain or radiation pattern is calculated. Typical gain (5-9 dBi) and beamwidth (60-80 degrees) are only indicative."],
  ["Finish by tuning", "Use an SWR meter or NanoVNA; an SWR below 1.5 is a useful goal, not a guarantee. Start the wire slightly long, trim in small steps and check each change. Check probe placement, connector ground and the final assembly."],
  ["Safe construction", "Use all-metal steel or aluminium, remove grease, keep the back intact, deburr cuts and wear gloves and eye protection. Ensure bare-metal contact at the connector. Weatherproof with RF-transparent plastic and check local transmission rules."]
];
export function buildSteps(band, des) {
  if (!band) return [["Measure your can", "Enter valid inside dimensions to generate a personalised build guide."]];
  const steps = [
    ["Choose and prepare the can", "Use an all-metal can with a solid metal back. Clean it, remove sharp edges, and keep the back intact. Composite paper/plastic cans are unsuitable."],
    ["Measure the inside", `Inner diameter: ${fmtLength(band.d)}. Inner depth, from the inside back to the rim: ${fmtLength(band.length)}.`]
  ];
  if (!des) return steps.concat([["Choose a target", "Enter a valid target frequency, or use Suggest frequency. Can-only frequency information is still available."]]);
  steps.push(["Check the diameter", `At ${fmtFrequency(des.f)}, D / wavelength = ${des.ratio.toFixed(3)}. The recommended inner diameter is ${des.idealLow.toFixed(1)} to ${des.idealHigh.toFixed(1)} mm.`]);
  if (des.action === "impossible") return steps.concat([["STOP: below cutoff", "No probe position can make this can work at this frequency. Select a higher frequency or a wider can."]]);
  if (des.zone === "multimode") return steps.concat([["STOP: multimode design", "Choose a lower frequency or a smaller inner tube before building. The reported probe numbers are theoretical and unreliable in this regime."]]);
  if (des.action === "too_short") return steps.concat([["STOP: insufficient depth", `${actionText(des)}. Obtain enough depth or choose a suitable higher frequency before drilling.`]]);
  steps.push(
    ["Set the depth", `${actionText(des)}. Final suggested depth: ${fmtLength(des.finalLength)}. Cut or extend only the OPEN end. Never remove the closed back. For extension, keep the same inner diameter and continuous metal contact around the rim.`],
    ["Mark and drill the connector hole", `Mark the hole centre ${fmtLength(des.probeDistance)} from the INSIDE surface of the back wall. Select the hole size from your connector datasheet. Deburr and expose bare metal beneath the connector flange.`],
    ["Make the probe", `Solder a straight copper or brass wire, about 1.5-2 mm thick, to the centre pin. Length from the inside wall to tip: ${fmtLength(des.probeLength)}. Start a few percent long for tuning. Point toward the axis; do not let it touch the opposite wall.`],
    ["Assemble and aim", "Provide good connector ground contact. Probe orientation sets polarisation. Aim the open end at your target; the calculator does not predict the radiation pattern."],
    ["Tune the final assembly", "Measure with an SWR meter or NanoVNA. Trim the probe gradually and, if needed, adjust its axial placement. Recheck after every change; the calculated dimensions are only starting values."],
    ["Weatherproof and stay safe", "Use RF-transparent plastic at the opening and keep the can dry. Wear protection when cutting and drilling. Follow local frequency and transmit-power rules."]
  );
  return steps;
}
export function makeReport(band, des) {
  if (!band) throw new Error("Enter valid can dimensions before exporting a report.");
  return ["CANTENNA SIZING REPORT", "======================", "",
    `Inner diameter: ${fmtLength(band.d)}`, `Inner depth: ${fmtLength(band.length)}`,
    `Available extension: ${fmtLength(band.extension)}`, "",
    ...resultRows(band, des).map(([label, value]) => `${label}: ${value}`), "",
    ...(des ? des.messages.map(m => `[${m.level.toUpperCase()}] ${m.text}`)
      : ["No valid target frequency; this is a can-only report."]),
    "", "BUILD GUIDE", ...buildSteps(band, des).flatMap(([title, body], i) => [`${i + 1}. ${title}`, body, ""]),
    "Rules of thumb only. Fine-tune with an SWR meter / NanoVNA.",
    "No calculated gain, impedance or radiation pattern."].join("\n");
}
