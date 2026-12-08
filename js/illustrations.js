const L = (a, b, cls = "body") =>
  `<line class="${cls}" x1="${n(a[0])}" y1="${n(a[1])}" x2="${n(b[0])}" y2="${n(b[1])}"/>`;
const n = (v) => Math.round(v * 10) / 10;

function beside(a, b, dist) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const ox = (-dy / len) * dist;
  const oy = (dx / len) * dist;
  return [[a[0] + ox, a[1] + oy], [b[0] + ox, b[1] + oy]];
}

function onTop(a, b, dist) {
  let line = beside(a, b, dist);
  if ((line[0][1] + line[1][1]) / 2 > (a[1] + b[1]) / 2) line = beside(a, b, -dist);
  return line;
}

function side(p, work) {
  const quad = onTop(p.hip, p.knee, 6);
  const ham = beside(p.hip, p.knee, -6);
  const back = beside(p.sh, p.hip, -6);
  const core = onTop(p.sh, p.hip, 6);
  const mark =
    work === "quad"
      ? L(quad[0], quad[1], "muscle")
      : work === "ham"
        ? L(ham[0], ham[1], "muscle")
        : work === "back"
          ? L(back[0], back[1], "muscle")
          : work === "core"
            ? L(core[0], core[1], "muscle")
            : work === "chest"
              ? `<circle class="muscle" cx="${n(p.sh[0] + 9)}" cy="${n(p.sh[1] + 12)}" r="7" stroke="none"/>`
              : work === "shoulder"
                ? `<circle class="muscle" cx="${n(p.sh[0])}" cy="${n(p.sh[1])}" r="7" stroke="none"/>`
                : work === "lat"
                  ? `<ellipse class="muscle" cx="${n(p.sh[0] - 2)}" cy="${n((p.sh[1] + p.hip[1]) / 2)}" rx="6" ry="13"/>`
                  : "";
  return `${mark}
    <circle class="body" cx="${n(p.head[0])}" cy="${n(p.head[1])}" r="8"/>
    ${L(p.head, p.sh)}${L(p.sh, p.hip)}${L(p.hip, p.knee)}${L(p.knee, p.foot)}
    ${L(p.sh, p.elb)}${L(p.elb, p.hand)}`;
}

function front(p, work) {
  const mark =
    work === "shoulder"
      ? `<circle class="muscle" cx="${n(p.shL[0])}" cy="${n(p.shL[1])}" r="6.5"/><circle class="muscle" cx="${n(p.shR[0])}" cy="${n(p.shR[1])}" r="6.5"/>`
      : work === "chest"
        ? `<ellipse class="muscle" cx="${n(p.neck[0])}" cy="${n(p.neck[1] + 16)}" rx="18" ry="8"/>`
        : work === "lat"
          ? `<ellipse class="muscle" cx="${n(p.neck[0] - 14)}" cy="${n(p.neck[1] + 26)}" rx="5" ry="9"/><ellipse class="muscle" cx="${n(p.neck[0] + 14)}" cy="${n(p.neck[1] + 26)}" rx="5" ry="9"/>`
          : "";
  return `${mark}
    <circle class="body" cx="${n(p.head[0])}" cy="${n(p.head[1])}" r="8"/>
    ${L(p.head, p.neck)}${L(p.shL, p.shR)}${L(p.neck, p.hip)}
    ${L(p.shL, p.elbL)}${L(p.elbL, p.handL)}${L(p.shR, p.elbR)}${L(p.elbR, p.handR)}
    ${p.kneeL ? `${L(p.hip, p.kneeL)}${L(p.kneeL, p.footL)}${L(p.hip, p.kneeR)}${L(p.kneeR, p.footR)}` : ""}`;
}

const floor = `<line class="gear" x1="6" y1="108" x2="146" y2="108"/>`;
const db = (x, y) =>
  `<g class="gear"><line x1="${x - 12}" y1="${y}" x2="${x + 12}" y2="${y}"/><line x1="${x - 12}" y1="${y - 6}" x2="${x - 12}" y2="${y + 6}"/><line x1="${x + 12}" y1="${y - 6}" x2="${x + 12}" y2="${y + 6}"/></g>`;

function demo(label, start, end) {
  return `<svg viewBox="0 0 360 140" role="img" aria-label="${label}">
    <g transform="translate(8,2)">${start}</g>
    <g class="move" transform="translate(166,48)"><line x1="0" y1="10" x2="24" y2="10"/><polyline points="14,2 26,10 14,18"/></g>
    <g transform="translate(204,2)">${end}</g>
    <text class="tag" x="80" y="134" text-anchor="middle">inicio</text>
    <text class="tag" x="276" y="134" text-anchor="middle">fin</text>
  </svg>`;
}

const DRAWINGS = {
  prensa: demo(
    "Prensa de piernas. Inicio con las rodillas cerca del pecho, fin con las piernas extendidas. Trabajan los cuádriceps.",
    `${gearSeat(true)}<path class="gear" d="M118 14 l18 86 M112 22 h22 M122 92 h22"/>${side(
      { head: [40, 30], sh: [46, 44], hip: [52, 74], knee: [84, 46], foot: [116, 28], elb: [34, 58], hand: [26, 70] },
      "quad",
    )}`,
    `${gearSeat(true)}<path class="gear" d="M118 14 l18 86 M112 22 h22 M122 92 h22"/>${side(
      { head: [40, 32], sh: [46, 46], hip: [50, 78], knee: [96, 72], foot: [128, 62], elb: [34, 60], hand: [26, 72] },
      "quad",
    )}`,
  ),
  "press-pecho": demo(
    "Press de pecho en máquina. Inicio con los codos flexionados, fin con los brazos extendidos. Trabaja el pecho.",
    `${gearSeat(false)}<path class="gear" d="M78 50 h22 M74 46 v12 M100 46 v12"/>${side(
      { head: [42, 26], sh: [48, 42], hip: [50, 74], knee: [70, 90], foot: [94, 106], elb: [62, 58], hand: [78, 54] },
      "chest",
    )}`,
    `${gearSeat(false)}<path class="gear" d="M112 46 h22 M108 42 v12 M134 42 v12"/>${side(
      { head: [42, 26], sh: [48, 42], hip: [50, 74], knee: [70, 90], foot: [94, 106], elb: [78, 46], hand: [114, 48] },
      "chest",
    )}`,
  ),
  remo: demo(
    "Remo sentado en polea. Inicio con los brazos estirados, fin con los codos atrás. Trabaja la espalda.",
    `${gearSeat(false)}<path class="gear" d="M132 8 v96 M124 16 h16"/><line class="gear" x1="128" y1="16" x2="118" y2="52" stroke-dasharray="3 3"/>${side(
      { head: [48, 28], sh: [52, 44], hip: [50, 74], knee: [80, 88], foot: [108, 104], elb: [86, 50], hand: [116, 52] },
      "back",
    )}`,
    `${gearSeat(false)}<path class="gear" d="M132 8 v96 M124 16 h16"/><line class="gear" x1="128" y1="16" x2="72" y2="62" stroke-dasharray="3 3"/>${side(
      { head: [46, 26], sh: [50, 42], hip: [48, 74], knee: [78, 88], foot: [106, 104], elb: [36, 48], hand: [70, 62] },
      "back",
    )}`,
  ),
  hombros: demo(
    "Press de hombros en máquina. Inicio con las manos a la altura de los hombros, fin con los brazos arriba. Trabajan los hombros.",
    `${gearSeat(false)}<path class="gear" d="M28 58 h18 M104 58 h18 M36 52 v14 M112 52 v14"/>${front(
      {
        head: [74, 22],
        neck: [74, 36],
        shL: [52, 44],
        shR: [96, 44],
        elbL: [40, 62],
        elbR: [108, 62],
        handL: [36, 58],
        handR: [112, 58],
        hip: [74, 84],
        kneeL: [60, 100],
        kneeR: [88, 100],
        footL: [54, 108],
        footR: [94, 108],
      },
      "shoulder",
    )}`,
    `${gearSeat(false)}<path class="gear" d="M40 16 h16 M94 16 h16"/>${front(
      {
        head: [74, 28],
        neck: [74, 42],
        shL: [54, 50],
        shR: [94, 50],
        elbL: [48, 32],
        elbR: [100, 32],
        handL: [46, 16],
        handR: [102, 16],
        hip: [74, 86],
        kneeL: [60, 100],
        kneeR: [88, 100],
        footL: [54, 108],
        footR: [94, 108],
      },
      "shoulder",
    )}`,
  ),
  rdl: demo(
    "Peso muerto rumano. Inicio de pie, fin con la cadera atrás y las mancuernas bajas. Trabajan los isquios.",
    `${floor}${db(84, 74)}${side(
      { head: [62, 16], sh: [62, 32], hip: [62, 58], knee: [64, 80], foot: [66, 106], elb: [74, 50], hand: [84, 72] },
      "ham",
    )}`,
    `${floor}${db(96, 98)}${side(
      { head: [124, 40], sh: [108, 50], hip: [40, 66], knee: [64, 86], foot: [70, 106], elb: [100, 74], hand: [96, 96] },
      "ham",
    )}`,
  ),
  plancha: demo(
    "Plancha. Inicio con las rodillas en el piso, fin en una línea recta. Trabaja el abdomen.",
    `${floor}<path class="gear" d="M28 96 h28"/>${side(
      { head: [36, 62], sh: [52, 70], hip: [86, 78], knee: [108, 96], foot: [128, 104], elb: [40, 86], hand: [28, 100] },
      "core",
    )}`,
    `${floor}${side(
      { head: [26, 62], sh: [42, 64], hip: [96, 64], knee: [118, 78], foot: [136, 104], elb: [34, 82], hand: [20, 98] },
      "core",
    )}`,
  ),
  hack: demo(
    "Sentadilla en máquina hack. Inicio de pie, fin con los muslos paralelos al piso. Trabajan los cuádriceps.",
    `<path class="gear" d="M18 8 v100 M132 8 v100 M18 8 h114 M24 28 h20 M108 28 h16"/>${floor}${side(
      { head: [78, 22], sh: [74, 38], hip: [70, 62], knee: [86, 80], foot: [90, 104], elb: [58, 48], hand: [36, 32] },
      "quad",
    )}`,
    `<path class="gear" d="M18 8 v100 M132 8 v100 M18 8 h114 M24 36 h20 M108 36 h16"/>${floor}${side(
      { head: [70, 36], sh: [66, 52], hip: [62, 74], knee: [96, 74], foot: [96, 104], elb: [50, 60], hand: [32, 40] },
      "quad",
    )}`,
  ),
  "press-mancuernas": demo(
    "Press de pecho con mancuernas. Inicio a la altura del pecho, fin con los brazos extendidos. Trabaja el pecho.",
    `<path class="gear" d="M16 78 h120 l8 16 H24 z"/>${db(70, 58)}${side(
      { head: [36, 48], sh: [52, 58], hip: [100, 66], knee: [118, 52], foot: [132, 40], elb: [58, 74], hand: [70, 62] },
      "chest",
    )}`,
    `<path class="gear" d="M16 78 h120 l8 16 H24 z"/>${db(78, 28)}${side(
      { head: [36, 48], sh: [52, 58], hip: [100, 66], knee: [118, 52], foot: [132, 40], elb: [64, 42], hand: [78, 32] },
      "chest",
    )}`,
  ),
  jalon: demo(
    "Jalón al pecho. Inicio con los brazos arriba, fin con la barra en el pecho. Trabajan los dorsales.",
    `<path class="gear" d="M74 4 v14 M36 18 h76"/><path class="gear" d="M40 100 h70 v-16 H48 z"/>${front(
      {
        head: [74, 40],
        neck: [74, 54],
        shL: [52, 62],
        shR: [96, 62],
        elbL: [40, 44],
        elbR: [108, 44],
        handL: [42, 22],
        handR: [106, 22],
        hip: [74, 92],
      },
      "lat",
    )}`,
    `<path class="gear" d="M74 4 v14 M48 18 h52"/><line class="gear" x1="48" y1="18" x2="40" y2="70"/><line class="gear" x1="100" y1="18" x2="108" y2="70"/><path class="gear" d="M36 74 h76"/><path class="gear" d="M40 108 h70 v-16 H48 z"/>${front(
      {
        head: [74, 42],
        neck: [74, 56],
        shL: [50, 66],
        shR: [98, 66],
        elbL: [34, 82],
        elbR: [114, 82],
        handL: [42, 74],
        handR: [106, 74],
        hip: [74, 96],
      },
      "lat",
    )}`,
  ),
  "hombros-mancuernas": demo(
    "Press de hombros con mancuernas. Inicio a la altura de las orejas, fin arriba. Trabajan los hombros.",
    `${gearSeat(false)}${db(36, 48)}${db(112, 48)}${front(
      {
        head: [74, 24],
        neck: [74, 38],
        shL: [52, 48],
        shR: [96, 48],
        elbL: [40, 62],
        elbR: [108, 62],
        handL: [36, 50],
        handR: [112, 50],
        hip: [74, 86],
        kneeL: [60, 100],
        kneeR: [88, 100],
        footL: [54, 108],
        footR: [94, 108],
      },
      "shoulder",
    )}`,
    `${gearSeat(false)}${db(48, 14)}${db(100, 14)}${front(
      {
        head: [74, 30],
        neck: [74, 44],
        shL: [54, 52],
        shR: [94, 52],
        elbL: [50, 34],
        elbR: [98, 34],
        handL: [48, 16],
        handR: [100, 16],
        hip: [74, 86],
        kneeL: [60, 100],
        kneeR: [88, 100],
        footL: [54, 108],
        footR: [94, 108],
      },
      "shoulder",
    )}`,
  ),
  laterales: demo(
    "Elevaciones laterales. Inicio con los brazos al costado, fin a la altura de los hombros. Trabajan los hombros.",
    `${floor}${db(28, 78)}${db(120, 78)}${front(
      {
        head: [74, 16],
        neck: [74, 32],
        shL: [54, 42],
        shR: [94, 42],
        elbL: [42, 62],
        elbR: [106, 62],
        handL: [30, 80],
        handR: [118, 80],
        hip: [74, 70],
        kneeL: [62, 90],
        kneeR: [86, 90],
        footL: [56, 108],
        footR: [92, 108],
      },
      "shoulder",
    )}`,
    `${floor}${db(16, 42)}${db(132, 42)}${front(
      {
        head: [74, 16],
        neck: [74, 32],
        shL: [54, 42],
        shR: [94, 42],
        elbL: [34, 42],
        elbR: [114, 42],
        handL: [16, 42],
        handR: [132, 42],
        hip: [74, 70],
        kneeL: [62, 90],
        kneeR: [86, 90],
        footL: [56, 108],
        footR: [92, 108],
      },
      "shoulder",
    )}`,
  ),
};

function gearSeat(reclined) {
  return reclined
    ? `<path class="gear" d="M20 18 l8 62 h40 v-14 H36"/>`
    : `<path class="gear" d="M24 22 v58 h42 v-12 H36"/>`;
}

export function drawing(id) {
  return DRAWINGS[id] || DRAWINGS.prensa;
}
