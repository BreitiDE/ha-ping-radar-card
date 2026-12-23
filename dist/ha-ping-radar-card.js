/**
 * HA Ping Radar Card
 * Zeigt Ping-Antwortzeiten als Radar rund um Home Assistant.
 * https://github.com/BreitiDE/ha-ping-radar-card  ·  MIT-Lizenz
 */
const VERSION = "1.0.2";
const CARD = "ha-ping-radar-card";
const EDITOR = "ha-ping-radar-card-editor";

/* ------------------------------------------------------------------ Texte */

const TEXTS = {
  de: {
    default_title: "Netzwerk-Antwortzeiten",
    reachable: "{n} von {m} erreichbar",
    no_answer: "keine Antwort",
    missing: "Entität fehlt",
    no_area: "Ohne Bereich",
    empty: "Keine Geräte ausgewählt. Wähle im Karteneditor Deine Ping-Sensoren aus.",
    below: "unter {a} ms",
    between: "{a} bis {b} ms",
    above: "ab {b} ms",
    card_desc: "Ping-Antwortzeiten als Radar rund um Home Assistant",
    ed_title: "Titel",
    ed_entities: "Geräte (Sensoren mit Antwortzeit)",
    ed_add_all: "Alle Ping-Sensoren hinzufügen",
    ed_none_found: "Keine weiteren Ping-Sensoren gefunden.",
    ed_names: "Namen und Symbole",
    ed_name: "Name",
    ed_icon: "Symbol",
    ed_look: "Darstellung",
    ed_view: "Ansicht",
    ed_scale: "Abstandsskala",
    ed_max_ms: "Äußerster Ring (ms)",
    ed_warning_ms: "Gelb ab (ms)",
    ed_critical_ms: "Rot ab (ms)",
    ed_visible: "Ein- und ausblenden",
    ed_show_title: "Titel oben anzeigen",
    ed_show_count: "„x von y erreichbar“ oben anzeigen",
    ed_show_legend: "Farblegende unten anzeigen",
    ed_show_offline: "Nicht erreichbare Geräte anzeigen",
    ed_help_max_ms: "Leer lassen für automatisch",
    ed_hub_size: "Größe des Home-Assistant-Symbols (px)",
    ed_help_hub_size: "Durchmesser, leer lassen für automatisch",
    view_radar: "Radar",
    view_network: "Netzwerk",
    view_areas: "Radar nach Bereichen",
    scale_log: "Logarithmisch",
    scale_linear: "Linear",
  },
  en: {
    default_title: "Network response times",
    reachable: "{n} of {m} reachable",
    no_answer: "no response",
    missing: "entity missing",
    no_area: "No area",
    empty: "No devices selected. Pick your ping sensors in the card editor.",
    below: "below {a} ms",
    between: "{a} to {b} ms",
    above: "{b} ms and above",
    card_desc: "Ping response times as a radar around Home Assistant",
    ed_title: "Title",
    ed_entities: "Devices (response time sensors)",
    ed_add_all: "Add all ping sensors",
    ed_none_found: "No further ping sensors found.",
    ed_names: "Names and icons",
    ed_name: "Name",
    ed_icon: "Icon",
    ed_look: "Appearance",
    ed_view: "View",
    ed_scale: "Distance scale",
    ed_max_ms: "Outermost ring (ms)",
    ed_warning_ms: "Yellow from (ms)",
    ed_critical_ms: "Red from (ms)",
    ed_visible: "Show and hide",
    ed_show_title: "Show title at the top",
    ed_show_count: "Show “x of y reachable” at the top",
    ed_show_legend: "Show colour legend at the bottom",
    ed_show_offline: "Show unreachable devices",
    ed_help_max_ms: "Leave empty for automatic",
    ed_hub_size: "Home Assistant icon size (px)",
    ed_help_hub_size: "Diameter, leave empty for automatic",
    view_radar: "Radar",
    view_network: "Network",
    view_areas: "Radar by area",
    scale_log: "Logarithmic",
    scale_linear: "Linear",
  },
};

const langOf = (hass) => (hass?.locale?.language || hass?.language || navigator.language || "en");
const tr = (hass, key, vars = {}) => {
  const set = langOf(hass).toLowerCase().startsWith("de") ? TEXTS.de : TEXTS.en;
  return (set[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
};

/* ----------------------------------------------------------- Konfiguration */

const DEFAULTS = {
  view: "radar",
  scale: "log",
  warning_ms: 20,
  critical_ms: 100,
  show_title: true,
  show_count: true,
  show_legend: true,
  show_offline: true,
};
const VIEWS = ["radar", "network", "areas"];
const SCALES = ["log", "linear"];

const entityList = (config) =>
  (Array.isArray(config?.entities) ? config.entities : [])
    .map((e) => (typeof e === "string" ? { entity: e } : e))
    .filter((e) => e && typeof e.entity === "string" && e.entity);

/* ------------------------------------------------------------ Gerätedaten */

const UNIT_MS = { ms: 1, s: 1000, "µs": 0.001, "μs": 0.001, us: 0.001, min: 60000 };

/** Antwortzeit in ms oder null (unknown, unavailable, keine Zahl). */
function responseMs(stateObj) {
  if (!stateObj || stateObj.state === "" || stateObj.state == null) return null;
  const value = Number(stateObj.state);
  if (!Number.isFinite(value) || value < 0) return null;
  return value * (UNIT_MS[stateObj.attributes?.unit_of_measurement] ?? 1);
}

const SUFFIX = /[\s_\-–:]*(last response time|response time|round[- ]trip time( average| avg| minimum| maximum)?|letzte antwortzeit|antwortzeit|ping( time| zeit)?|latency|latenz)\s*$/i;

function deviceOf(hass, entityId) {
  const entry = hass.entities?.[entityId];
  return entry?.device_id ? hass.devices?.[entry.device_id] : undefined;
}

function defaultName(hass, entityId) {
  const device = deviceOf(hass, entityId);
  const fromDevice = device?.name_by_user || device?.name;
  if (fromDevice) return fromDevice;
  const friendly = hass.states[entityId]?.attributes?.friendly_name || entityId.split(".")[1].replace(/_/g, " ");
  return friendly.replace(SUFFIX, "").trim() || friendly;
}

function areaName(hass, entityId) {
  const id = hass.entities?.[entityId]?.area_id || deviceOf(hass, entityId)?.area_id;
  return id ? hass.areas?.[id]?.name || null : null;
}

const ICON_RULES = [
  [/fritz|router|gateway|speedport/i, "mdi:router-wireless"],
  [/access.?point|repeater|\bap\b|wlan|wifi|unifi/i, "mdi:access-point"],
  [/switch|meraki|cisco/i, "mdi:switch"],
  [/\bnas\b|synology|qnap|truenas|isilon/i, "mdi:nas"],
  [/drucker|printer/i, "mdi:printer"],
  [/klingel|doorbell/i, "mdi:doorbell-video"],
  [/kamera|camera|\bcam/i, "mdi:cctv"],
  [/\btv\b|fernseh|television|chromecast|fire.?tv/i, "mdi:television"],
  [/tablet|ipad/i, "mdi:tablet"],
  [/handy|phone|pixel|galaxy/i, "mdi:cellphone"],
  [/laptop|notebook|macbook/i, "mdi:laptop"],
  [/\bpc\b|desktop|computer/i, "mdi:desktop-tower-monitor"],
  [/server|proxmox|docker|raspberry/i, "mdi:server"],
  [/internet|dns|google|cloud|1\.1\.1\.1|8\.8\.8\.8/i, "mdi:cloud"],
  [/wechselrichter|inverter|solar|\bpv\b/i, "mdi:solar-power"],
  [/steckdose|shelly|plug|socket/i, "mdi:power-socket-de"],
  [/sauger|vacuum|robo/i, "mdi:robot-vacuum"],
  [/esp|sensor/i, "mdi:chip"],
  [/lautsprecher|speaker|sonos|echo/i, "mdi:speaker"],
];
const guessIcon = (text) => ICON_RULES.find(([re]) => re.test(text))?.[1] || "mdi:lan-connect";

/** Findet Sensoren, die nach einer Ping-Antwortzeit aussehen. */
function findPingSensors(hass) {
  const re = /(last_response_time|response_time|round_trip_time(_average|_avg)?|antwortzeit|_ping|ping_time|latency)(_\d+)?$/;
  return Object.keys(hass.states)
    .filter((id) => id.startsWith("sensor.") && re.test(id))
    .filter((id) => (hass.states[id].attributes?.unit_of_measurement ?? "ms") in UNIT_MS)
    .filter((id) => !hass.entities?.[id]?.hidden)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

/* ------------------------------------------------------------------ Skala */

const NICE = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 60000];

function makeScale(kind, maxMs, r0, r1) {
  const f = kind === "linear" ? (m) => m / maxMs : (m) => Math.log(1 + m / 2) / Math.log(1 + maxMs / 2);
  return (m) => r0 + (r1 - r0) * Math.min(1, Math.max(0, f(m)));
}

/** Ringe von außen nach innen, mit genug Platz für die Beschriftung. */
function pickRings(kind, maxMs, radius, r0) {
  const candidates = kind === "linear" ? [0.25, 0.5, 0.75].map((x) => Math.round(maxMs * x)) : NICE.filter((v) => v < maxMs);
  const rings = [maxMs];
  for (const v of candidates.reverse()) {
    if (radius(rings[rings.length - 1]) - radius(v) >= 25 && radius(v) - r0 > 8) rings.push(v);
  }
  return rings;
}

/* -------------------------------------------------------------- Anordnung */

const TAU = Math.PI * 2;
const overlap = (a, b) =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/** Schneidet die Strecke (x0,y0)-(x1,y1) das Rechteck b? */
function crosses(x0, y0, x1, y1, b) {
  let lo = 0, hi = 1;
  const dx = x1 - x0, dy = y1 - y0;
  for (const [p, q] of [[-dx, x0 - b[0]], [dx, b[2] - x0], [-dy, y0 - b[1]], [dy, b[3] - y0]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) lo = Math.max(lo, t); else hi = Math.min(hi, t);
    if (lo > hi) return false;
  }
  return true;
}

/**
 * Verteilt die Geräte auf Winkel und Beschriftungsseiten, sodass möglichst nichts
 * überlappt. Der Abstand zur Mitte (r) ist fest, denn er ist die Aussage der Karte.
 * items: { a, side, r, lw, sector? } · side: 0 rechts, 1 links, 2 unten, 3 oben
 */
function arrange(items, geo, fixed, { iterations, warm }) {
  const { cx, cy, W, H, nr, lh } = geo;
  const n = items.length;
  let seed = 4711;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const place = (i, a, side) => {
    const it = items[i];
    const x = cx + it.r * Math.cos(a), y = cy + it.r * Math.sin(a), w = it.lw;
    const label =
      side === 0 ? [x + nr + 5, y - lh / 2, x + nr + 5 + w, y + lh / 2]
      : side === 1 ? [x - nr - 5 - w, y - lh / 2, x - nr - 5, y + lh / 2]
      : side === 2 ? [x - w / 2, y + nr + 1, x + w / 2, y + nr + 1 + lh]
      : [x - w / 2, y - nr - 1 - lh, x + w / 2, y - nr - 1];
    return { a, side, x, y, node: [x - nr - 2, y - nr - 2, x + nr + 2, y + nr + 2], label };
  };
  const out = (b) => Math.max(0, 3 - b[0]) + Math.max(0, b[2] - W + 3) + Math.max(0, 2 - b[1]) + Math.max(0, b[3] - H + 2);

  const single = (i, p) => {
    let c = 1000 * out(p.label) + 1000 * out(p.node);
    for (const f of fixed) c += 4 * overlap(p.label, f) + 6 * overlap(p.node, f);
    const cos = Math.cos(p.a), sin = Math.sin(p.a);
    if (p.side < 2) c += (p.side === 0 ? cos : -cos) < -0.1 ? 90 : 0;
    else c += 45 + ((p.side === 2 ? sin : -sin) < 0.3 ? 90 : 0);
    if (items[i].sector) {
      const [lo, hi] = items[i].sector;
      c += 60000 * (Math.max(0, lo - p.a) + Math.max(0, p.a - hi));
    }
    if (warm) c += 60 * Math.min(4, Math.abs(p.a - items[i].a)) + (p.side !== items[i].side ? 15 : 0);
    return c;
  };
  const pair = (p, q) => {
    let c = 10 * overlap(p.node, q.node) + 5 * (overlap(p.node, q.label) + overlap(p.label, q.node) + overlap(p.label, q.label));
    if (crosses(cx, cy, p.x, p.y, q.node)) c += 260;
    if (crosses(cx, cy, q.x, q.y, p.node)) c += 260;
    if (crosses(cx, cy, p.x, p.y, q.label)) c += 160;
    if (crosses(cx, cy, q.x, q.y, p.label)) c += 160;
    let d = Math.abs(p.a - q.a) % TAU;
    d = Math.min(d, TAU - d);
    return c + 70 / (d + 0.08);
  };
  const costOf = (i, p, all) => {
    let c = single(i, p);
    for (let j = 0; j < n; j++) if (j !== i) c += pair(p, all[j]);
    return c;
  };

  let cur = items.map((it, i) => place(i, it.a, it.side));
  let total = 0, best = cur.slice(), bestTotal = 0;
  const started = performance.now();
  for (let k = 0; k < iterations; k++) {
    if (k % 256 === 0 && performance.now() - started > 180) break;
    const T = (warm ? 60 : 1500) * (1 - k / iterations) ** 3 + 0.5;
    const i = (rnd() * n) | 0;
    let a = cur[i].a, side = cur[i].side;
    const kind = rnd();
    if (kind < 0.25) side = (rnd() * 4) | 0;
    else {
      a += (rnd() - 0.5) * (kind < 0.45 && !warm ? 5 : 0.4);
      if (rnd() < 0.5) side = Math.cos(a) < 0 ? 1 : 0;
    }
    if (!items[i].sector) a = ((a % TAU) + TAU) % TAU;
    const next = place(i, a, side);
    const delta = costOf(i, next, cur) - costOf(i, cur[i], cur);
    if (delta < 0 || rnd() < Math.exp(-delta / T)) {
      cur[i] = next;
      total += delta;
      if (total < bestTotal - 1e-6) { bestTotal = total; best = cur.slice(); }
    }
  }

  // Letzte Absicherung: Lieber eine Beschriftung weglassen als unlesbar übereinander schreiben.
  const visible = best.map(() => true);
  const clash = (i) => {
    let c = out(best[i].label) * 20;
    for (const f of fixed) c += overlap(best[i].label, f);
    best.forEach((q, j) => {
      if (j !== i) c += overlap(best[i].label, q.node) + (visible[j] ? overlap(best[i].label, q.label) : 0);
    });
    return c;
  };
  for (;;) {
    let worst = -1, worstC = 25;
    best.forEach((_, i) => { if (visible[i]) { const c = clash(i); if (c > worstC) { worst = i; worstC = c; } } });
    if (worst < 0) break;
    visible[worst] = false;
  }
  return { placed: best.map((p, i) => ({ a: p.a, side: p.side, showLabel: visible[i] })), hidden: visible.filter((v) => !v).length };
}

/* ------------------------------------------------------------------ Karte */

const STYLE = `
  :host { display: block; height: 100%; }
  ha-card { height: 100%; display: flex; flex-direction: column; overflow: hidden; box-sizing: border-box;
    --ok: var(--success-color, #43a047); --warn: var(--warning-color, #ffa600);
    --bad: var(--error-color, #db4437); --off: var(--disabled-text-color, #8b8b8b);
    --bg: var(--ha-card-background, var(--card-background-color, #fff)); }
  [hidden] { display: none !important; }
  .head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 14px; padding: 14px 16px 0; }
  .title { font-size: var(--ha-font-size-xl, 20px); line-height: 1.3; color: var(--primary-text-color); overflow-wrap: anywhere; }
  .count { margin-left: auto; font-size: 14px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .stage { position: relative; flex: 1 1 auto; min-height: 220px; overflow: hidden; }
  svg.lines { position: absolute; inset: 0; width: 100%; height: 100%; }
  .ring { fill: none; stroke: var(--divider-color, #e0e0e0); }
  .ring.off { stroke-dasharray: 3 6; }
  .sector { stroke: var(--divider-color, #e0e0e0); }
  .link { stroke-width: 1.5; stroke-opacity: .45; stroke-linecap: round; }
  .network .link { stroke-opacity: .8; }
  .network .link.ok { stroke-width: 3.5; } .network .link.warn { stroke-width: 2.5; }
  .link.off { stroke-dasharray: 4 5; }
  .link.ok { stroke: var(--ok); } .link.warn { stroke: var(--warn); } .link.bad { stroke: var(--bad); } .link.off { stroke: var(--off); }
  .tick, .area { position: absolute; transform: translate(-50%, -50%); white-space: nowrap; color: var(--secondary-text-color); pointer-events: none; }
  .tick { font-size: 11px; line-height: 14px; padding: 0 4px; background: var(--bg); border-radius: 4px; font-variant-numeric: tabular-nums; }
  .area { font-weight: 500; line-height: 20px; overflow: hidden; text-overflow: ellipsis; }
  .hub, .node { position: absolute; left: 0; top: 0; border-radius: 50%; display: grid; place-items: center; box-sizing: border-box; }
  .hub { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); }
  .node { padding: 0; margin: 0; font: inherit; color: var(--primary-text-color); cursor: pointer; border: 2px solid var(--c);
    background: linear-gradient(color-mix(in srgb, var(--c) 20%, transparent) 0 100%), var(--bg); -webkit-tap-highlight-color: transparent; }
  .node.ok { --c: var(--ok); } .node.warn { --c: var(--warn); } .node.bad { --c: var(--bad); } .node.off { --c: var(--off); }
  .node:hover, .node:focus-visible { z-index: 3; }
  .node:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  .label { position: absolute; pointer-events: none; white-space: nowrap; text-align: left; color: var(--primary-text-color);
    text-shadow: 0 0 3px var(--bg), 0 0 3px var(--bg), 0 0 3px var(--bg), 0 0 2px var(--bg); }
  .label small { display: block; font-size: .92em; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .s0 .label { left: calc(100% + 5px); top: 50%; transform: translateY(-50%); }
  .s1 .label { right: calc(100% + 5px); top: 50%; transform: translateY(-50%); text-align: right; }
  .s2 .label { top: calc(100% + 1px); left: 50%; transform: translateX(-50%); text-align: center; }
  .s3 .label { bottom: calc(100% + 1px); left: 50%; transform: translateX(-50%); text-align: center; }
  .node.nolabel .label { visibility: hidden; }
  .node.nolabel:hover .label, .node.nolabel:focus-visible .label { visibility: visible; background: var(--bg); }
  .empty { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; padding: 24px; color: var(--secondary-text-color); }
  .legend { display: flex; flex-wrap: wrap; gap: 4px 16px; padding: 4px 16px 14px; font-size: 13px; color: var(--secondary-text-color); }
  .legend span { display: inline-flex; align-items: center; gap: 6px; }
  .legend i { width: 10px; height: 10px; border-radius: 50%; }
  .legend .ok { background: var(--ok); } .legend .warn { background: var(--warn); } .legend .bad { background: var(--bad); } .legend .off { background: var(--off); }
`;

const SVG_NS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};
const htmlEl = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};

class HaPingRadarCard extends HTMLElement {
  static async getConfigElement() {
    // Lädt ha-form nach, falls es noch nicht registriert ist.
    if (!customElements.get("ha-form")) {
      try {
        const helpers = await window.loadCardHelpers?.();
        const card = await helpers?.createCardElement({ type: "entities", entities: [] });
        await card?.constructor?.getConfigElement?.();
      } catch (err) {
        console.warn(`${CARD}: ha-form konnte nicht vorgeladen werden`, err);
      }
    }
    return document.createElement(EDITOR);
  }

  static getStubConfig(hass) {
    return {
      title: tr(hass, "default_title"),
      view: "radar",
      entities: findPingSensors(hass).slice(0, 12).map((entity) => ({ entity })),
    };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._nodes = new Map();
    this._layout = new Map();
    this._size = { w: 0, h: 0 };
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    if (config.entities !== undefined && !Array.isArray(config.entities)) throw new Error("„entities“ muss eine Liste sein / must be a list");
    if (config.view && !VIEWS.includes(config.view)) throw new Error(`view: ${VIEWS.join(" | ")}`);
    if (config.scale && !SCALES.includes(config.scale)) throw new Error(`scale: ${SCALES.join(" | ")}`);
    this._config = { ...DEFAULTS, ...config };
    this._items = entityList(config).filter((e, i, all) => all.findIndex((x) => x.entity === e.entity) === i);
    this._watched = null;
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    const watched = [hass.entities, hass.devices, hass.areas, langOf(hass), ...this._items.map((e) => hass.states[e.entity])];
    if (this._watched?.length === watched.length && watched.every((v, i) => v === this._watched[i])) return;
    this._watched = watched;
    this._update();
  }
  get hass() { return this._hass; }

  set layout(value) { this._viewLayout = value; this._applyHeight(); }
  get layout() { return this._viewLayout; }

  getCardSize() { return 9; }
  getGridOptions() { return { columns: 12, rows: 8, min_columns: 6, min_rows: 5 }; }

  connectedCallback() {
    this._build();
    this._observer = new ResizeObserver(() => this._measure());
    this._observer.observe(this._stage);
    this._measure();
  }
  disconnectedCallback() {
    this._observer?.disconnect();
    cancelAnimationFrame(this._frame);
    this._frame = 0;
  }

  _build() {
    if (this._stage) return;
    const style = htmlEl("style", "", STYLE);
    const card = document.createElement("ha-card");
    this._head = htmlEl("div", "head");
    this._titleEl = htmlEl("div", "title");
    this._countEl = htmlEl("div", "count");
    this._head.append(this._titleEl, this._countEl);
    this._stage = htmlEl("div", "stage");
    this._svg = svgEl("svg", { class: "lines", "aria-hidden": "true" });
    this._back = svgEl("g", {});
    this._links = svgEl("g", {});
    this._svg.append(this._back, this._links);
    this._marks = htmlEl("div");
    this._hub = htmlEl("div", "hub");
    const icon = document.createElement("ha-icon");
    icon.setAttribute("icon", "mdi:home-assistant");
    this._hub.append(icon);
    this._hub.title = "Home Assistant";
    this._nodeBox = htmlEl("div");
    this._emptyEl = htmlEl("div", "empty");
    this._stage.append(this._svg, this._marks, this._hub, this._nodeBox, this._emptyEl);
    this._legend = htmlEl("div", "legend");
    card.append(this._head, this._stage, this._legend);
    this.shadowRoot.append(style, card);
  }

  /** In „Abschnitte“ mit fester Zeilenzahl füllt die Karte ihr Feld, sonst folgt die Höhe der Breite. */
  _applyHeight() {
    if (!this._stage) return;
    const rows = this._config?.grid_options?.rows;
    const fills = this._viewLayout === "grid" && rows !== "auto";
    const w = this._stage.clientWidth;
    const h = fills || !w ? "" : `${Math.round(w < 500 ? Math.min(w * 1.1, 480) : Math.min(w * 0.76, 720))}px`;
    if (this._stage.style.height !== h) this._stage.style.height = h;
  }

  _measure() {
    this._applyHeight();
    const w = this._stage.clientWidth, h = this._stage.clientHeight;
    if (!w || !h || (w === this._size.w && h === this._size.h)) return;
    this._size = { w, h };
    this._update();
  }

  _devices() {
    const hass = this._hass, c = this._config;
    const list = this._items.map((e) => {
      const state = hass.states[e.entity];
      const ms = responseMs(state);
      return {
        id: e.entity, ms, missing: !state,
        name: e.name || defaultName(hass, e.entity),
        icon: e.icon, stateIcon: state?.attributes?.icon,
        area: areaName(hass, e.entity),
        level: ms == null ? "off" : ms < c.warning_ms ? "ok" : ms < c.critical_ms ? "warn" : "bad",
        fixedName: !!e.name,
      };
    });
    // Mehrere Sensoren am selben Gerät: dann ist der Entitätsname eindeutiger.
    const seen = {};
    list.forEach((d) => (seen[d.name] = (seen[d.name] || 0) + 1));
    list.forEach((d) => {
      if (seen[d.name] > 1 && !d.fixedName) d.name = hass.states[d.id]?.attributes?.friendly_name || d.id;
      if (!d.icon) d.icon = d.stateIcon || guessIcon(`${d.name} ${d.id.split(".")[1].replace(/_/g, " ")}`);
    });
    return list;
  }

  _format(ms) {
    const digits = ms < 10 ? 1 : 0;
    return `${new Intl.NumberFormat(langOf(this._hass), { maximumFractionDigits: digits }).format(ms)} ms`;
  }

  _textWidth(text, font) {
    this._ctx ??= document.createElement("canvas").getContext("2d");
    this._ctx.font = font;
    return this._ctx.measureText(text).width;
  }

  _update() {
    if (!this._stage || !this._config || !this._hass) return;
    const hass = this._hass, c = this._config, t = (k, v) => tr(hass, k, v);
    const all = this._devices();
    const devices = c.show_offline ? all : all.filter((d) => d.ms != null);

    // Kopf und Legende
    const title = c.title ?? "";
    this._titleEl.textContent = title;
    this._titleEl.hidden = !c.show_title || !title;
    this._countEl.textContent = t("reachable", { n: all.filter((d) => d.ms != null).length, m: all.length });
    this._countEl.hidden = !c.show_count || !all.length;
    this._head.hidden = this._titleEl.hidden && this._countEl.hidden;
    this._legend.hidden = !c.show_legend || !all.length;
    const nf = (v) => new Intl.NumberFormat(langOf(hass)).format(v);
    const a = nf(c.warning_ms), b = nf(c.critical_ms);
    const entries = [["ok", t("below", { a })], ["warn", t("between", { a, b })], ["bad", t("above", { b })]];
    if (c.show_offline) entries.push(["off", t("no_answer")]);
    this._legend.replaceChildren(...entries.map(([cls, text]) => {
      const s = htmlEl("span");
      s.append(htmlEl("i", cls), document.createTextNode(text));
      return s;
    }));
    this._emptyEl.textContent = t("empty");
    this._emptyEl.hidden = all.length > 0;
    this._hub.hidden = !all.length;

    // Ein-/Ausblenden kann die Bühne vergrößern: aktuelle Maße nehmen.
    this._applyHeight();
    const W = this._stage.clientWidth, H = this._stage.clientHeight;
    if (!W || !H) return;
    this._size = { w: W, h: H };
    this._svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    this._stage.className = `stage ${c.view}`;

    // Geometrie
    const areas = c.view === "areas";
    const cx = W / 2, cy = H / 2;
    const half = Math.min(W / 2, H / 2);
    const small = half < 190;
    const nr = small ? 13 : 17, fs = small ? 12 : 14;
    const lh = Math.round(fs * 2.35);
    const outer = Math.max(60, half - nr - 5 - (areas && !small ? 14 : 0));
    const r1 = c.show_offline ? outer - (small ? 16 : 26) : outer;
    // Durchmesser des Symbols in der Mitte; Geräte behalten mindestens 50 px Platz bis zum äußersten Ring
    const wanted = parseFloat(c.hub_size) > 0 ? Math.max(16, parseFloat(c.hub_size)) : small ? 34 : 46;
    const cr = Math.max(8, Math.min(wanted / 2, r1 - nr - 57));
    const r0 = Math.min(Math.max(cr + nr + 7, small ? 40 : 52), r1 - 10);
    const top = Math.max(0, ...devices.map((d) => d.ms ?? 0));
    const maxMs = Number(c.max_ms) > 0 ? Number(c.max_ms) : NICE.find((v) => v >= Math.max(200, top)) ?? top;
    const radius = makeScale(c.scale, maxMs, r0, r1);
    const font = getComputedStyle(this._stage).fontFamily || "sans-serif";
    const geo = { cx, cy, W, H, nr, lh };

    // Ringe und Bereiche
    this._back.replaceChildren();
    this._marks.replaceChildren();
    const fixed = [[cx - cr - 3, cy - cr - 3, cx + cr + 3, cy + cr + 3]];
    if (c.view !== "network" && all.length) {
      for (const v of pickRings(c.scale, maxMs, radius, r0)) {
        const r = radius(v);
        this._back.append(svgEl("circle", { class: "ring", cx, cy, r }));
        const tick = htmlEl("div", "tick", `${nf(v)} ms`);
        tick.style.left = `${cx}px`;
        tick.style.top = `${cy + r}px`;
        this._marks.append(tick);
        const w = this._textWidth(tick.textContent, `11px ${font}`) / 2 + 5;
        fixed.push([cx - w, cy + r - 8, cx + w, cy + r + 8]);
      }
      if (c.show_offline) this._back.append(svgEl("circle", { class: "ring off", cx, cy, r: outer }));
    }
    const sectors = new Map();
    if (areas && devices.length) {
      const groups = new Map();
      for (const d of devices) {
        const key = d.area ?? "";
        groups.set(key, (groups.get(key) || 0) + 1);
      }
      const keys = [...groups.keys()].sort((x, y) => (x === "") - (y === "") || x.localeCompare(y));
      const pad = 0.9;
      const sum = devices.length + pad * keys.length;
      let start = -Math.PI * 0.95;
      for (const key of keys) {
        const width = (TAU * (groups.get(key) + pad)) / sum;
        const inset = Math.min(0.14, width / 5);
        sectors.set(key, [start + inset, start + width - inset]);
        if (keys.length > 1) {
          this._back.append(svgEl("line", { class: "sector", x1: cx, y1: cy, x2: cx + (outer + 12) * Math.cos(start), y2: cy + (outer + 12) * Math.sin(start) }));
        }
        const mid = start + width / 2, afs = small ? 13 : 15;
        const label = htmlEl("div", "area", key || t("no_area"));
        const lw = Math.min(W * 0.4, this._textWidth(label.textContent, `500 ${afs}px ${font}`) + 4);
        // In die Ecke neben dem Kreis schieben, wo am meisten Platz ist.
        const dirX = Math.cos(mid), dirY = Math.sin(mid);
        const x = Math.min(W - lw / 2 - 6, Math.max(lw / 2 + 6, cx + dirX * (outer + 22) + (Math.sign(dirX) * lw) / 2));
        const y = Math.min(H - 12, Math.max(12, cy + dirY * (outer + 18)));
        label.style.cssText = `left:${x}px;top:${y}px;font-size:${afs}px;max-width:${Math.ceil(lw)}px`;
        this._marks.append(label);
        fixed.push([x - lw / 2 - 3, y - 11, x + lw / 2 + 3, y + 11]);
        start += width;
      }
    }

    // Beschriftungen messen, lange Namen kürzen
    const maxLabel = Math.max(70, Math.min(170, W * 0.3));
    for (const d of devices) {
      d.value = d.missing ? t("missing") : d.ms == null ? t("no_answer") : this._format(d.ms);
      d.short = d.name;
      while (d.short.length > 4 && this._textWidth(d.short, `${fs}px ${font}`) > maxLabel) d.short = d.short.replace(/…$/, "").slice(0, -1).trimEnd() + "…";
      d.lw = Math.ceil(Math.max(this._textWidth(d.short, `${fs}px ${font}`), this._textWidth(d.value, `${fs * 0.92}px ${font}`))) + 3;
      d.r = d.ms == null ? outer : radius(d.ms);
    }

    // Anordnung: nur bei geänderter Auswahl/Größe neu, bei neuen Messwerten möglichst ruhig halten
    const key = JSON.stringify([W, H, cr, c.view, c.scale, c.show_offline, devices.map((d) => [d.id, d.name, areas ? d.area : 0])]);
    const warm = key === this._layoutKey;
    const values = JSON.stringify(devices.map((d) => [Math.round(d.r), d.lw]));
    if (devices.length && (!warm || values !== this._layoutValues)) {
      const count = {};
      const items = devices.map((d, i) => {
        const prev = warm && this._layout.get(d.id);
        const sector = sectors.get(d.area ?? "");
        let ang = prev?.a;
        if (ang == null) {
          if (areas) {
            const k = (count[d.area ?? ""] = (count[d.area ?? ""] || 0) + 1);
            const m = devices.filter((x) => x.area === d.area).length;
            ang = sector[0] + ((sector[1] - sector[0]) * (k - 0.5)) / m;
          } else ang = (i * 2.39996) % TAU;
        }
        return { a: ang, side: prev?.side ?? (Math.cos(ang) < 0 ? 1 : 0), r: d.r, lw: d.lw, sector: areas ? sector : null };
      });
      const result = arrange(items, geo, fixed, { iterations: warm ? 2500 : 14000, warm });
      this._layout = new Map(devices.map((d, i) => [d.id, result.placed[i]]));
      this._hiddenLabels = result.hidden;
    }
    this._layoutKey = key;
    this._layoutValues = values;

    this._hub.style.cssText = `width:${cr * 2}px;height:${cr * 2}px;transform:translate(${cx - cr}px,${cy - cr}px);--mdc-icon-size:${Math.round(cr * 1.25)}px`;
    this._draw(devices, { cx, cy, nr, cr, fs, resized: !warm });
  }

  _draw(devices, g) {
    const ids = new Set(devices.map((d) => d.id));
    for (const [id, n] of this._nodes) {
      if (!ids.has(id)) { n.el.remove(); n.line.remove(); this._nodes.delete(id); }
    }
    for (const d of devices) {
      let n = this._nodes.get(d.id);
      if (!n) {
        n = { el: htmlEl("button"), icon: document.createElement("ha-icon"), label: htmlEl("span", "label"), line: svgEl("line", {}) };
        n.el.type = "button";
        n.nameEl = htmlEl("span");
        n.valueEl = htmlEl("small");
        n.label.append(n.nameEl, n.valueEl);
        n.el.append(n.icon, n.label);
        n.el.addEventListener("click", () => this._moreInfo(d.id));
        this._links.append(n.line);
        this._nodes.set(d.id, n);
      }
      this._nodeBox.append(...(n.el.parentNode ? [] : [n.el]));
      const pos = this._layout.get(d.id);
      n.el.className = `node ${d.level} s${pos.side}${pos.showLabel ? "" : " nolabel"}`;
      n.el.style.width = n.el.style.height = `${g.nr * 2}px`;
      n.el.style.setProperty("--mdc-icon-size", `${Math.round(g.nr * 1.12)}px`);
      n.label.style.fontSize = `${g.fs}px`;
      n.label.style.lineHeight = "1.2";
      n.nameEl.textContent = d.short;
      n.valueEl.textContent = d.value;
      n.el.title = `${d.name}: ${d.value}`;
      n.el.setAttribute("aria-label", `${d.name}: ${d.value}`);
      if (n.iconName !== d.icon) { n.icon.setAttribute("icon", d.icon); n.iconName = d.icon; }
      n.line.setAttribute("class", `link ${d.level}`);
      n.to = { a: pos.a, r: d.r };
      if (!n.now || g.resized) n.now = { ...n.to };
      n.from = { ...n.now };
      // kürzesten Drehweg nehmen
      const diff = ((((n.to.a - n.from.a) % TAU) + TAU + Math.PI) % TAU) - Math.PI;
      n.from.a = n.to.a - diff;
    }
    this._geo = g;
    cancelAnimationFrame(this._frame);
    this._frame = 0;
    const moving = [...this._nodes.values()].some((n) => Math.abs(n.from.r - n.to.r) > 0.5 || Math.abs(n.from.a - n.to.a) > 0.002);
    if (!moving || !this.isConnected || matchMedia("(prefers-reduced-motion: reduce)").matches) return this._place(1);
    const start = performance.now();
    const step = (now) => {
      const p = Math.min(1, Math.max(0, (now - start) / 600));
      this._place(1 - (1 - p) ** 3);
      this._frame = p < 1 ? requestAnimationFrame(step) : 0;
    };
    this._place(0);
    this._frame = requestAnimationFrame(step);
  }

  _place(p) {
    const { cx, cy, nr } = this._geo;
    for (const n of this._nodes.values()) {
      const a = n.from.a + (n.to.a - n.from.a) * p, r = n.from.r + (n.to.r - n.from.r) * p;
      n.now = { a, r };
      const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
      n.el.style.transform = `translate(${(x - nr).toFixed(1)}px,${(y - nr).toFixed(1)}px)`;
      n.line.setAttribute("x1", cx);
      n.line.setAttribute("y1", cy);
      n.line.setAttribute("x2", x.toFixed(1));
      n.line.setAttribute("y2", y.toFixed(1));
    }
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }
}

/* ----------------------------------------------------------------- Editor */

class HaPingRadarCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = config;
    this._render();
  }
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this._render();
    else for (const f of this._forms || []) f.hass = hass;
  }
  get hass() { return this._hass; }

  _build() {
    this.attachShadow({ mode: "open" });
    this.shadowRoot.append(htmlEl("style", "", `
      :host { display: flex; flex-direction: column; gap: 16px; }
      .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
      button { font: inherit; font-weight: 500; color: var(--primary-color); background: none; cursor: pointer; min-height: 36px;
        border: 1px solid var(--divider-color); border-radius: 18px; padding: 6px 16px; }
      button:hover { background: var(--secondary-background-color); }
      button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
      .msg { color: var(--secondary-text-color); font-size: 13px; }`));
    const form = () => {
      const f = document.createElement("ha-form");
      f.computeLabel = (s) => s.label ?? tr(this._hass, `ed_${s.name}`);
      f.computeHelper = (s) => (["max_ms", "hub_size"].includes(s.name) ? tr(this._hass, `ed_help_${s.name}`) : undefined);
      return f;
    };
    this._formTop = form();
    this._formRest = form();
    this._forms = [this._formTop, this._formRest];
    this._formTop.addEventListener("value-changed", (ev) => this._topChanged(ev));
    this._formRest.addEventListener("value-changed", (ev) => this._restChanged(ev));
    const row = htmlEl("div", "row");
    this._button = htmlEl("button");
    this._button.type = "button";
    this._button.addEventListener("click", () => this._addAll());
    this._msg = htmlEl("span", "msg");
    this._msg.setAttribute("role", "status");
    row.append(this._button, this._msg);
    this.shadowRoot.append(this._formTop, row, this._formRest);
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._formTop) this._build();
    const hass = this._hass, t = (k) => tr(hass, k), c = this._config;
    const list = entityList(c);
    this._button.textContent = t("ed_add_all");

    this._formTop.hass = hass;
    this._formTop.schema = [
      { name: "title", selector: { text: {} } },
      { name: "entities", selector: { entity: { multiple: true, reorder: true, filter: { domain: "sensor" } } } },
    ];
    this._formTop.data = { title: c.title ?? "", entities: list.map((e) => e.entity) };

    const options = (prefix, values) => ({ select: { mode: "dropdown", options: values.map((value) => ({ value, label: t(`${prefix}_${value}`) })) } });
    const number = { number: { min: 1, max: 60000, step: "any", mode: "box", unit_of_measurement: "ms" } };
    const flags = ["show_title", "show_count", "show_legend", "show_offline"];
    const schema = [
      {
        name: "look", type: "expandable", flatten: true, expanded: true, title: t("ed_look"),
        schema: [
          { name: "", type: "grid", schema: [{ name: "view", required: true, selector: options("view", VIEWS) }, { name: "scale", required: true, selector: options("scale", SCALES) }] },
          { name: "", type: "grid", schema: [{ name: "warning_ms", selector: number }, { name: "critical_ms", selector: number }] },
          { name: "max_ms", selector: number },
          { name: "hub_size", selector: { number: { min: 16, max: 200, step: 1, mode: "box", unit_of_measurement: "px" } } },
        ],
      },
      {
        name: "visible", type: "expandable", flatten: true, expanded: true, title: t("ed_visible"),
        schema: flags.map((name) => ({ name, selector: { boolean: {} } })),
      },
    ];
    const data = { ...DEFAULTS, ...c };
    if (list.length) {
      schema.push({
        name: "names", type: "expandable", flatten: true, title: t("ed_names"),
        schema: list.map((e, i) => ({
          name: "", type: "grid",
          schema: [
            { name: `name_${i}`, label: defaultName(hass, e.entity), selector: { text: {} } },
            { name: `icon_${i}`, label: t("ed_icon"), selector: { icon: {} } },
          ],
        })),
      });
      list.forEach((e, i) => { data[`name_${i}`] = e.name ?? ""; data[`icon_${i}`] = e.icon ?? ""; });
    }
    this._formRest.hass = hass;
    this._formRest.schema = schema;
    this._formRest.data = data;
  }

  _emit(config) {
    this._config = config;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
    this._render();
  }

  _topChanged(ev) {
    ev.stopPropagation();
    const { title, entities } = ev.detail.value;
    const old = new Map(entityList(this._config).map((e) => [e.entity, e]));
    const config = { ...this._config, entities: (entities || []).filter(Boolean).map((id) => old.get(id) || { entity: id }) };
    if (title) config.title = title; else delete config.title;
    this._msg.textContent = "";
    this._emit(config);
  }

  _restChanged(ev) {
    ev.stopPropagation();
    const v = ev.detail.value;
    const config = { ...this._config };
    for (const key of [...Object.keys(DEFAULTS), "max_ms", "hub_size"]) {
      const value = v[key];
      // Standardwerte nicht ins YAML schreiben, außer sie standen schon dort
      if (value === undefined || value === null || value === "") delete config[key];
      else if (value !== DEFAULTS[key] || key in this._config) config[key] = value;
    }
    config.entities = entityList(this._config).map((e, i) => {
      const next = { ...e };
      for (const k of ["name", "icon"]) {
        if (v[`${k}_${i}`]) next[k] = v[`${k}_${i}`]; else delete next[k];
      }
      return next;
    });
    this._emit(config);
  }

  _addAll() {
    const list = entityList(this._config);
    const known = new Set(list.map((e) => e.entity));
    const found = findPingSensors(this._hass).filter((id) => !known.has(id));
    this._msg.textContent = found.length ? "" : tr(this._hass, "ed_none_found");
    if (found.length) this._emit({ ...this._config, entities: [...list, ...found.map((entity) => ({ entity }))] });
  }
}

if (!customElements.get(CARD)) customElements.define(CARD, HaPingRadarCard);
if (!customElements.get(EDITOR)) customElements.define(EDITOR, HaPingRadarCardEditor);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD)) {
  window.customCards.push({
    type: CARD,
    name: "Ping Radar Card",
    description: tr(null, "card_desc"),
    preview: true,
    documentationURL: "https://github.com/BreitiDE/ha-ping-radar-card",
  });
}
console.info(`%c PING-RADAR-CARD %c ${VERSION} `, "background:#ce6c00;color:#0b0b0b;font-weight:600", "background:#333;color:#fff");
