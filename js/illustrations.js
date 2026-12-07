const open = `<svg viewBox="0 0 160 112" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`;
const close = `</svg>`;
const dim = (body) => `<g opacity="0.45">${body}</g>`;

function fig(body) {
  return open + body + close;
}

const head = (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="none"/>`;

export const DRAWINGS = {
  prensa: fig(`
    ${dim(`<path d="M18 78h28l8-24h22"/><path d="M118 34h22v44h-14"/>`)}
    ${head(46, 40)}
    <path d="M46 47l-8 22-16 8M38 69l22 6 18-16"/>
    <path d="M78 59l22-8 16 8"/>
    <path d="M116 59l8-6"/>
  `),
  "press-pecho": fig(`
    ${dim(`<path d="M28 84h40l6-28H34z"/><path d="M78 48h36M78 64h36"/>`)}
    ${head(48, 36)}
    <path d="M48 43v28M48 52l24 6M48 58l24 8"/>
    <path d="M48 71l-8 14M48 71l12 12"/>
  `),
  remo: fig(`
    ${dim(`<path d="M30 80h46"/><path d="M108 58h28M108 58c-18 8-28 8-40 0"/>`)}
    ${head(58, 40)}
    <path d="M58 47v26M58 56l28 4M58 73l-6 12M58 73l10 10"/>
    <path d="M86 60l16-2"/>
  `),
  hombros: fig(`
    ${dim(`<path d="M40 86h36l4-22H44z"/><path d="M58 28h10v16"/>`)}
    ${head(62, 42)}
    <path d="M62 49v24M62 56l16-16M62 56l-16-16"/>
    <path d="M62 73l-8 14M62 73l10 12"/>
  `),
  rdl: fig(`
    ${head(78, 28)}
    <path d="M78 35l-6 22 28 16"/>
    <path d="M72 57l-8 28M100 73l6 18"/>
    <path d="M66 52l-16 10M66 52l6 16"/>
    ${dim(`<rect x="42" y="60" width="14" height="8" rx="2"/><rect x="66" y="66" width="14" height="8" rx="2"/>`)}
  `),
  plancha: fig(`
    ${head(36, 48)}
    <path d="M43 50h62l18 8"/>
    <path d="M52 50v16M96 54v14"/>
    ${dim(`<path d="M28 78h112"/>`)}
  `),
  hack: fig(`
    ${dim(`<path d="M34 24v64M126 24v64M34 24h92"/><path d="M48 88h64"/>`)}
    ${head(80, 32)}
    <path d="M80 39v16l-16 16-8 16M80 55l18 14 6 18"/>
    <path d="M64 48l-10 6"/>
  `),
  "press-mancuernas": fig(`
    ${dim(`<path d="M24 70h112"/><path d="M36 70v14h88V70"/>`)}
    ${head(46, 42)}
    <path d="M53 46h48M70 46v10"/>
    <path d="M78 40v-16M96 42v-14"/>
    ${dim(`<rect x="70" y="20" width="16" height="8" rx="2"/><rect x="88" y="24" width="16" height="8" rx="2"/>`)}
  `),
  jalon: fig(`
    ${dim(`<path d="M80 16v18M48 34h64"/><path d="M46 86h40"/>`)}
    ${head(70, 48)}
    <path d="M70 55v22M70 62l-16-16M70 62l18-14"/>
    <path d="M70 77l-8 12M70 77l10 10"/>
  `),
  "hombros-mancuernas": fig(`
    ${dim(`<path d="M48 88h40l4-20H52z"/>`)}
    ${head(70, 40)}
    <path d="M70 47v24M70 54l18-20M70 54l-18-20"/>
    <path d="M70 71l-8 16M70 71l10 14"/>
    ${dim(`<rect x="84" y="28" width="14" height="8" rx="2"/><rect x="40" y="28" width="14" height="8" rx="2"/>`)}
  `),
  laterales: fig(`
    ${head(80, 28)}
    <path d="M80 35v32M80 78l-10 20M80 78l12 18"/>
    <path d="M80 48l-36-6M80 48l36-6"/>
    ${dim(`<rect x="28" y="38" width="16" height="8" rx="2"/><rect x="116" y="38" width="16" height="8" rx="2"/>`)}
  `),
};

export function drawing(id) {
  return DRAWINGS[id] || DRAWINGS.prensa;
}
