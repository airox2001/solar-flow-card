/* Total Solar Card (total-solar-card) — scheda flusso energia (Sole / Rete / Batteria / Casa).
 * Fino alla 1.2.0 si chiamava casa-energia-card: quel nome resta registrato come alias,
 * così le plance con `type: custom:casa-energia-card` continuano a funzionare. */
const CE_VERSION = "2.0.0";

const CE_METEO = {
  "clear-night": "sereno", cloudy: "nuvoloso", exceptional: "eccezionale", fog: "nebbia",
  hail: "grandine", lightning: "temporale", "lightning-rainy": "temporale", partlycloudy: "poco nuvoloso",
  pouring: "pioggia forte", rainy: "pioggia", snowy: "neve", "snowy-rainy": "nevischio",
  sunny: "soleggiato", windy: "ventoso", "windy-variant": "ventoso",
};
const CE_GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
const CE_MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

class TotalSolarCard extends HTMLElement {
  static getStubConfig() {
    return {
      pv: "sensor.deye_pv_power", grid: "sensor.enel_potenza", load: "sensor.deye_load_power",
      battery_soc: "sensor.deye_battery", battery_charge: "sensor.batteria_deye_potenza_carica",
      battery_discharge: "sensor.batteria_deye_potenza_scarica", weather: "weather.casa",
    };
  }

  setConfig(config) {
    if (!config.pv || !config.load) throw new Error("Servono almeno 'pv' e 'load'");
    this._config = { appliance_min_w: 5, appliances: [], grid_name: "Enel", ...config };
    this._config.row_size = this._config.row_size || 7;
    this._config.max_appliances = Math.max(this._config.max_appliances || 0, this._config.row_size * 2);
    this._built = false;
    // svuota la scheda ma tiene l'elemento <card-mod>, se c'è
    if (this.shadowRoot) [...this.shadowRoot.childNodes].forEach((n) => { if (n.localName !== "card-mod") n.remove(); });
  }

  getCardSize() { return 8; }
  getGridOptions() { return { columns: "full", rows: "auto", min_rows: 6 }; }

  connectedCallback() {
    this._tick();
    this._timer = setInterval(() => this._tick(), 20000);
  }
  disconnectedCallback() { clearInterval(this._timer); }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) this._build();
    this._update();
  }

  _num(id) {
    if (!id || !this._hass) return null;
    const s = this._hass.states[id];
    if (!s) return null;
    const v = parseFloat(s.state);
    return isNaN(v) ? null : v;
  }

  _fmt(w) {
    if (w === null) return "—";
    const a = Math.abs(w);
    if (a < 1000) return `${Math.round(a)} W`;
    return `${(a / 1000).toFixed(1).replace(".", ",")} kW`;
  }
  _fmtBig(w) {
    if (w === null) return ["—", ""];
    const a = Math.abs(w);
    if (a < 1000) return [`${Math.round(a)}`, "W"];
    return [(a / 1000).toFixed(1).replace(".", ","), "kW"];
  }
  _dur(w) {
    const kw = Math.abs(w || 0) / 1000;
    return Math.max(0.9, 5 - kw * 1.1).toFixed(1) + "s";
  }

  _tick() {
    if (!this.shadowRoot || !this._built) return;
    const n = new Date();
    const $ = (i) => this.shadowRoot.getElementById(i);
    $("ora").textContent = `${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`;
    $("data").textContent = `${CE_GIORNI[n.getDay()]} ${n.getDate()} ${CE_MESI[n.getMonth()]}`;
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const _cm = [...this.shadowRoot.children].filter((n) => n.localName === "card-mod");
    this.shadowRoot.innerHTML = `
<style>
  :host { display:block; }
  ha-card { background: transparent !important; border: none !important; box-shadow: none !important; overflow: hidden; border-radius: 28px; }
  .wrap { position: relative; container-type: inline-size; aspect-ratio: 5 / 3; border-radius: 28px; overflow: hidden;
    background: radial-gradient(120% 90% at 50% 0%, #ffffff 0%, #eef0fb 45%, #e4e6f6 100%);
    color: #2a2a3a; font-family: var(--primary-font-family, -apple-system, "Segoe UI", Roboto, sans-serif); }
  svg { position:absolute; inset:0; width:100%; height:100%; }
  .lbl { position:absolute; transform: translate(-50%, -50%); text-align:center; line-height:1.15; white-space:nowrap; }
  .cap { font-size: 1.15cqw; letter-spacing: .18em; text-transform: uppercase; font-weight: 600; opacity: .7; }
  .val { font-size: 2.6cqw; font-weight: 400; }
  .sub { font-size: 1.1cqw; opacity: .55; }
  #ora { position:absolute; left:4%; top:5%; font-size: 6.2cqw; font-weight: 300; letter-spacing: .02em; }
  #data { position:absolute; left:4.3%; top:17.5%; font-size: 1.6cqw; opacity: .75; }
  #meteo { position:absolute; right:4%; top:5%; text-align:right; }
  #temp { font-size: 4.4cqw; font-weight: 300; }
  #cond { font-size: 1.5cqw; opacity: .7; margin-top: -.3cqw; }
  .trow, .wrow { display:flex; align-items:center; justify-content:flex-end; gap:.6cqw; }
  .therm, .turb, .warr { position: static !important; inset: auto !important; flex: none; }
  .therm { width:2.8cqw; height:5.6cqw; overflow:visible; }
  #th-ice { display:none; }
  .therm.ice #th-ice { display:inline; }
  #th-ice .sp { animation: tw 2.4s ease-in-out infinite; }
  #th-ice .frost { animation: glow 4s ease-in-out infinite; }
  .warr { width:1.7cqw; height:1.7cqw; }
  .turb { width:3.4cqw; height:4.3cqw; }
  .wrow { margin-top:.8cqw; }
  #wind-v { font-size:1.6cqw; font-weight:600; line-height:1.1; }
  #wind-d { font-size:1.05cqw; opacity:.6; }
  #rotor { transform-origin:20px 15px; transform-box: view-box; animation: spin linear infinite; animation-duration: 3s; }
  @keyframes spin { to { transform: rotate(360deg); } }
  #sole-v { font-size: 2.5cqw; font-weight: 600; color:#5a2a00; }
  #sole-v small { font-size: 1.2cqw; font-weight: 500; }
  #sole-c { font-size: 1cqw; letter-spacing:.2em; font-weight:700; color:#6a3a10; opacity:.75; }
  #casa-v { font-size: 7.2cqw; font-weight: 300; }
  #casa-v small { font-size: 2.2cqw; margin-left:.4cqw; }
  .split .cap { font-size: 1cqw; }
  .split .val { font-size: 1.9cqw; }
  .fv .cap { color:#d9480f; opacity: 1; }
  .en .cap { color:#1c7ed6; opacity: 1; }
  .el { position:absolute; transform: translate(-50%, 0); text-align:center; font-size: 1.05cqw; line-height:1.2; }
  .el .ic { width: 3.6cqw; height: 3.6cqw; margin: 0 auto .5cqw; border-radius: 50%; border: .18cqw solid #6c6f86;
    display:flex; align-items:center; justify-content:center; background: rgba(255,255,255,.7); }
  .el ha-icon { --mdc-icon-size: 2cqw; color:#4a4d63; }
  .el b { display:block; font-size: 1.15cqw; }
  .bat-st { font-weight:600; }
  #apps2 { display:none; container-type:inline-size; grid-template-columns:repeat(7,1fr); row-gap:1cqw; padding:1.2cqw 2cqw 2cqw; background:#e4e6f6; color:#2a2a3a; font-family: var(--primary-font-family, -apple-system, "Segoe UI", Roboto, sans-serif); border-top:.12cqw dashed rgba(59,130,246,.35); }
  #apps2.on { display:grid; }
  #apps2 .el { position:static; transform:none; }
  #apps2 .el .ic { border-color:#3b82f6; }
  .wrap.two { border-radius:28px 28px 0 0; }
  path.base { fill:none; stroke-linecap: round; stroke-width: 9; opacity: .13; }
  path.glow { fill:none; stroke-linecap: round; stroke-width: 7; opacity: 0; filter: url(#bl); transition: opacity .6s; }
  path.dots { fill:none; stroke-linecap: round; stroke-width: 6; stroke-dasharray: 0.1 16; opacity: 0; transition: opacity .6s;
    animation: flow linear infinite; animation-duration: 3s; }
  .on path.glow { opacity: .55; }
  .on path.dots { opacity: 1; }
  @keyframes flow { to { stroke-dashoffset: -33; } }
  #sky { position:absolute; left:0; top:0; width:100%; height:46%; overflow:hidden; pointer-events:none; }
  .drop { position:absolute; top:-12%; width:.15cqw; height:2.2cqw; border-radius:2px; background:linear-gradient(transparent,#4c6ef5); opacity:.55; animation:rain linear infinite; }
  @keyframes rain { to { transform: translate(-2cqw, 32cqw); } }
  .flake { position:absolute; top:-6%; width:.7cqw; height:.7cqw; border-radius:50%; background:#fff; box-shadow:0 0 .5cqw #91a7ff; opacity:.95; animation:snow linear infinite; }
  @keyframes snow { 0% { transform:translate(0,0); } 50% { transform:translate(1.5cqw,15cqw); } 100% { transform:translate(-1cqw,31cqw); } }
  .cloud { position:absolute; left:0; animation:drift linear infinite; filter: drop-shadow(0 .5cqw .7cqw rgba(40,40,80,.12)); }
  .cloud i { position:absolute; border-radius:50%; }
  #veil { position:absolute; left:0; top:0; width:100%; height:48%; overflow:hidden; pointer-events:none; }
  .band { position:absolute; left:-30%; width:160%; height:7cqw; background:linear-gradient(90deg,transparent,rgba(232,234,242,.82) 30%,rgba(232,234,242,.82) 70%,transparent); filter:blur(1.2cqw); animation:band ease-in-out infinite alternate; }
  @keyframes band { from { transform:translateX(-8%); } to { transform:translateX(8%); } }
  .wrap.fog #sun-orb { filter: blur(3px); opacity:.6; }
  .wrap.fog #sun-halo { filter: blur(6px); }
  @keyframes drift { from { transform:translateX(-25cqw); } to { transform:translateX(110cqw); } }
  .sunglow { position:absolute; left:50%; top:47%; width:34cqw; height:34cqw; transform:translate(-50%,-50%); background:radial-gradient(rgba(255,196,70,.4),transparent 62%); animation:glow 5s ease-in-out infinite; }
  @keyframes glow { 50% { opacity:.45; } }
  .star { position:absolute; width:.32cqw; height:.32cqw; border-radius:50%; background:#7c83b0; animation:tw 3s ease-in-out infinite; }
  @keyframes tw { 50% { opacity:.15; } }
  .flash { position:absolute; inset:0; background:#fff; opacity:0; animation:flash 7s infinite; }
  @keyframes flash { 0%,90%,100% { opacity:0; } 91% { opacity:.75; } 92% { opacity:0; } 94% { opacity:.55; } 95% { opacity:0; } }
  @keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.06); } }
  .money { position:absolute; transform:translate(-50%,-50%); padding:.45cqw .9cqw; border-radius:1.2cqw; font-size:1.25cqw; font-weight:700; line-height:1.2; text-align:center; white-space:nowrap; display:none; backdrop-filter:blur(4px); }
  .money small { display:block; font-size:.85cqw; font-weight:600; opacity:.75; letter-spacing:.08em; text-transform:uppercase; }
  .money.on { display:block; }
  #m-grid { left:17%; top:66%; background:rgba(255,59,92,.12); border:.15cqw solid #ff3b5c; color:#c9184a; box-shadow:0 0 1.2cqw rgba(255,59,92,.35); }
  #m-sun { left:72.5%; top:38%; background:rgba(46,232,108,.13); border:.15cqw solid #2EE86C; color:#2b8a3e; box-shadow:0 0 1.2cqw rgba(46,232,108,.35); }
  #sun-orb.on { animation: pulse 4s ease-in-out infinite; transform-origin: 500px 130px; transform-box: view-box; }
</style>
<ha-card><div class="wrap">
<div id="sky"></div>
<svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet">
  <defs>
    <filter id="bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
    <radialGradient id="sunG" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ffd25e"/><stop offset=".7" stop-color="#ff9f1c"/><stop offset="1" stop-color="#f77f00"/></radialGradient>
    <radialGradient id="moonG" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#f4f5fb"/><stop offset="1" stop-color="#b9bdd3"/></radialGradient>
    <radialGradient id="halo"><stop offset="0" stop-color="#ffb347" stop-opacity=".55"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
    <linearGradient id="batG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ce99a"/><stop offset="1" stop-color="#2f9e44"/></linearGradient>
    <linearGradient id="batR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffa8a8"/><stop offset="1" stop-color="#e03131"/></linearGradient>
    <clipPath id="batClip"><rect x="806" y="336" width="48" height="108" rx="12"/></clipPath>
  </defs>

  <!-- Enel → casa -->
  <g id="f-grid" stroke="#3b82f6">
    <path class="base" d="M208,236 C310,236 285,402 380,402"/>
    <path class="glow" d="M208,236 C310,236 285,402 380,402"/>
    <path class="dots" d="M208,236 C310,236 285,402 380,402"/>
  </g>
  <!-- Sole → casa (3 raggi) -->
  <g id="f-sun" stroke="#ff922b">
    <path class="base" d="M528,170 L550,214"/><path class="glow" d="M528,170 L550,214"/><path class="dots" d="M528,170 L550,214"/>
    <path class="base" d="M472,170 L450,214"/><path class="glow" d="M472,170 L450,214"/><path class="dots" d="M472,170 L450,214"/>
    <path class="base" d="M612,268 C680,262 710,300 710,352"/><path class="glow" d="M612,268 C680,262 710,300 710,352"/><path class="dots" d="M612,268 C680,262 710,300 710,352"/>
  </g>
  <!-- Sole → batteria -->
  <g id="f-charge" stroke="#40c057">
    <path class="base" d="M750,380 L798,380"/>
    <path class="glow" d="M750,380 L798,380"/>
    <path class="dots" d="M750,380 L798,380"/>
  </g>
  <!-- Batteria → casa -->
  <g id="f-dis" stroke="#40c057">
    <path class="base" d="M798,404 L750,404"/>
    <path class="glow" d="M798,404 L750,404"/>
    <path class="dots" d="M798,404 L750,404"/>
  </g>
  <g id="f-inv" stroke="#ff922b"><path class="base" d="M670,392 L622,392"/><path class="glow" d="M670,392 L622,392"/><path class="dots" d="M670,392 L622,392"/></g>
  <g id="f-app"></g>

  <!-- Sole / luna -->
  <circle cx="500" cy="130" r="78" fill="url(#halo)" id="sun-halo"/>
  <circle id="sun-orb" cx="500" cy="130" r="48" fill="url(#sunG)"/>

  <!-- Casa -->
  <path d="M380,290 L500,205 L620,290 L620,470 L380,470 Z" fill="rgba(255,255,255,.88)" stroke="#2a2a3a" stroke-width="2.2" stroke-linejoin="round"/>
  <polygon points="524,222 602,277 611,264 533,209" fill="#1e3a8a" stroke="#2a2a3a" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M550,240 L559,227 M576,259 L585,246" stroke="#ffffff" stroke-opacity=".7" stroke-width="1.4"/>
  <polygon points="476,222 398,277 389,264 467,209" fill="#1e3a8a" stroke="#2a2a3a" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M450,240 L441,227 M424,259 L415,246" stroke="#ffffff" stroke-opacity=".7" stroke-width="1.4"/>
  <line x1="398" y1="425" x2="602" y2="425" stroke="#2a2a3a" stroke-opacity=".15" stroke-width="1.5"/>

  <!-- Traliccio Enel -->
  <g stroke="#3b5bdb" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(170,222)">
    <path d="M0,-34 L-14,30 M0,-34 L14,30 M-20,-18 L20,-18 M-14,-4 L14,-4 M-9,-18 L9,-4 M9,-18 L-9,-4 M-10,12 L10,12 M-12,30 L12,30"/>
  </g>

  <!-- Inverter -->
  <rect x="670" y="354" width="80" height="72" rx="14" fill="rgba(255,255,255,.92)" stroke="#2a2a3a" stroke-width="2.2"/>
  <!-- Batteria -->
  <rect x="818" y="320" width="24" height="10" rx="3" fill="#2a2a3a" opacity=".75"/>
  <rect x="800" y="330" width="60" height="120" rx="16" fill="rgba(255,255,255,.85)" stroke="#2a2a3a" stroke-width="2.2"/>
  <g clip-path="url(#batClip)"><rect id="bat-fill" x="806" y="444" width="48" height="0" fill="url(#batG)"/></g>
</svg>
<div id="veil"></div>

<div id="ora">--:--</div><div id="data"></div>
<div id="meteo">
  <div class="trow"><svg class="therm" viewBox="-10 -6 40 64"><g id="th-ice"><ellipse class="frost" cx="10" cy="28" rx="19" ry="30" fill="#d0ebff" opacity=".55"/><polygon points="-8,40 -1,34 4,38 3,50 -6,51" fill="#a5d8ff" fill-opacity=".75" stroke="#4dabf7" stroke-width=".9"/><polygon points="17,36 25,33 29,42 24,51 16,49" fill="#a5d8ff" fill-opacity=".75" stroke="#4dabf7" stroke-width=".9"/><polygon points="-6,10 0,6 4,14 -2,20" fill="#d0ebff" fill-opacity=".8" stroke="#74c0fc" stroke-width=".8"/><polygon points="18,4 26,8 23,17 16,14" fill="#d0ebff" fill-opacity=".8" stroke="#74c0fc" stroke-width=".8"/><polygon points="2,51 18,51 15,56 5,56" fill="#e7f5ff" stroke="#74c0fc" stroke-width=".8"/></g><rect x="6" y="3" width="8" height="35" rx="4" fill="#fff" stroke="#2a2a3a" stroke-width="1.5"/><rect id="th-fill" x="8" y="20" width="4" height="18" fill="#ffa94d"/><circle id="th-bulb" cx="10" cy="43" r="7" fill="#ffa94d" stroke="#2a2a3a" stroke-width="1.5"/><g id="th-ice2" class="sp-g"></g><g id="th-ice-top" style="display:none"><path d="M6,3 L7,9 L8,4 L9,10 L11,4 L12,9 L14,3" fill="#e7f5ff" stroke="#4dabf7" stroke-width=".7"/><g class="sp" stroke="#fff" stroke-width="1"><path d="M-4,26 l0,6 M-7,29 l6,0"/></g><g class="sp" stroke="#fff" stroke-width="1" style="animation-delay:-1.2s"><path d="M24,24 l0,6 M21,27 l6,0"/></g><g class="sp" stroke="#e7f5ff" stroke-width=".9" style="animation-delay:-.6s"><path d="M22,-2 l0,5 M19.5,.5 l5,0"/></g></g></svg><div id="temp">—</div></div>
  <div id="cond"></div>
  <div class="wrow"><svg class="warr" viewBox="0 0 20 20"><path id="w-arrow" d="M10,2 L15,17 L10,13 L5,17 Z" fill="#4c6ef5"/></svg><svg class="turb" viewBox="0 0 40 50"><path d="M19,16 L18,49 L22,49 L21,16 Z" fill="#9aa0b8"/><g id="rotor"><g><line x1="20" y1="15" x2="20" y2="4" stroke="#6c6f86" stroke-width="1.6"/><path d="M16,4 A4,4 0 0 0 24,4 Z" fill="#4a4d63"/></g><g transform="rotate(120 20 15)"><line x1="20" y1="15" x2="20" y2="4" stroke="#6c6f86" stroke-width="1.6"/><path d="M16,4 A4,4 0 0 0 24,4 Z" fill="#4a4d63"/></g><g transform="rotate(240 20 15)"><line x1="20" y1="15" x2="20" y2="4" stroke="#6c6f86" stroke-width="1.6"/><path d="M16,4 A4,4 0 0 0 24,4 Z" fill="#4a4d63"/></g><circle cx="20" cy="15" r="2.6" fill="#2a2a3a"/></g></svg><div style="text-align:right"><div id="wind-v">—</div><div id="wind-d">vento</div></div></div>
</div>

<div class="lbl" style="left:50%;top:21.7%"><div id="sole-v">—</div><div id="sole-c">SOLE</div></div>
<div class="lbl" style="left:83%;top:81%"><div class="sub">Prodotto oggi</div><div style="font-size:1.5cqw;font-weight:600;color:#d9480f" id="prod-oggi">—</div></div>

<div class="lbl" style="left:17%;top:51%"><div class="cap" id="enel-c">Rete Enel</div><div class="val" id="enel-v">—</div><div class="sub" id="enel-s"></div></div>

<div class="lbl" style="left:83%;top:64%;transform:translate(-50%,-50%)"><div style="font-size:1.6cqw;font-weight:600" id="bat-soc"></div></div>
<div class="lbl" style="left:89.5%;top:62%;text-align:left;transform:translate(0,-50%)">
  <div class="cap">Batteria</div><div class="val" id="bat-v">—</div><div class="sub bat-st" id="bat-st"></div><div class="sub" id="bat-s"></div></div>
<div id="ch-box" style="position:absolute;left:89.5%;top:71%;padding:.5cqw .8cqw;border-radius:1cqw;background:rgba(255,255,255,.8);border:.12cqw solid #8ce99a;font-size:1cqw;line-height:1.25;display:none"><div style="opacity:.6">Carica al 100%</div><div style="font-size:1.3cqw;font-weight:600;color:#2f9e44" id="ch-time">—</div></div>

<div class="lbl" style="left:50%;top:57%"><div class="cap">Casa</div><div id="casa-v">—</div></div>
<div class="lbl split fv" style="left:44%;top:75.2%"><div class="cap">Fotovoltaico</div><div class="val" id="casa-fv">—</div></div>
<div class="lbl split en" style="left:56%;top:75.2%"><div class="cap" id="casa-en-c">Enel</div><div class="val" id="casa-en">—</div></div>

<div class="lbl" style="left:77.4%;top:60.3%;font-size:1.05cqw;font-weight:600;color:#2f9e44" id="bat-in"></div>
<div class="lbl" style="left:77.4%;top:70.3%;font-size:1.05cqw;font-weight:600;color:#2f9e44" id="bat-out"></div>
<div class="lbl" style="left:71%;top:74%"><div class="cap">Inverter</div></div>
<div class="lbl" style="left:71%;top:65%"><div style="font-size:1.6cqw;font-weight:600" id="inv-v">—</div></div>
<div class="money" id="m-grid"></div><div class="money" id="m-sun"></div>
<div id="apps"></div>
</div><div id="apps2"></div></ha-card>`;
    _cm.forEach((n) => this.shadowRoot.appendChild(n));
    this._built = true;
    this._appKey = null;
    this._tick();
  }

  _drawSky(m) {
    const r = (a, b) => a + Math.random() * (b - a);
    let h = "";
    let v = "";
    const clouds = (n, c, d = 70, hl = "rgba(240,241,248,.97)") => {
      for (let i = 0; i < n; i++) {
        const W = r(12, 22);
        const p = (x, b, s) => `<i style="left:${x * W}cqw;bottom:${b * W}cqw;width:${s * W}cqw;height:${s * W}cqw;background:radial-gradient(circle at 38% 30%, ${hl}, ${c} 72%)"></i>`;
        h += `<div class="cloud" style="top:${r(0, 26)}%;width:${W}cqw;height:${W * 0.55}cqw;animation-duration:${r(d * 0.7, d * 1.3)}s;animation-delay:-${r(0, d * 1.3)}s"><i style="left:0;bottom:0;width:${W}cqw;height:${W * 0.3}cqw;border-radius:${W}cqw;background:linear-gradient(${hl}, ${c})"></i>${p(0.08, 0.06, 0.38)}${p(0.3, 0.12, 0.5)}${p(0.62, 0.05, 0.32)}</div>`;
      }
    };
    const rain = (n) => { for (let i = 0; i < n; i++) h += `<div class="drop" style="left:${r(0, 104)}%;animation-duration:${r(0.55, 1.05)}s;animation-delay:-${r(0, 2)}s"></div>`; };
    const snow = (n) => { for (let i = 0; i < n; i++) h += `<div class="flake" style="left:${r(0, 100)}%;animation-duration:${r(5, 10)}s;animation-delay:-${r(0, 10)}s"></div>`; };
    const grey = "rgba(120,128,155,.5)";
    if (m === "sunny") h += '<div class="sunglow"></div>';
    else if (m === "partlycloudy") { h += '<div class="sunglow"></div>'; clouds(3, "rgba(255,255,255,.85)"); }
    else if (m === "cloudy") clouds(6, "rgba(150,156,180,.5)");
    else if (m === "fog") {
      h += '<div class="sunglow" style="opacity:.55"></div>';
      clouds(4, "rgba(215,218,230,.7)", 110);
      for (let i = 0; i < 6; i++) v += `<div class="band" style="top:${i * 17 + r(-4, 4)}%;animation-duration:${r(14, 24)}s;animation-delay:-${r(0, 20)}s"></div>`;
    }
    else if (m === "windy" || m === "windy-variant") clouds(5, "rgba(170,176,200,.5)", 25);
    else if (m === "rainy") { clouds(4, grey); rain(50); }
    else if (m === "pouring" || m === "hail") { clouds(6, "rgba(100,108,135,.6)"); rain(95); }
    else if (m === "lightning") { clouds(6, "rgba(90,96,125,.6)"); h += '<div class="flash"></div>'; }
    else if (m === "lightning-rainy") { clouds(6, "rgba(90,96,125,.6)"); rain(70); h += '<div class="flash"></div>'; }
    else if (m === "snowy") { clouds(3, grey); snow(45); }
    else if (m === "snowy-rainy") { clouds(4, grey); rain(25); snow(22); }
    else if (m === "clear-night") { for (let i = 0; i < 35; i++) h += `<div class="star" style="left:${r(0, 100)}%;top:${r(0, 80)}%;animation-delay:-${r(0, 3)}s"></div>`; }
    const sky = this.shadowRoot.getElementById("sky");
    if (sky) sky.innerHTML = h;
    const veil = this.shadowRoot.getElementById("veil");
    if (veil) veil.innerHTML = v;
    const wrap = this.shadowRoot.querySelector(".wrap");
    if (wrap) wrap.classList.toggle("fog", m === "fog");
  }

  _set(id, txt) { const e = this.shadowRoot.getElementById(id); if (e && e.textContent !== txt) e.textContent = txt; }
  _html(id, h) { const e = this.shadowRoot.getElementById(id); if (e && e.innerHTML !== h) e.innerHTML = h; }
  _flow(id, active, w) {
    const g = this.shadowRoot.getElementById(id);
    if (!g) return;
    g.classList.toggle("on", !!active);
    const d = this._dur(w);
    g.querySelectorAll("path.dots").forEach((p) => { if (p.style.animationDuration !== d) p.style.animationDuration = d; });
  }

  _update() {
    if (!this._hass || !this._built) return;
    const c = this._config, h = this._hass;
    const pv = this._num(c.pv);
    const grid = this._num(c.grid);
    const load = this._num(c.load);
    const soc = this._num(c.battery_soc);
    let chg = this._num(c.battery_charge), dis = this._num(c.battery_discharge);
    if (chg === null && dis === null && c.battery_power) {
      const bp = this._num(c.battery_power) || 0;
      chg = bp < 0 ? -bp : 0; dis = bp > 0 ? bp : 0;
    }
    chg = chg || 0; dis = dis || 0;
    const TH = 15;

    // Meteo
    const w = c.weather && h.states[c.weather];
    let t = this._num(c.temperature);
    if (t === null && w) t = parseFloat(w.attributes.temperature);
    this._set("temp", t === null || isNaN(t) ? "—" : `${t.toFixed(1).replace(".", ",")}°`);
    if (t !== null && !isNaN(t)) {
      const th = Math.max(2, Math.min(32, ((t + 5) / 40) * 32));
      const tf = this.shadowRoot.getElementById("th-fill");
      tf.setAttribute("y", String(38 - th)); tf.setAttribute("height", String(th));
      const tc = t < 10 ? "#4dabf7" : (t < 25 ? "#ffa94d" : "#ff6b6b");
      tf.setAttribute("fill", tc); this.shadowRoot.getElementById("th-bulb").setAttribute("fill", tc);
      const gelo = t < 5;
      this.shadowRoot.querySelector(".therm").classList.toggle("ice", gelo);
      this.shadowRoot.getElementById("th-ice-top").style.display = gelo ? "" : "none";
    }
    const ws = this._num(c.wind_speed);
    const wu = (c.wind_speed && h.states[c.wind_speed] && h.states[c.wind_speed].attributes.unit_of_measurement) || "km/h";
    this._set("wind-v", ws === null ? "—" : `${(Math.round(ws * 10) / 10).toString().replace(".", ",")} ${wu}`);
    let wdTxt = "vento";
    if (c.wind_direction && h.states[c.wind_direction]) {
      const ds = h.states[c.wind_direction].state, dn = parseFloat(ds);
      const card = isNaN(dn) ? ds : ["N", "NE", "E", "SE", "S", "SO", "O", "NO"][Math.round(dn / 45) % 8];
      if (card && !["unknown", "unavailable"].includes(card)) wdTxt = `vento da ${card}`;
      const wa = this.shadowRoot.getElementById("w-arrow");
      if (wa && !isNaN(dn)) wa.setAttribute("transform", `rotate(${dn + 180} 10 10)`);
    }
    this._set("wind-d", wdTxt);
    const rot = this.shadowRoot.getElementById("rotor");
    const kmh = ws === null ? 0 : (wu === "m/s" ? ws * 3.6 : ws);
    if (kmh < 1) { rot.style.animationPlayState = "paused"; }
    else { rot.style.animationPlayState = "running"; const dur = Math.max(0.3, 6 / (1 + kmh / 5)).toFixed(2) + "s"; if (rot.style.animationDuration !== dur) rot.style.animationDuration = dur; }
    this._set("cond", w ? (CE_METEO[w.state] || w.state) : "");
    const skyMode = w ? w.state : "";
    if (skyMode !== this._skyMode) { this._skyMode = skyMode; this._drawSky(skyMode); }

    // Sole
    const notte = h.states["sun.sun"] && h.states["sun.sun"].state === "below_horizon" && (pv || 0) < TH;
    const orb = this.shadowRoot.getElementById("sun-orb");
    orb.setAttribute("fill", notte ? "url(#moonG)" : "url(#sunG)");
    orb.classList.toggle("on", (pv || 0) >= TH);
    this.shadowRoot.getElementById("sun-halo").style.opacity = (pv || 0) >= TH ? 1 : 0.25;
    const [pvN, pvU] = this._fmtBig(pv);
    this._html("sole-v", `${pvN}<small>${pvU}</small>`);
    this._set("sole-c", notte ? "LUNA" : "SOLE");
    const oggi = this._num(c.daily_production);
    this._set("prod-oggi", oggi === null ? "—" : `${oggi.toFixed(1).replace(".", ",")} kWh`);

    // Enel
    const gn = String(c.grid_name);
    this._set("enel-c", `Rete ${gn}`);
    this._set("casa-en-c", gn);
    this._set("enel-v", this._fmt(grid));
    this._set("enel-s", (grid || 0) >= TH ? `casa su ${gn}` : "non in uso");

    // Euro: quanto costa la rete e quanto risparmia il fotovoltaico, adesso
    const price = c.price_entity ? this._num(c.price_entity) : (c.price !== undefined ? parseFloat(c.price) : null);
    const mg = this.shadowRoot.getElementById("m-grid"), ms = this.shadowRoot.getElementById("m-sun");
    if (price !== null && !isNaN(price)) {
      const cur = c.currency || "€", m = (v) => `${v.toFixed(2).replace(".", ",")} ${cur}`;
      const onGrid = (grid || 0) >= TH;
      const gTot = c.grid_cost_total ? this._num(c.grid_cost_total) : null;
      const sTot = c.savings_total ? this._num(c.savings_total) : null;
      mg.classList.toggle("on", onGrid || gTot !== null);
      this._html("m-grid", `spesa ${m((grid || 0) / 1000 * price)}/h${gTot !== null ? `<small>oggi ${m(gTot)}</small>` : ""}`);
      const sRate = onGrid ? 0 : Math.max(0, load || 0) / 1000 * price;
      ms.classList.toggle("on", sRate > 0 || sTot !== null);
      this._html("m-sun", `risparmio +${m(sRate)}/h${sTot !== null ? `<small>${m(sTot)}</small>` : ""}`);
    } else { mg.classList.remove("on"); ms.classList.remove("on"); }

    // Batteria
    this._set("bat-soc", soc === null ? "—" : `${Math.round(soc)}%`);
    const fill = this.shadowRoot.getElementById("bat-fill");
    const hgt = Math.max(0, Math.min(100, soc || 0)) * 1.08;
    fill.setAttribute("y", String(444 - hgt));
    fill.setAttribute("height", String(hgt));
    fill.setAttribute("fill", (soc || 0) <= 20 ? "url(#batR)" : "url(#batG)");
    let st, bw;
    if (chg >= TH) { st = "in carica"; bw = chg; }
    else if (dis >= TH) { st = "in scarica"; bw = dis; }
    else { st = "a riposo"; bw = 0; }
    this._set("bat-v", this._fmt(bw));
    this._set("bat-st", st);
    this._set("bat-in", `→ ${this._fmt(chg)}`);
    this._set("bat-out", `← ${this._fmt(dis)}`);
    const cap = this._num(c.battery_capacity);
    this._set("bat-s", cap === null ? "" : `${cap.toString().replace(".", ",")} kWh`);
    const ctb = this.shadowRoot.getElementById("ch-box");
    if (ctb) { const cts = c.charge_time && h.states[c.charge_time]; ctb.style.display = cts ? "" : "none"; if (cts) this._set("ch-time", cts.state); }

    // Casa
    const fvCasa = load || 0, enCasa = grid || 0;
    const tot = (load === null && grid === null) ? null : fvCasa + enCasa;
    const [cN, cU] = this._fmtBig(tot);
    this._html("casa-v", `${cN}<small>${cU}</small>`);
    this._set("casa-fv", this._fmt(load));
    this._set("casa-en", this._fmt(grid));

    // Flussi
    this._flow("f-grid", enCasa >= TH, enCasa);
    this._flow("f-sun", (pv || 0) >= TH, pv);
    this._flow("f-charge", chg >= TH, chg);
    this._flow("f-inv", fvCasa >= TH, fvCasa);
    this._set("inv-v", this._fmt(load));
    this._flow("f-dis", dis >= TH, dis);

    // Elettrodomestici attivi
    const list = (c.appliances || [])
      .map((a) => ({ ...a, w: this._num(a.entity) }))
      .filter((a) => a.w !== null && a.w >= c.appliance_min_w)
      .sort((a, b) => b.w - a.w)
      .slice(0, c.max_appliances);
    const sumAll = (c.appliances || []).reduce((s, a) => s + Math.max(0, this._num(a.entity) || 0), 0);
    const altro = tot === null ? 0 : tot - sumAll;
    if (c.show_other !== false && altro >= 10) {
      if (list.length >= c.max_appliances) list.pop();
      list.push({ entity: "__altro", name: "Altro", icon: "mdi:dots-horizontal-circle-outline", w: altro });
    }
    const key = list.map((a) => a.entity).join("|");
    if (key !== this._appKey) {
      this._appKey = key;
      const rs = c.row_size;
      const row1 = list.slice(0, rs), row2 = list.slice(rs);
      const n = row1.length;
      const xs = row1.map((_, i) => { const sp = n > 1 ? Math.min(140, 860 / (n - 1)) : 0; return n === 1 ? 500 : 500 - (n - 1) * sp / 2 + i * sp; });
      this.shadowRoot.getElementById("f-app").innerHTML = xs.map((x) => {
        const d = `M500,470 C500,492 ${x},488 ${x},508`;
        return `<g class="app" stroke="#3b82f6"><path class="base" d="${d}"/><path class="glow" d="${d}"/><path class="dots" d="${d}"/></g>`;
      }).join("");
      const a2 = this.shadowRoot.getElementById("apps2");
      a2.innerHTML = row2.map((a) =>
        `<div class="el"><div class="ic"><ha-icon icon="${a.icon || "mdi:power-plug"}"></ha-icon></div><span>${a.name || (h.states[a.entity] && h.states[a.entity].attributes.friendly_name) || a.entity}</span><b data-e="${a.entity}"></b></div>`
      ).join("");
      a2.classList.toggle("on", row2.length > 0);
      this.shadowRoot.querySelector(".wrap").classList.toggle("two", row2.length > 0);
      this.shadowRoot.getElementById("apps").innerHTML = row1.map((a, i) =>
        `<div class="el" style="left:${xs[i] / 10}%;top:85%"><div class="ic"><ha-icon icon="${a.icon || "mdi:power-plug"}"></ha-icon></div><span>${a.name || (h.states[a.entity] && h.states[a.entity].attributes.friendly_name) || a.entity}</span><b data-e="${a.entity}"></b></div>`
      ).join("");
    }
    const appG = this.shadowRoot.querySelectorAll("#f-app g.app");
    list.forEach((a, i) => {
      const b = this.shadowRoot.querySelector(`b[data-e="${a.entity}"]`);
      if (b) { const t = this._fmt(a.w); if (b.textContent !== t) b.textContent = t; }
      if (appG[i]) {
        appG[i].classList.add("on");
        const d = this._dur(a.w);
        appG[i].querySelectorAll("path.dots").forEach((p) => { p.style.animationDuration = d; });
      }
    });
  }
}

if (!customElements.get("total-solar-card")) {
  customElements.define("total-solar-card", TotalSolarCard);
  console.info(`%c TOTAL-SOLAR-CARD %c ${CE_VERSION} `, "background:#ff922b;color:#fff", "background:#3b82f6;color:#fff");
}
// Vecchio nome (fino alla 1.2.0): alias, solo se nessun altro file l'ha già definito.
// Serve una sottoclasse: la stessa classe non si può registrare con due nomi.
if (!customElements.get("casa-energia-card")) {
  customElements.define("casa-energia-card", class CasaEnergiaCard extends TotalSolarCard {});
}
// Una sola voce nel selettore delle schede, col nome nuovo.
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c && c.type === "total-solar-card")) {
  window.customCards.push({
    type: "total-solar-card",
    name: "Total Solar Card",
    description: "Animated energy flow: sun, grid, battery and house, with live weather and running appliances",
    documentationURL: "https://github.com/airox2001/total-solar-card",
  });
}
