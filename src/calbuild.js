// Eigener Release-Kalender: Crunchyroll hat /simulcastcalendar abgeschaltet und seit 31.10.2026 eine neue Seite
// /releasecalendar (React, ohne BetterRoll-Funktionen, nur schon erschienene Folgen). Eine Regel (rules.json) leitet beide
// Adressen vorher auf die kleine Datei /robots.txt?simulcastcalendar&p=… um. Dieses Skript läuft dort als erstes, stellt
// die alte Adresse in der Leiste wieder her und baut die Wochenansicht im Aufbau der alten Seite nach
// (section.day > ol.releases > li > article.release), damit alle übrigen Teile von BetterRoll unverändert darauf arbeiten.
// Daten seit 1.87.20 wie die neue Seite von Crunchyroll: eine Abfrage je Woche (alle erschienenen Folgen), mit dem
// anonymen Schlüssel aus crauth.js (keine Cookies, kein Konto). Kommende Folgen werden aus der letzten Folge + 7 Tage
// geschätzt (dafür die drei Wochen davor, ebenfalls je eine Abfrage, gemerkt). Beendete Staffeln bekommen keine
// Schätzung mehr: wenn die erwartete Folge über einen Tag ausbleibt oder der Katalog die Staffel als fertig meldet.
(() => {
  if (location.pathname !== "/robots.txt" || !/(?:^\?|&)simulcastcalendar(?=&|$)/.test(location.search)) return;
  // zweites BetterRoll (öffentliche und private Fassung gleichzeitig installiert): die Umleitung trägt die Linie (br=),
  // gebaut wird nur von der Fassung, die umgeleitet hat; ausgeschaltet leitet eine Fassung gar nicht um (background.js)
  const LINE = "priv";
  const q = new URLSearchParams(location.search);
  if (q.get("br") && q.get("br") !== LINE) return;
  if (document.documentElement.dataset.crlfCalbuild) return;
  document.documentElement.dataset.crlfCalbuild = chrome.runtime.id;

  // alte Adresse wiederherstellen (Sprache aus p=, sonst aus dem Browser)
  q.delete("br");
  let loc = (q.get("p") || "").replace(/\/$/, "");
  if (!/^[a-z]{2}(?:-[a-z]{2,3})?$/i.test(loc)) loc = /^de\b/i.test(navigator.language) ? "de" : "";
  q.delete("simulcastcalendar"); q.delete("p");
  const rest = q.toString();
  history.replaceState(null, "", `/${loc ? loc + "/" : ""}simulcastcalendar${rest ? "?" + rest : ""}`);

  const CAL_WEEK_TTL = 7 * 864e5, CAL_LIVE_TTL = 30 * 60e3, CAL_WEEKS_KEPT = 10;
  // Staffel fertig? (Katalog is_complete) je Staffel-ID gemerkt: fertig 30 Tage, noch laufend 6 Std., dann neu fragen
  const SEA_DONE_TTL = 30 * 864e5, SEA_OPEN_TTL = 6 * 36e5;
  let seaDone = {}; // Staffel-ID -> { c: 1 = fertig / 0 = läuft, t }
  const DUB = { "de-DE": "German", "en-US": "English", "es-419": "Spanish", "es-ES": "Castilian", "pt-BR": "Portuguese", "pt-PT": "Portuguese (Portugal)",
    "fr-FR": "French", "it-IT": "Italian", "ru-RU": "Russian", "ar-SA": "Arabic", "hi-IN": "Hindi", "ta-IN": "Tamil", "te-IN": "Telugu",
    "zh-CN": "Chinese", "zh-HK": "Chinese", "zh-TW": "Chinese", "ko-KR": "Korean", "th-TH": "Thai", "id-ID": "Indonesian", "ms-MY": "Malay",
    "vi-VN": "Vietnamese", "pl-PL": "Polish", "tr-TR": "Turkish", "ca-ES": "Catalan" };
  const de = !loc || /^de/i.test(loc);
  const L = de
    ? { title: "Release-Kalender", prev: "‹ Vorherige Woche", next: "Nächste Woche ›", load: "Kalender wird geladen …", err: "Kalender konnte nicht geladen werden", retry: "Erneut versuchen", ep: "Folge", avail: "Verfügbar", soon: "voraussichtlich", late: "noch nicht erschienen", reload: "↻ Neu laden", stamp: "Stand" }
    : { title: "Release Calendar", prev: "‹ Previous week", next: "Next week ›", load: "Loading calendar …", err: "Could not load the calendar", retry: "Try again", ep: "Episode", avail: "Available", soon: "expected", late: "not out yet", reload: "↻ Reload", stamp: "As of" };
  const path = (p) => `/${loc ? loc + "/" : ""}${p}`;

  // Woche: Montag bis Sonntag um das Datum aus ?date= (sonst heute), Ortszeit
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dm = (q.get("date") || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const base = dm ? new Date(+dm[1], dm[2] - 1, +dm[3]) : new Date();
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate() - ((base.getDay() + 6) % 7));
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
  const shift = (days) => { const d = new Date(start); d.setDate(d.getDate() + days); const u = new URLSearchParams(rest); u.set("date", ymd(d)); return `${path("simulcastcalendar")}?${u}`; };

  // Grundgerüst der Seite (ersetzt den Inhalt von robots.txt)
  const el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
    e.append(...kids.filter((k) => k != null));
    return e;
  };
  document.documentElement.replaceChildren(
    el("head", {}, el("meta", { charset: "utf-8" }), el("meta", { name: "viewport", content: "width=device-width, initial-scale=1" }), el("title", {}, `Crunchyroll – ${L.title}`)),
    el("body", { class: "crlf-calbuild" })
  );
  document.documentElement.lang = de ? "de" : "en";
  const css = el("style", {}, `
    body.crlf-calbuild { margin: 0; background: #000; color: #dadada; font: 14px/1.4 "Lato", "Helvetica Neue", Arial, sans-serif; }
    .crlf-calbar { display: flex; align-items: center; gap: 16px; padding: 14px 24px; flex-wrap: wrap; max-width: 1378px; margin: 0 auto; }
    .crlf-calbar a { color: #f47521; text-decoration: none; }
    /* Knopf statt Link „#“: calnav.js fängt Links auf die Kalender-Adresse ab, ein Klick tat sonst nichts */
    .crlf-calbar button.crlf-calreload { all: unset; color: #f47521; cursor: pointer; }
    .crlf-calbar button.crlf-calreload:hover, .crlf-calbar button.crlf-calreload:focus-visible { text-decoration: underline; }
    .crlf-calbar h1 { margin: 0 auto 0 0; font-size: 20px; color: #fff; }
    .crlf-calmsg { padding: 40px 24px; text-align: center; color: #aaa; }
    .crlf-calmsg button { margin-top: 12px; padding: 6px 14px; cursor: pointer; }
    /* feste Breite wie der alte Kalender: Browser-Zoom vergrößert die ganze Seite, nicht nur den Inhalt der Kacheln */
    .crlf-calweek { display: flex; align-items: flex-start; gap: 8px; padding: 0 24px 40px; width: max-content; margin: 0 auto; }
    .crlf-calweek section.day { flex: 0 0 190px; width: 190px; min-width: 0; position: relative; }
    /* heute: breiter, hinterlegt, deutlicher Rahmen in Akzentfarbe, Tageskopf unterstrichen */
    html body .crlf-calweek section.day[data-crlf-today] { flex-basis: 240px !important; width: 240px !important; border-radius: 12px; box-sizing: border-box;
      background: rgba(var(--crlf-acc-rgb, 244, 117, 33), 0.09) !important; padding: 8px !important; margin-top: -8px;
      box-shadow: inset 0 0 0 2px var(--crlf-accent, #f47521), 0 0 14px rgba(var(--crlf-acc-rgb, 244, 117, 33), 0.45) !important; }
    html body .crlf-calweek section.day[data-crlf-today] > h1 { color: var(--crlf-accent, #f47521) !important; font-weight: 800;
      padding-bottom: 4px; border-bottom: 3px solid var(--crlf-accent, #f47521); }
    /* Jetzt-Linie: alles darunter ist noch nicht erschienen; sie rutscht beim Erscheinen sanft nach unten */
    .crlf-nowline { position: absolute; left: 2px; right: 2px; height: 0; border-top: 2px solid var(--crlf-accent, #f47521); z-index: 3;
      pointer-events: none; transition: top .6s ease; box-shadow: 0 0 8px rgba(var(--crlf-acc-rgb, 244, 117, 33), 0.8); }
    .crlf-nowline::before { content: ""; position: absolute; left: -4px; top: -5px; width: 8px; height: 8px; border-radius: 50%; background: var(--crlf-accent, #f47521); }
    .crlf-calweek section.day > h1 { font-size: 14px; margin: 0 0 8px; color: #fff; }
    .crlf-calweek ol.releases { list-style: none; margin: 0; padding: 0; }
    .crlf-calweek article.release { position: relative; margin: 0 0 10px; background: #141519; padding: 6px; }
    .crlf-calweek article.release img { display: block; width: 100%; height: auto; }
    .crlf-calweek .season-name a { color: #fff; text-decoration: none; }
    /* Wertquelle für content.js: unsichtbar, dann zeichnet content.js den orangen Balken direkt unter dem Bild */
    .crlf-calweek progress.crlf-progsrc { display: none !important; }
    /* Balken im unteren Rand des Titelbilds (wie bei Crunchyroll), nicht darunter */
    .crlf-calweek .crlf-pbar { position: relative; z-index: 2; height: 5px; margin: -12px auto 7px !important;
      transform: scaleX(0.92); background: rgba(0, 0, 0, 0.55) !important; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25); }
    .crlf-calweek a.crlf-eplink { color: inherit !important; text-decoration: none !important; }
    .crlf-calweek a.crlf-eplink:hover { text-decoration: underline !important; }
    /* geschätzte Folgen: nur Schrift gedämpft, das Titelbild bleibt voll sichtbar */
    .crlf-calweek .crlf-soon time, .crlf-calweek .crlf-soon .season-name, .crlf-calweek .crlf-soon .episode { opacity: .7; }
    .crlf-calstamp { color: #888; font-size: 12px; }`);
  document.head.append(css);
  const bar = el("header", { class: "crlf-calbar" },
    el("h1", {}, el("a", { href: path("") }, "Crunchyroll"), " · ", L.title),
    el("span", { class: "crlf-calstamp" }), el("button", { type: "button", class: "crlf-calreload" }, L.reload),
    el("a", { href: shift(-7) }, L.prev), el("a", { href: shift(7) }, L.next));
  bar.querySelector(".crlf-calreload").addEventListener("click", (ev) => { ev.preventDefault(); run(true); });
  const msg = el("div", { class: "crlf-calmsg" }, L.load);
  document.body.append(bar, msg);

  // ---- Abrufe ----
  const api = async (url) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await crlfCatToken();
      const res = await fetch(url, { credentials: "omit", headers: { Authorization: `Bearer ${token}` } });
      if (res.status === 401 && !attempt) { crlfCatTok = null; continue; }
      if (!res.ok) {
        const body = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 160);
        throw new Error(`HTTP ${res.status} ${url.split("?")[0]} ${body}`);
      }
      return res.json();
    }
  };
  const imgOf = (images, key, w) => {
    const sets = images && images[key];
    const list = Array.isArray(sets) ? (Array.isArray(sets[0]) ? sets[0] : sets) : [];
    const sorted = list.filter((x) => x && x.source).sort((a, b) => Math.abs(a.width - w) - Math.abs(b.width - w));
    return sorted.length ? sorted[0].source : "";
  };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

  // Eintrag der Schnittstelle (eine Sprachfassung einer Folge) -> Karte. Titel im alten Format, weil ★/▼ daran hängen:
  // eigener Staffelname, bei bloßem „Staffel N“ (oder ohne Namen) „Serie Staffel N“ mit dem N aus dem Staffelnamen (wie
  // Crunchyroll es zeigt; season_number zählt teils Filme mit und weicht je Sprachfassung ab). Hat der Staffelname kein
  // Wort mit dem Serientitel gemeinsam („Season 1 Part 3“, „2026 (1187-Current)“, „…-Arc“), steht die Serie davor.
  // Synchro mit Zusatz „(German Dub)“, wenn der Name keinen Sprachzusatz hat.
  const STOPW = new Set(["the", "and", "der", "die", "das", "und", "von", "season", "staffel", "part", "teil", "dub"]);
  const words = (s) => new Set((s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []).filter((w) => !STOPW.has(w)));
  function toItem(e) {
    const m = e && e.episode_metadata;
    if (!m || !e.id || !m.series_id) return null;
    const d = Date.parse(m.premium_available_date || m.availability_starts || "");
    if (isNaN(d)) return null;
    const audio = m.audio_locale || "ja-JP";
    const series = String(m.series_title || "").replace(/\s+/g, " ").trim(), st = String(m.season_title || "").replace(/\s+/g, " ").trim();
    // Platzhalter bei Crunchyroll (Serie ohne Namen: „Staffel 1“ bzw. „T00393120“, Adresse t00393120): weglassen
    if (/^t\d{5,}$/i.test(m.series_slug_title || "") || /^(?:T\d{5,}|(?:Staffel|Season|Saison|Temporada|Stagione)\s*\d+)?$/i.test(series)) return null;
    const gen = st.match(/^(?:Staffel|Season|Saison|Temporada|Stagione)\s*(\d+)$/i);
    const num = (gen && +gen[1]) || +m.season_display_number || m.season_number || m.season_sequence_number || 1;
    let title;
    if (st && !gen) {
      const sw = words(series);
      title = !series || [...words(st)].some((w) => sw.has(w)) ? st : `${series} ${st}`;
    } else title = `${series} ${de ? "Staffel" : "Season"} ${num}`.trim();
    const tagged = typeof crDetectLanguage === "function" ? crDetectLanguage(title) !== null : /\)\s*$/.test(title);
    if (audio !== "ja-JP" && DUB[audio] && !tagged) title += ` (${DUB[audio]} Dub)`;
    return { id: e.id, n: m.episode_number != null ? m.episode_number : m.episode, slug: e.slug_title || "", d, img: imgOf(e.images, "thumbnail", 320),
      sid: m.series_id, slug2: m.series_slug_title || "", title, sea: m.season_id || `${m.series_id}|${audio}|${num}` };
  }

  // Eine Woche (Mo 00:00 bis Mo 00:00, Ortszeit) mit derselben Abfrage wie der Release-Kalender von Crunchyroll:
  // alle in dieser Zeit erschienenen Folgen, je Sprachfassung ein Eintrag. Künftige Folgen liefert sie nicht.
  async function fetchWeek(mon) {
    const loc = crlfCatLocale(), from = mon.getTime(), to = addDays(mon, 7).getTime();
    const seen = new Set(), items = [];
    for (let off = 0, page = 0; page < 10; page++) {
      const j = await api(`/content/v2/discover/browse?type=episode&sort_by=newly_added&ratings=true&n=100&start=${off}`
        + `&from_date=${from}&to_date=${to}&preferred_audio_language=${loc}&locale=${loc}`);
      const data = (j && j.data) || [];
      for (const e of data) { const it = toItem(e); if (it && !seen.has(it.id)) { seen.add(it.id); items.push(it); } }
      off += data.length;
      if (!data.length || off >= ((j && j.total) || 0)) break;
    }
    return items;
  }

  // Wochen im Speicher (calWeeks3["de-DE|2026-11-02"] = { t, items }). Eine Woche, die beim Abruf noch lief, wird nach
  // 30 Min. neu abgerufen (mit „↻ Neu laden“ sofort), eine schon vorbei abgerufene nach 7 Tagen. Künftige Wochen: leer.
  // Der gemerkte Stand erscheint sofort (auch wenn er älter ist), Neues wird danach eingesetzt.
  const keyOf = (mon) => `${crlfCatLocale()}|${ymd(mon)}`;
  const stale = (mon, w, force) => {
    if (mon.getTime() > Date.now()) return false;
    if (!w) return true;
    const live = w.t < addDays(mon, 7).getTime() + 864e5; // beim Abruf noch nicht ganz vorbei (1 Tag für Nachzügler)
    return (force && live) || Date.now() - w.t >= (live ? CAL_LIVE_TTL : CAL_WEEK_TTL);
  };
  const saveWeeks = (store) => {
    const keep = Object.keys(store).sort((a, b) => (a.split("|")[1] < b.split("|")[1] ? 1 : -1)).slice(0, CAL_WEEKS_KEPT);
    for (const k of Object.keys(store)) if (!keep.includes(k)) delete store[k];
    return chrome.storage.local.set({ calWeeks3: store }).catch(() => {});
  };

  // Kalender der Woche: erschienene Folgen und geschätzte nächste Folgen (letzte Folge einer Sprachfassung + 7 Tage,
  // höchstens 3 Wochen weit). Keine Schätzung mehr, sobald die erwartete nächste Folge über einen Tag überfällig ist
  // (Staffel zu Ende oder Pause; kommt doch eine neue, wird ab ihr wieder geschätzt) oder der Katalog sie als fertig meldet.
  function build(main, base) {
    const now = Date.now();
    // mehrere Folgen einer Sprachfassung zur selben Zeit (z. B. Synchro-Staffel auf einmal): eine Karte „Folge 1–11“,
    // sie führt zur ersten Folge
    const batch = new Map();
    for (const it of main.items) {
      const k = `${it.sea}|${it.d}`;
      batch.set(k, [...(batch.get(k) || []), it]);
    }
    const items = [...batch.values()].map((g) => {
      if (g.length < 2) return g[0];
      g.sort((a, b) => (isFinite(+a.n) && isFinite(+b.n) ? +a.n - +b.n : String(a.n).localeCompare(String(b.n))));
      return { ...g[0], n2: g[g.length - 1].n };
    });
    const bySea = new Map();
    for (const it of [...base.flatMap((w) => w.items), ...main.items]) {
      if (it.d > now) continue;
      let g = bySea.get(it.sea);
      if (!g) bySea.set(it.sea, (g = { last: null, known: new Set() }));
      g.known.add(+it.n);
      if (!g.last || it.d > g.last.d || (it.d === g.last.d && +it.n > +g.last.n)) g.last = it;
    }
    const ask = [];
    for (const { last, known } of bySea.values()) {
      if (!last || !isFinite(+last.n)) continue;
      if (last.d + 8 * 864e5 <= now && !known.has(+last.n + 1)) continue; // erwartete Folge ausgeblieben: beendet
      const sd = seaDone[last.sea];
      if (sd && sd.c) continue; // laut Katalog fertig
      if (/^[A-Z0-9]+$/i.test(last.sea) && !(sd && now - sd.t < SEA_OPEN_TTL)) ask.push(last.sea);
      for (let k = 1; k <= 3; k++) {
        const d = last.d + k * 7 * 864e5, n = +last.n + k;
        if (known.has(n)) continue;
        // schon fällig, aber noch nicht da (Crunchyroll später dran, Woche noch nicht neu abgerufen): bis zu einem Tag
        // weiter als „voraussichtlich“ zeigen, sonst verschwindet der Anime genau zur Erscheinungszeit aus dem Kalender
        if (d <= now - 864e5 || d < start) continue;
        if (d >= end) break;
        items.push({ id: "", n, d, sid: last.sid, slug2: last.slug2, title: last.title, img: last.img, soon: true, last });
      }
    }
    return { items, ask, t: start.getTime() > now ? Math.max(0, ...base.map((w) => w.t)) : main.t };
  }

  // Katalog: sind die Staffeln mit Schätzung schon fertig? Gebündelt (je Abruf bis 40 IDs), Fehler sind still (dann
  // bleibt es bei der Regel „erwartete Folge ausgeblieben“).
  async function checkDone(ids) {
    ids = [...new Set(ids)];
    if (!ids.length) return false;
    let changed = false;
    for (let i = 0; i < ids.length; i += 40) {
      const part = ids.slice(i, i + 40);
      const j = await api(`/content/v2/cms/objects/${part.join(",")}?locale=${crlfCatLocale()}`).catch(() => null);
      if (!j) return changed;
      const got = new Map(((j && j.data) || []).filter((o) => o && o.id).map((o) => [String(o.id), o]));
      for (const id of part) {
        const o = got.get(id) || {}, m = o.season_metadata || {};
        const c = o.is_complete === true || m.is_complete === true ? 1 : 0;
        if (c && !(seaDone[id] && seaDone[id].c)) changed = true;
        seaDone[id] = { c, t: Date.now() };
      }
    }
    for (const [k, v] of Object.entries(seaDone)) if (Date.now() - v.t > (v.c ? SEA_DONE_TTL : SEA_OPEN_TTL)) delete seaDone[k];
    await chrome.storage.local.set({ calSeaDone: seaDone }).catch(() => {});
    return changed;
  }

  const fmtStamp = new Intl.DateTimeFormat(de ? "de-DE" : "en-US", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const stamp = (t) => { bar.querySelector(".crlf-calstamp").textContent = `${L.stamp} ${fmtStamp.format(new Date(t))}`; };
  function render(items, t) {
    for (const old of document.querySelectorAll(".crlf-calweek")) old.remove();
    stamp(t);
    const week = el("div", { class: "crlf-calweek" });
    const fmtDay = new Intl.DateTimeFormat(de ? "de-DE" : "en-US", { weekday: "long", day: "2-digit", month: "2-digit" });
    const fmtTime = new Intl.DateTimeFormat(de ? "de-DE" : "en-US", { hour: "2-digit", minute: "2-digit" });
    for (let i = 0; i < 7; i++) {
      const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
      const ol = el("ol", { class: "releases" });
      for (const it of items.filter((x) => x.d >= day && x.d < next).sort((a, b) => a.d - b.d || a.title.localeCompare(b.title))) {
        const when = new Date(it.d);
        const epText = it.n2 != null ? `${L.ep} ${it.n}–${it.n2}` : `${L.ep} ${it.n}`;
        // Bild und „Folge N“ führen zur Folge; geschätzte Folgen (noch ohne Folgenseite) zur Serie
        const seriesUrl = path(`series/${it.sid}${it.slug2 ? "/" + it.slug2 : ""}`);
        const target = it.id ? path(`watch/${it.id}${it.slug ? "/" + it.slug : ""}`) : seriesUrl;
        const thumb = it.img ? el("img", { src: it.img, width: "160", height: "90", alt: "", loading: "lazy" }) : null;
        ol.append(el("li", {}, el("article", { class: `release js-release${it.soon ? " crlf-soon" : ""}`, "data-crlf-thumb": it.soon ? null : it.img || null,
          "data-crlf-ep": it.id ? it.id.toUpperCase() : null,
          // geschätzte Folge: die Vorschau zeigt stattdessen die zuletzt erschienene (Bild, Fortschritt, Abspielen)
          "data-crlf-last-ep": it.last && it.last.id ? it.last.id.toUpperCase() : null, "data-crlf-last-n": it.last ? String(it.last.n) : null,
          "data-crlf-last-thumb": (it.last && it.last.img) || null,
          "data-crlf-last-href": it.last && it.last.id ? path(`watch/${it.last.id}${it.last.slug ? "/" + it.last.slug : ""}`) : null },
          el("time", { class: "available-time", datetime: when.toISOString() }, fmtTime.format(when)),
          el("div", { class: "season-name" }, el("a", { href: path(`series/${it.sid}${it.slug2 ? "/" + it.slug2 : ""}`) }, el("cite", { itemprop: "name" }, it.title))),
          el("div", { class: "episode" }, el("a", { href: target, class: "crlf-eplink" }, epText), " ", el("span", {}, it.soon ? (it.d <= Date.now() ? L.late : "") : it.d > Date.now() ? "" : L.avail)),
          thumb && el("a", { href: target, class: "available-episode-link" }, thumb))));
      }
      week.append(el("section", { class: "day", "data-crlf-today": ymd(day) === ymd(new Date()) ? "" : null },
        el("h1", {}, el("time", { datetime: ymd(day) }, fmtDay.format(day))), ol));
    }
    msg.remove();
    document.body.append(week);
    if (typeof crlfCatLoad === "function") crlfCatLoad(); // Beschreibungen für die neuen Serien-Links
    placeNow();
    chrome.storage.local.get("epProg").then(({ epProg }) => showProgress(epProg || {})).catch(() => {});
  }

  // eigener Fortschritt (watchlog.js) als <progress> in der Karte, wie früher der Balken der Seite: content.js zeichnet
  // daraus den orangen Balken und graut gesehene Folgen (ab 90 %) aus, die Vorschau zeigt ihn ebenfalls.
  // Ohne gemessenen Wert bleibt der Balken weg (hidden), damit nicht jede Karte „0 %“ zeigt.
  function showProgress(epProg) {
    for (const card of document.querySelectorAll(".crlf-calweek article.release[data-crlf-ep]")) {
      // angefangene Folgen mindestens 10 % (Nutzerwunsch), sonst ist nach ein paar Sekunden noch nichts zu sehen
      const e = epProg[card.dataset.crlfEp], v = e && e.p > 0 ? String(Math.max(0.1, e.p)) : null;
      let pr = card.querySelector(":scope > progress");
      if (v === null) { if (pr) pr.remove(); continue; }
      if (!pr) { pr = el("progress", { max: "1", class: "crlf-progsrc" }); card.append(pr); }
      if (pr.getAttribute("value") !== v) pr.setAttribute("value", v);
    }
    // geschätzte Folgen: Fortschritt der zuletzt erschienenen nur für die Vorschau merken (Karte selbst bleibt ungegraut)
    for (const card of document.querySelectorAll(".crlf-calweek article.release[data-crlf-last-ep]")) {
      const e = epProg[card.dataset.crlfLastEp];
      if (e && e.p > 0) card.dataset.crlfLastP = String(Math.max(0.1, e.p)); else delete card.dataset.crlfLastP;
    }
  }
  chrome.storage.onChanged.addListener((ch, area) => { if (area === "local" && ch.epProg) showProgress(ch.epProg.newValue || {}); });

  // „Jetzt“-Linie in der Spalte von heute: über der ersten Folge, deren Zeit noch nicht erreicht ist (Reihenfolge wie
  // angezeigt, also nach ★-Sortierung). Läuft jede halbe Minute und nach jeder Änderung der Liste (Filter, ★/▼).
  // Die Linie liegt über der Spalte (absolut), nicht in der Liste, damit Sortierung und Filter sie nicht anfassen.
  let nowT = 0;
  function placeNow() {
    const col = document.querySelector(".crlf-calweek section.day[data-crlf-today]");
    if (!col) return;
    let line = col.querySelector(":scope > .crlf-nowline");
    if (!line) { line = el("div", { class: "crlf-nowline", "aria-hidden": "true" }); col.append(line); }
    const now = Date.now();
    const cards = [...col.querySelectorAll("article.release")].filter((a) => a.offsetParent && !a.closest(".crlf-hidden"));
    if (!cards.length) { line.hidden = true; return; }
    const outer = (a) => (a.closest("li") || a);
    const idx = cards.findIndex((a) => { const t = a.querySelector("time[datetime]"); return t && Date.parse(t.getAttribute("datetime")) > now; });
    const base = col.getBoundingClientRect().top;
    let y;
    if (idx === -1) y = outer(cards[cards.length - 1]).getBoundingClientRect().bottom + 3;
    else if (idx === 0) y = outer(cards[0]).getBoundingClientRect().top - 3;
    else y = (outer(cards[idx - 1]).getBoundingClientRect().bottom + outer(cards[idx]).getBoundingClientRect().top) / 2;
    line.hidden = false;
    line.style.top = `${Math.round(y - base)}px`;
  }
  const schedNow = () => { clearTimeout(nowT); nowT = setTimeout(placeNow, 120); };
  setInterval(placeNow, 30e3);
  addEventListener("resize", schedNow);
  addEventListener("load", schedNow, true); // nachgeladene Bilder verschieben die Karten
  new MutationObserver((muts) => { if (muts.some((m) => !(m.target.closest && m.target.closest(".crlf-nowline")))) schedNow(); })
    .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden"] });

  // nur neu zeichnen, wenn sich etwas geändert hat (sonst nur den Stand), damit nichts unnötig springt
  let shown = "", asked = [];
  function show(main, base) {
    const w = build(main, base);
    asked = w.ask;
    const now = Date.now();
    const sig = w.items.map((i) => `${i.id}|${i.d}|${i.n}|${i.n2}|${i.soon ? (i.d <= now ? 2 : 1) : 0}|${i.title}`).sort().join("\n");
    if (sig === shown && document.querySelector(".crlf-calweek")) { stamp(w.t); return; }
    shown = sig;
    render(w.items, w.t);
  }

  let running = false;
  // Schalter „Aus“ (Umleitung kam noch durch, z. B. gerade umgeschaltet): zum Kalender von Crunchyroll, einmal je Minute
  async function off() {
    const { active = true } = await chrome.storage.sync.get({ active: true }).catch(() => ({}));
    if (active !== false) return false;
    let hop = 0;
    try { hop = +sessionStorage.getItem("crlfOffHop") || 0; sessionStorage.setItem("crlfOffHop", Date.now()); } catch (e) {}
    if (Date.now() - hop > 60e3) location.replace(path("releasecalendar"));
    else msg.replaceChildren(el("a", { href: path("releasecalendar") }, de ? "BetterRoll ist ausgeschaltet – zum Kalender von Crunchyroll" : "BetterRoll is switched off – open the Crunchyroll calendar"));
    if (!msg.isConnected) document.body.append(msg);
    return true;
  }
  async function run(force) {
    if (running) return;
    if (await off()) return;
    running = true;
    force = force === true;
    const now = Date.now(), none = { t: 0, items: [] };
    const mons = [start, addDays(start, -7), addDays(start, -14), addDays(start, -21)];
    try {
      if (typeof crlfCatToken !== "function") throw new Error("crauth.js fehlt");
      const { calWeeks3: store = {}, calSeaDone = {} } = await chrome.storage.local.get(["calWeeks3", "calSeaDone"]);
      seaDone = calSeaDone && typeof calSeaDone === "object" ? calSeaDone : {};
      const done = async () => { if (await checkDone(asked)) showAll(); };
      const weeks = mons.map((m) => (m.getTime() > now ? { t: now, items: [] } : store[keyOf(m)] || null));
      const showAll = () => show(weeks[0], weeks.slice(1).map((w) => w || none));
      if (weeks[0]) showAll();
      else { msg.replaceChildren(L.load); if (!msg.isConnected) document.body.append(msg); }
      const todo = mons.map((m, i) => stale(m, weeks[i], force));
      if (!todo.some(Boolean)) { await done(); return; }
      bar.querySelector(".crlf-calstamp").textContent = L.load;
      let changed = false;
      const get = async (i) => {
        if (!todo[i]) return;
        weeks[i] = store[keyOf(mons[i])] = { t: Date.now(), items: await fetchWeek(mons[i]) };
        changed = true;
      };
      // erst die gezeigte Woche (holt den Schlüssel), dann die Vorwochen für die Schätzung gleichzeitig; die dürfen fehlen
      try { await get(0); } catch (e) {
        if (!weeks[0]) throw e;
        if (typeof crlfError === "function") crlfError("Kalender", e); // alter Stand bleibt stehen
      }
      showAll();
      await Promise.all([1, 2, 3].map((i) => get(i).catch(() => {})));
      showAll();
      await done();
      if (changed) await saveWeeks(store);
    } catch (e) {
      const retry = el("button", { type: "button" }, L.retry);
      retry.addEventListener("click", run);
      msg.replaceChildren(el("div", {}, `${L.err}: ${e.message || e}`), retry);
      if (!msg.isConnected) document.body.append(msg);
      if (typeof crlfError === "function") crlfError("Kalender", e);
    } finally { running = false; }
  }
  // im offenen Kalender ausgeschaltet: zum Kalender von Crunchyroll wechseln
  chrome.storage.onChanged.addListener((ch, area) => { if (area === "sync" && ch.active && ch.active.newValue === false) setTimeout(off, 300); });
  // crauth.js wird nach diesem Skript geladen: erst danach starten
  setTimeout(run, 0);
  // Kalender bleibt offen: alle 10 Min. nachsehen (die laufende Woche holt run nach 30 Min. neu, abgelaufene Schätzungen
  // fallen weg), beim Zurückkehren in den Tab sofort
  setInterval(() => { if (!document.hidden) run(); }, 10 * 60e3);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) run(); });
  // Inhalt von robots.txt: der Browser legt dafür eigene head/body/pre hinter unseren an; die wieder entfernen.
  // (Kein window.stop(): danach zeichnete Chrome die Seite nie, requestAnimationFrame lief nicht.)
  const ownHead = document.head, ownBody = document.body;
  const dropPre = () => {
    for (const c of [...document.documentElement.children]) if (c !== ownHead && c !== ownBody) c.remove();
    for (const p of ownBody.querySelectorAll(":scope > pre")) p.remove();
  };
  addEventListener("DOMContentLoaded", dropPre, { once: true });
  setTimeout(dropPre, 500);
})();
