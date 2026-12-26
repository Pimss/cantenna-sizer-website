import { NP_TO_DB, decay, cutoffWavelength, TM01 } from "./core.js";
import { fmtFrequency, fmtLength, actionText } from "./model.js";

export function lessonSections(band, des) {
  const unavailable = "Enter valid can dimensions and frequency to see your numerical example.";
  const guide = des?.guide;
  const cutoffNumbers = band
    ? `Your can: D = ${band.d.toFixed(1)} mm. TE11 cutoff wavelength = ${cutoffWavelength(band.d).toFixed(1)} mm; cutoff = ${fmtFrequency(band.cutoff)}. TM01 cutoff wavelength = ${cutoffWavelength(band.d, TM01).toFixed(1)} mm; cutoff = ${fmtFrequency(band.tm01)}.`
    : unavailable;
  let guideNumbers = unavailable;
  if (des) {
    if (guide !== null) guideNumbers = `At ${fmtFrequency(des.f)}, free-space wavelength = ${fmtLength(des.lambda0)}. Guide wavelength = ${fmtLength(guide)}, or ${(guide / des.lambda0).toFixed(2)} times the free-space wavelength.`;
    else {
      const alpha = decay(des.f, des.d);
      guideNumbers = alpha === null
        ? "At cutoff the axial propagation constant is zero; no finite guide wavelength or usable probe location exists."
        : `BELOW cutoff: no travelling wave. Decay constant = ${alpha.toFixed(1)} Np/m = ${(alpha * NP_TO_DB / 100).toFixed(2)} dB per cm. Over this can's depth the ideal field drops ${(alpha * NP_TO_DB * des.length / 1000).toFixed(1)} dB.`;
    }
  }
  let depthNumbers = unavailable;
  if (des && guide !== null) {
    const alpha = decay(des.f, des.d, TM01);
    depthNumbers = `Minimum depth = ${fmtLength(des.minimum)}; recommended = ${fmtLength(des.recommended)}. ${actionText(des)}. `;
    depthNumbers += alpha === null ? "TM01 can propagate too; it does not decay. This design is outside the single-mode range."
      : `Unwanted TM01 decays ${(alpha * NP_TO_DB / 100).toFixed(2)} dB per cm; after the minimum depth the ideal field is down ${(alpha * NP_TO_DB * des.minimum / 1000).toFixed(1)} dB.`;
  } else if (des) depthNumbers = "Below cutoff, no propagating-wave depth rule applies.";
  return [
    {
      title: "1. The can is a waveguide",
      body: "An air-filled metal tube admits certain electromagnetic field patterns called modes. Each has a cutoff frequency. The dominant TE11 mode is the first that can travel along a round can. TE means transverse electric: no electric field component along the axis. A probe parallel to the electric field excites the mode and sets its polarisation.",
      equation: "TE11: electric field transverse to the can axis",
      numbers: band ? `The field figure shows the ideal cross-section for your ${band.d.toFixed(1)} mm can. Relative arrows show direction, not measured amplitude.` : unavailable,
      figure: "field"
    },
    {
      title: "2. Cutoff: where 1.706 times diameter comes from",
      body: "The wave equation in a circular pipe has Bessel-function solutions. For TE modes the axial magnetic field is proportional to Jn(kc rho) cos(n phi). At a conducting wall the tangential electric field vanishes: Jn'(kc a) = 0. For TE11 the first derivative root is 1.8412. TM modes instead use Jn(kc a) = 0; TM01 has root 2.4048. Between these first two cutoffs only TE11 propagates.",
      equation: "a = D/2; kc a = 1.8412\nlambda_c = 2 pi / kc = pi D / 1.8412 = 1.706 D\nfc = c / lambda_c\nTM01: lambda_c = pi D / 2.4048 = 1.306 D",
      numbers: `${cutoffNumbers} The next figure combines these mode cutoffs with the guide-wavelength curve.`
    },
    {
      title: "3. Travelling down the can: guide wavelength",
      body: "The transverse wave number is fixed by the wall. The axial propagation constant is what remains of the free-space wave number: beta squared = k0 squared - kc squared. The guide wavelength is always longer than the free-space wavelength. Near cutoff it grows without bound; far above cutoff the ratio approaches one. Below cutoff the field decays exponentially rather than travelling.",
      equation: "k0 = 2 pi / lambda0\nbeta = sqrt(k0^2 - kc^2)\nlambda_g = lambda0 / sqrt(1 - (fc/f)^2)\nBelow cutoff: alpha = sqrt(kc^2 - k0^2); E(z) ~ exp(-alpha z)",
      numbers: guideNumbers, figure: "dispersion"
    },
    {
      title: "4. Why the 0.60 to 0.75 window?",
      body: "TE11 starts at D/lambda0 = 1.8412/pi, about 0.586. TM01 starts at 2.4048/pi, about 0.766. The recommended window leaves margin from both edges. Near the lower edge the guide wavelength is very sensitive to frequency, while near the upper edge unwanted modes are close to propagation. This window is a practical recommendation, not an optimized RF result.",
      equation: "Recommended: 0.60 <= D / lambda0 <= 0.75",
      numbers: des ? `Your ratio is ${des.ratio.toFixed(3)}. Zone: ${des.zone.replaceAll("_", " ")}. Across the recommended window, lambda_g/lambda0 falls from about 4.67 to 1.60.` : unavailable
    },
    {
      title: "5. The probe: two different quarter wavelengths",
      body: "Wire length and placement are different, perpendicular measurements. Wire length starts at the INSIDE side-wall surface and ends at the exposed conductor tip; include any exposed connector centre pin, not just the separately soldered wire. Its starting length is lambda0/4, a quarter FREE-SPACE wavelength.",
      paragraphs: [
        "Why a quarter wavelength? The wire is approximated as a monopole fed against the conducting wall, which provides the ground/return conductor. In the ideal infinite-ground-plane analogy, a virtual image of the quarter-wave wire completes a half-wave dipole. The image is mathematical, not a second physical wire. This motivates a starting length, not an exact resonance calculation for a finite curved can. The transverse TE11 field explains orientation and coupling, not the wire's resonant length.",
        "Length versus placement: Higher frequency means a shorter nominal wire; at fixed frequency, changing diameter does not change this length rule. Placement instead uses lambda_g/4 from the INSIDE closed back to the probe hole: the first maximum of the ideal back-reflected standing wave. Diameter changes cutoff and guide wavelength, so it can change placement.",
        "Finish by tuning: Connector dielectric, exposed pin, wire thickness, curved wall and coupling can change the tuned length. Start slightly long and tune the complete assembly with an SWR meter or NanoVNA; no resonance, impedance or SWR is computed here.",
        "Figure A shows the exposed wall-to-tip measurement; figure B shows the ideal ground-plane analogy. Both areas are schematic, not to scale. The dashed grey image is virtual, not a physical wire.",
        "In the standing-wave figure, the dashed grey curve is the reflection-only pattern, |sin(2 pi z / lambda_g)|. The solid blue curve shows the standing wave behind the probe and constant-amplitude travelling wave beyond it. This is an idealised illustration, not a measured simulation; aperture reflection and real matching are not modelled."
      ],
      equation: "Wire length = lambda0 / 4 = c / (4 f)   [inside side wall -> conductor tip]\nPosition = lambda_g / 4   [inside closed back -> probe hole]\n|E(z)| ~ |sin(2 pi z / lambda_g)|   [placement illustration, not wire resonance]",
      numbers: des && guide !== null ? `At ${fmtFrequency(des.f)}, lambda0 = ${fmtLength(des.lambda0)}. Wire from inside side wall: ${fmtLength(des.probeLength)}. Separate position from inside back: ${fmtLength(des.probeDistance)}.${des.level === "bad" ? " These nominal dimensions do not fix a multimode or insufficient-depth design." : ""}`
        : des ? "At or below cutoff, a quarter-wave wire cannot make this can propagate; no usable probe placement is available." : unavailable,
      figures: ["probe-length", "standing"]
    },
    {
      title: "6. Depth and the open end",
      body: "The aperture radiates into free space and reflects some energy back. Depth therefore influences the real match. The minimum of 0.75 guide wavelength and recommendation of one guide wavelength are empirical rules. Below their own cutoffs, unwanted modes decay along the can. Adequate depth gives them room to fade before the aperture. A longer can does no harm but adds size; cutting is optional.",
      equation: "Minimum inner depth = 0.75 lambda_g\nRecommended starting depth = 1 lambda_g",
      numbers: depthNumbers
    },
    {
      title: "7. What the tool leaves out",
      body: "The mathematics assumes a perfectly round, air-filled ideal conducting waveguide. It does not model losses, wall coating, probe thickness, connector geometry, exact aperture reflection, matching networks, impedance, gain or radiation pattern. The standing-wave drawing is a full-reflection illustration, not a measured antenna simulation. Use the calculated dimensions as starting values and finish with an SWR meter or NanoVNA. For deeper theory, consult a microwave-engineering textbook's circular-waveguide chapter.",
      equation: "Calculate -> build carefully -> measure -> tune",
      numbers: "Typical gain and beamwidth are qualitative context only, not calculated outputs."
    }
  ];
}
