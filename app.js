(function () {
'use strict';

var R = globalThis.INTERVALLO_RULES;
if (!R) { console.error('rules.js non caricato: controlla l\'ordine dei tag <script> in index.html'); return; }
var META = R.META, DRUGS = R.DRUGS, BLOCKS = R.BLOCKS,
    SUPERFICIAL_CLASS = R.SUPERFICIAL_CLASS, SUPERFICIAL_ESAIC = R.SUPERFICIAL_ESAIC,
    BRIDGE = R.BRIDGE;

const $ = s => document.querySelector(s);
const el = t => document.createElement(t);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const state = { view: 'interval', block: 'deep', drug: DRUGS[0].id, dose: null, tick: null,
                ind: 'valve', iv: {},
                bmode: 'vka', p2y: 'clopidogrel', agent: 'tirofiban', ac: 'none', load: false };

/* ============================================================
   1. Funzione renale — Cockcroft-Gault
   ============================================================ */
function ibwDevine(sex, hCm) {
  const over = Math.max(0, hCm / 2.54 - 60);
  return (sex === 'F' ? 45.5 : 50) + 2.3 * over;
}

function computeCrCl({ age, sex, weight, height, cr, unit }) {
  if (!age || !sex || !weight || !cr) return null;
  const scr = unit === 'umol' ? cr / 88.4 : cr;
  if (scr <= 0) return null;

  let w = weight, basis = 'peso reale', adjusted = false, bmi = null;
  if (height) {
    bmi = weight / Math.pow(height / 100, 2);
    const ibw = ibwDevine(sex, height);
    if (bmi >= 30 && weight > ibw) {
      w = ibw + 0.4 * (weight - ibw);
      adjusted = true;
      basis = 'peso corretto ' + w.toFixed(1) + ' kg — IBW Devine ' + ibw.toFixed(1) + ' kg + 0,4 × eccesso · BMI ' + bmi.toFixed(1);
    } else if (weight < ibw) {
      basis = 'peso reale — inferiore all’IBW (' + ibw.toFixed(1) + ' kg) · BMI ' + bmi.toFixed(1);
    } else {
      basis = 'peso reale · BMI ' + bmi.toFixed(1);
    }
  }
  const crcl = ((140 - age) * w * (sex === 'F' ? 0.85 : 1)) / (72 * scr);
  return { crcl: Math.round(crcl * 10) / 10, basis, adjusted, bmi, noHeight: !height };
}

/* ============================================================
   2. Valutazione delle regole
   ============================================================ */
function matches(when, ctx) {
  if (when.crclMin !== undefined && !(ctx.crcl >= when.crclMin)) return false;
  if (when.crclMax !== undefined && !(ctx.crcl < when.crclMax)) return false;
  if (when.ageMin !== undefined && !(ctx.age >= when.ageMin)) return false;
  return true;
}

/* {r} | {missing:[…]} | {absent:true} — mai un fallthrough silenzioso */
function evaluate(list, ctx) {
  if (!list || !list.length) return { absent: true };
  let needCrcl = false, needAge = false;
  for (const row of list) {
    if (row.when.crclMin !== undefined || row.when.crclMax !== undefined) needCrcl = true;
    if (row.when.ageMin !== undefined) needAge = true;
  }
  const missing = [];
  if (needCrcl && (ctx.crcl === null || ctx.crcl === undefined)) missing.push('clearance della creatinina');
  if (needAge && (ctx.age === null || ctx.age === undefined)) missing.push('età');
  if (missing.length) return { missing };

  for (const row of list) if (matches(row.when, ctx)) return { r: row.r };
  return { missing: ['un dato che non riesco a determinare'] };
}

function hoursOf(r) {
  if (!r) return null;
  if (r.type === 'hours') return r.value;
  if (r.type === 'days') return r.value * 24;
  if (r.type === 'range') return r.unit === 'd' ? r.max * 24 : r.max;
  if (r.type === 'zero') return 0;
  return null;
}
function hoursMinOf(r) {
  if (r && r.type === 'range') return r.unit === 'd' ? r.min * 24 : r.min;
  return null;
}

/* ============================================================
   3. Formattazione
   ============================================================ */
function fmtDur(h) {
  if (h <= 0) return '0';
  const t = Math.round(h * 60);
  const d = Math.floor(t / 1440), hh = Math.floor((t % 1440) / 60), mm = t % 60;
  if (d > 0) return d + ' g ' + hh + ' h';
  if (hh > 0) return hh + ' h ' + String(mm).padStart(2, '0') + ' min';
  return mm + ' min';
}
const DAYS = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
function fmtWhen(d) {
  const p = n => String(n).padStart(2, '0');
  return DAYS[d.getDay()] + ' ' + p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' · ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function label(r) {
  if (!r) return '—';
  switch (r.type) {
    case 'hours': return r.value + ' h';
    case 'days': return r.value + ' ' + (r.value === 1 ? 'giorno' : 'giorni');
    case 'range': return r.unit === 'd' ? r.min + '–' + r.max + ' giorni' : r.min + '–' + r.max + ' h';
    case 'zero': return 'nessun intervallo';
    case 'lab': return 'valore di laboratorio';
    case 'against': return 'blocco sconsigliato';
  }
  return '—';
}

/* ============================================================
   4. Controlli
   ============================================================ */
const drug = () => DRUGS.find(d => d.id === state.drug);

function buildBlocks() {
  const box = $('#segBlock');
  Object.values(BLOCKS).forEach((b, i) => {
    const d = el('div');
    d.innerHTML = '<input type="radio" name="blk" id="blk-' + b.id + '" value="' + b.id + '" ' + (i === 0 ? 'checked' : '') + '>' +
      '<label for="blk-' + b.id + '">' + b.label + '<span class="s">' + b.sub + '</span></label>';
    box.appendChild(d);
  });
  box.addEventListener('change', e => { state.block = e.target.value; render(); });
}

function buildDrugs() {
  const sel = $('#drug');
  const groups = {};
  DRUGS.forEach(d => { (groups[d.group] ||= []).push(d); });
  Object.entries(groups).forEach(([g, list]) => {
    const og = el('optgroup'); og.label = g;
    list.forEach(d => {
      const o = el('option'); o.value = d.id;
      o.textContent = (d.brand && d.brand.split(',').length === 1) ? d.label + ' — ' + d.brand : d.label;
      og.appendChild(o);
    });
    sel.appendChild(og);
  });
  sel.value = state.drug;
  sel.addEventListener('change', () => { state.drug = sel.value; state.dose = null; buildDoses(); render(); });
}

function buildDoses() {
  const d = drug(), box = $('#segDose');
  box.innerHTML = '';
  const usable = d.doses.filter(x => !x.unavailable);
  if (!state.dose || !d.doses.some(x => x.id === state.dose)) state.dose = (usable[0] || d.doses[0]).id;
  d.doses.forEach(dose => {
    const dv = el('div');
    dv.innerHTML = '<input type="radio" name="dose" id="dz-' + dose.id + '" value="' + dose.id + '" ' +
      (dose.unavailable ? 'disabled' : '') + ' ' + (state.dose === dose.id ? 'checked' : '') + '>' +
      '<label for="dz-' + dose.id + '">' + esc(dose.label) + '</label>';
    box.appendChild(dv);
  });
  box.onchange = e => { state.dose = e.target.value; render(); };
}

/* ============================================================
   5. Render
   ============================================================ */
function readPatient() {
  const num = id => { const v = $(id).value; return v === '' ? null : parseFloat(v); };
  const sexEl = document.querySelector('input[name=sex]:checked');
  return {
    age: num('#age'),
    sex: sexEl ? sexEl.value : null,
    weight: num('#weight'), height: num('#height'),
    cr: num('#cr'), unit: $('#crUnit').value
  };
}

function renderCrCl(pt, wanted) {
  const box = $('#crclBox');
  const res = computeCrCl(pt);
  if (!res) {
    if (!wanted) { box.hidden = true; return null; }
    const miss = [];
    if (!pt.age) miss.push('età');
    if (!pt.sex) miss.push('sesso');
    if (!pt.weight) miss.push('peso');
    if (!pt.cr) miss.push('creatininemia');
    box.hidden = false;
    box.innerHTML = '<b>Clearance non calcolabile.</b><div class="m">Cockcroft-Gault richiede: ' + miss.join(', ') + '.</div>';
    return null;
  }
  box.hidden = false;
  const notes = ['Cockcroft-Gault · ' + res.basis];
  if (res.adjusted) notes.push('La correzione del peso nell’obeso è una scelta di questa app, non prevista dalle linee guida. Senza correzione la ClCr risulterebbe sovrastimata e l’intervallo troppo corto.');
  if (res.noHeight) notes.push('Altezza non inserita: uso il peso reale. Nell’obeso la ClCr può risultare sovrastimata.');
  box.innerHTML = '<span class="v">' + res.crcl.toFixed(0) + ' <small>mL/min</small></span>' +
    '<div class="m">' + notes.map(esc).join('<br>') + '</div>';
  return res.crcl;
}

function stateOf(r, lastDose, now) {
  if (r.type === 'against') return { k: 'stop' };
  if (r.type === 'lab') return { k: 'lab' };
  if (r.type === 'zero') return { k: 'zero' };
  const need = hoursOf(r);
  if (need === null) return { k: 'none' };
  if (!lastDose || isNaN(lastDose.getTime())) return { k: 'nodate', need };
  const target = new Date(lastDose.getTime() + need * 3600e3);
  const elapsed = (now - lastDose) / 3600e3;
  return { k: (need - elapsed) <= 0 ? (r.gate ? 'gate' : 'clear') : 'wait', need, elapsed, remain: need - elapsed, target };
}

function srcCard(name, ev, key) {
  const s = META.sources[key];
  const cite = '<div class="cite">' + esc(s.full) + ' · doi:' + esc(s.doi) + '</div>';
  if (ev.absent) return '<div class="src"><div class="src-head"><span class="src-name">' + esc(name) + '</span>' +
    '<span class="src-val">non trattato</span></div><div class="src-body">' +
    '<p style="font-family:var(--sans);font-size:13px;color:var(--ink-3)">Questo farmaco non rientra nella ricerca sistematica di questa linea guida.</p>' + cite + '</div></div>';
  if (ev.missing) return '<div class="src"><div class="src-head"><span class="src-name">' + esc(name) + '</span>' +
    '<span class="src-val">dato mancante</span></div><div class="src-body">' +
    '<p style="font-family:var(--sans);font-size:13px;color:var(--ink-3)">L’intervallo dipende da: ' + esc(ev.missing.join(', ')) + '. Senza questo dato non calcolo.</p>' + cite + '</div></div>';
  const r = ev.r;
  return '<div class="src"><div class="src-head"><span class="src-name">' + esc(name) + '</span>' +
    '<span class="src-val">' + esc(label(r)) + '</span></div><div class="src-body">' +
    '<p>' + esc(r.text) + (r.grade ? '<span class="grade">' + esc(r.grade) + '</span>' : '') + '</p>' + cite + '</div></div>';
}

function renderInterval() {
  const d = drug();
  $('#blockEx').textContent = BLOCKS[state.block].examples;
  $('#drugGroup').textContent = d.group + (d.brand ? ' · ' + d.brand : '');
  const doseObj0 = d.doses.find(x => x.id === state.dose);
  $('#doseHint').textContent = doseObj0 ? doseObj0.hint : '';

  const out = $('#out');
  out.innerHTML = '';

  /* ---------- blocco superficiale ---------- */
  if (state.block === 'superficial') {
    $('#panelPt').hidden = true;
    const cls = SUPERFICIAL_CLASS[d.id] || 'range';
    out.innerHTML =
      '<div class="verdict is-clear"><div class="v-head">' +
        '<div class="v-state">Nessun intervallo richiesto</div>' +
        '<div class="v-num">0<u>h</u></div>' +
        '<div class="v-line">Per un <b>blocco nervoso superficiale</b> ESAIC non applica intervalli liberi da terapia, qualunque sia il farmaco e la dose. Il criterio è la <b>comprimibilità della sede</b>, non l’orologio.</div>' +
      '</div>' +
      '<div class="v-gate"><b>Verifica prima la classificazione.</b> La distanza dalla cute non è il criterio: la stessa tecnica può essere profonda o superficiale a seconda di approccio, anatomia e BMI. Nel dubbio, applica le regole del blocco profondo.</div></div>' +
      '<div class="guide">' +
        '<div class="src"><div class="src-head"><span class="src-name">ESAIC/ESRA · 2022, Tab. 4</span>' +
        '<span class="src-val">' + (cls === 'zero' ? '0 h' : 'range terapeutico') + '</span></div>' +
        '<div class="src-body"><p>' + esc(SUPERFICIAL_ESAIC[cls]) + '<span class="grade">1C / 2C</span></p>' +
        '<div class="cite">' + esc(META.sources.E.full) + ' · doi:' + esc(META.sources.E.doi) + '</div></div></div>' +
        '<div class="src"><div class="src-head"><span class="src-name">ASRA PM · 5ª ed. 2025</span>' +
        '<span class="src-val">caso per caso</span></div>' +
        '<div class="src-body"><p>Per le tecniche di plesso o nervo periferico diverse da quelle profonde, ASRA suggerisce di decidere esecuzione, gestione e rimozione del catetere in base alla comprimibilità della sede, alla vascolarizzazione e alle conseguenze di un eventuale sanguinamento. Non fissa intervalli.<span class="grade">IIC</span></p>' +
        '<div class="cite">' + esc(META.sources.A.full) + ' · doi:' + esc(META.sources.A.doi) + '</div></div></div>' +
      '</div>' +
      '<div class="panel"><h2>Da tenere presente</h2><ul class="note-list">' +
        '<li>' + esc(BLOCKS.superficial.note) + '</li>' +
        '<li>L’ecoguida riduce le punture vascolari ed è raccomandata nei pazienti in terapia anticoagulante o antiaggregante, ma <b>non modifica</b> gli intervalli liberi da terapia (ESAIC R35, 1C).</li>' +
        '<li>Su 498 blocchi PECS ecoguidati consecutivi si sono osservati 8 ematomi, 5 dei quali in pazienti sotto antiaggreganti o anticoagulanti: i blocchi di piano fasciale ecoguidati non sono esenti da rischio (ESAIC).</li>' +
        '<li>I blocchi profondi ad alto rischio (plesso lombare, sciatico parasacrale, infraclavicolare) sono controindicati con gli inibitori del P2Y12 e vanno eseguiti con aspirina ad alta dose solo se l’analisi rischio–beneficio resta favorevole (ESAIC).</li>' +
      '</ul></div>';
    stopTick();
    return;
  }

  /* ---------- blocco neurassiale / profondo ---------- */
  $('#panelPt').hidden = false;
  const dose = state.dose;
  const doseObj = d.doses.find(x => x.id === dose);
  const listA = d.deep && d.deep[dose] ? d.deep[dose].A : null;
  const listE = d.deep && d.deep[dose] ? d.deep[dose].E : null;

  const wantsRenal = [listA, listE].some(l => (l || []).some(r => r.when.crclMin !== undefined || r.when.crclMax !== undefined));
  const pt = readPatient();
  const crcl = renderCrCl(pt, wantsRenal);
  $('#panelPt').querySelector('h2').textContent = wantsRenal
    ? 'Paziente — la funzione renale cambia l’intervallo'
    : 'Paziente — non modifica l’intervallo di questo farmaco';

  if (doseObj && doseObj.unavailable) {
    out.innerHTML = '<div class="empty">' + esc(doseObj.unavailable) + '</div>';
    stopTick(); return;
  }

  const ctx = { crcl, age: pt.age };
  const evA = evaluate(listA, ctx);
  const evE = evaluate(listE, ctx);

  const lastVal = $('#last').value;
  const lastDose = lastVal ? new Date(lastVal) : null;
  const now = new Date();

  let head = '', bar = '', gate = '', flag = '', cls = 'is-lab';

  if (evA.missing) {
    head = '<div class="v-state">Manca un dato</div>' +
      '<div class="v-num" style="font-size:30px;letter-spacing:-.02em">Non calcolo</div>' +
      '<div class="v-line">Per ' + esc(d.label) + ' l’intervallo dipende da: <b>' + esc(evA.missing.join(', ')) + '</b>. Preferisco fermarmi piuttosto che darti un numero costruito su un’ipotesi.</div>';
  } else if (evA.absent) {
    head = '<div class="v-state">Non trattato da ASRA</div>' +
      '<div class="v-num" style="font-size:30px;letter-spacing:-.02em">—</div>' +
      '<div class="v-line">Vedi sotto la posizione ESAIC/ESRA.</div>';
  } else {
    const rA = evA.r;
    const st = stateOf(rA, lastDose, now);
    cls = { stop: 'is-stop', lab: 'is-lab', gate: 'is-lab', wait: 'is-wait', clear: 'is-clear', zero: 'is-clear', nodate: 'is-lab', none: 'is-lab' }[st.k];

    if (st.k === 'stop') {
      head = '<div class="v-state">Blocco sconsigliato</div>' +
        '<div class="v-num" style="font-size:30px;letter-spacing:-.02em">Non eseguire</div>' +
        '<div class="v-line">' + esc(rA.text) + '</div>';
      if (rA.escape) gate = '<div class="v-gate"><b>Unica via d’uscita.</b> ' + esc(d.assay || 'Documentare l’assenza di attività anticoagulante residua con il dosaggio appropriato.') + '</div>';
    } else if (st.k === 'lab') {
      head = '<div class="v-state">Serve un valore, non un’attesa</div>' +
        '<div class="v-num" style="font-size:30px;letter-spacing:-.02em">Dosaggio</div>' +
        '<div class="v-line">' + esc(rA.text) + '</div>';
      gate = '<div class="v-gate"><b>Soglia.</b> ' + esc(d.assay || d.gate || '') + '</div>';
    } else if (st.k === 'zero') {
      head = '<div class="v-state">Nessun intervallo richiesto</div>' +
        '<div class="v-num">0<u>h</u></div>' +
        '<div class="v-line">' + esc(rA.text) + '</div>';
    } else if (st.k === 'nodate') {
      const L = label(rA);
      head = '<div class="v-state">Intervallo richiesto</div>' +
        '<div class="v-num">' + esc(L.replace(/\s*(h|giorni?)$/, '')) + '<u>' + (L.indexOf('h') > -1 ? 'h' : 'gg') + '</u></div>' +
        '<div class="v-line">Inserisci l’ora dell’ultima assunzione per sapere quando il blocco diventa eseguibile.</div>';
    } else {
      const need = st.need;
      const pct = Math.max(0, Math.min(100, (st.elapsed / need) * 100));
      const minH = hoursMinOf(rA);
      const tick = minH ? Math.min(100, (minH / need) * 100) : null;

      if (st.k === 'wait') {
        head = '<div class="v-state">Attendere</div>' +
          '<div class="v-num">' + esc(fmtDur(st.remain)) + '</div>' +
          '<div class="v-line">Blocco eseguibile da <b class="mono">' + esc(fmtWhen(st.target)) + '</b>. Intervallo richiesto <b>' + esc(label(rA)) + '</b>, trascorse <b>' + esc(fmtDur(st.elapsed)) + '</b>.</div>';
      } else if (st.k === 'gate') {
        head = '<div class="v-state">Tempo trascorso — manca il valore</div>' +
          '<div class="v-num" style="font-size:30px;letter-spacing:-.02em">Serve il test</div>' +
          '<div class="v-line">Trascorse <b>' + esc(fmtDur(st.elapsed)) + '</b>: l’intervallo di <b>' + esc(label(rA)) + '</b> è coperto. Il tempo però non basta.</div>';
        gate = '<div class="v-gate"><b>Condizione da soddisfare.</b> ' + esc(d.gate || '') + '</div>';
      } else {
        head = '<div class="v-state">Intervallo coperto</div>' +
          '<div class="v-num">' + esc(fmtDur(st.elapsed)) + '</div>' +
          '<div class="v-line">Trascorse dall’ultima somministrazione. L’intervallo richiesto è <b>' + esc(label(rA)) + '</b>, raggiunto <b class="mono">' + esc(fmtWhen(st.target)) + '</b>.</div>';
      }

      bar = '<div class="bar-zone"><div class="bar"><div class="fill" style="width:' + pct.toFixed(1) + '%"></div>' +
        (tick !== null && tick < 100 ? '<div style="position:absolute;top:0;bottom:0;left:' + tick.toFixed(1) + '%;width:2px;background:#fff"></div>' : '') +
        '</div><div class="bar-ends">' +
        '<div>Ultima dose<b>' + esc(fmtWhen(lastDose)) + '</b></div>' +
        '<div>Soglia<b>' + esc(fmtWhen(st.target)) + '</b></div></div>' +
        (tick !== null && tick < 100 ? '<p class="hint" style="margin-top:8px">La tacca segna l’estremo inferiore del range (' + esc(label(rA)) + '). L’app calcola sull’estremo <b>superiore</b>: è la scelta più conservativa, coerente con l’impostazione antiemorragica di ASRA.</p>' : '') +
        '</div>';
    }

    /* divergenza fra le fonti */
    const hA = hoursOf(rA), hE = evE.r ? hoursOf(evE.r) : null;
    if (rA.type === 'against' && evE.r && evE.r.type !== 'against') {
      flag = '<div class="v-flag"><b>Le due fonti divergono, e la divergenza pesa.</b> ASRA sconsiglia il blocco in questa condizione. ESAIC è meno restrittiva: ' +
        (evE.r.type === 'lab'
          ? 'consente la procedura se il dosaggio appropriato rientra nel range normale del laboratorio locale (2C).'
          : 'indica ' + esc(label(evE.r)) + '.') +
        ' La decisione è tua e va motivata in cartella.</div>';
    } else if (evE.r && hA !== null && hE !== null && Math.abs(hA - hE) > 0.5) {
      const longer = hE > hA ? 'ESAIC/ESRA' : 'ASRA';
      const lh = Math.max(hA, hE);
      flag = '<div class="v-flag"><b>Le due fonti divergono.</b> ASRA ' + esc(label(rA)) + ' · ESAIC/ESRA ' + esc(label(evE.r)) + '. ' + esc(longer) +
        ' è più conservativa: applicando il valore più lungo l’intervallo diventa <b>' + esc(fmtDur(lh)) + '</b>' +
        (lastDose && !isNaN(lastDose.getTime()) ? ', cioè dalle <b class="mono">' + esc(fmtWhen(new Date(lastDose.getTime() + lh * 3600e3))) + '</b>' : '') + '.</div>';
    } else if (evE.r && evE.r.type === 'lab' && rA.type !== 'lab') {
      flag = '<div class="v-flag"><b>Le due fonti divergono.</b> Con questa funzione renale ESAIC non fissa un intervallo: chiede il rientro del dosaggio nel range normale del laboratorio locale. ASRA mantiene ' + esc(label(rA)) + '.</div>';
    } else if (evE.r && evE.r.type === 'against' && rA.type !== 'against') {
      flag = '<div class="v-flag"><b>Le due fonti divergono.</b> ESAIC non raccomanda la procedura neurassiale in questa condizione; ASRA indica ' + esc(label(rA)) + '.</div>';
    } else if (evE.absent) {
      flag = '<div class="v-flag">ESAIC/ESRA non include questo farmaco nella ricerca sistematica: il dato viene solo da ASRA.</div>';
    }

    if (rA.ageInferred) {
      flag += '<div class="v-flag"><b>Inferenza dell’app.</b> ASRA distingue “giovane” e “anziano” senza definirli numericamente. Qui la soglia è fissata a <b>75 anni</b>: è una scelta di questa app, non un dato della linea guida. Con ' +
        (pt.age === null ? '—' : pt.age) + ' anni ricadi nella fascia <b>' + (pt.age >= 75 ? 'anziano' : 'giovane') + '</b>. Verifica sul documento.</div>';
    }
  }

  const resume = d.resume && d.resume[dose] ? d.resume[dose].A : null;
  const cath = d.catheter ? d.catheter[dose] : null;
  const extra = d.extra || [];

  out.innerHTML =
    '<div class="verdict ' + cls + '"><div class="v-head">' + head + '</div>' + bar + gate + flag + '</div>' +
    '<div class="guide">' + srcCard('ASRA PM · 5ª ed. 2025', evA, 'A') + srcCard('ESAIC/ESRA · 2022', evE, 'E') + '</div>' +

    '<details class="more"><summary>Dopo il blocco</summary><div class="more-body">' +
      (resume ? '<h3>Ripresa della terapia</h3><p>' + esc(resume.text) + (resume.grade && resume.grade !== '—' ? ' <span class="grade">' + esc(resume.grade) + '</span>' : '') + '</p>' : '') +
      (cath ? '<h3>Catetere in sede</h3><p>' + esc(cath) + '</p>' : '') +
      '<h3>Sorveglianza</h3>' +
      '<p>Vigilanza post-procedurale per qualunque deficit neurologico nuovo o progressivo: lombalgia nuova o ingravescente, ipostenia o parestesie agli arti inferiori, disturbi vescicali o intestinali, durata o estensione del blocco non spiegabili dalla farmacodinamica dell’anestetico locale. Valutazioni regolari da personale addestrato per almeno 24 h dall’intervento, più a lungo nei pazienti ad alto rischio. Un deficit sospetto impone esame neurologico specialistico e imaging immediato (RM come gold standard). Se indicata, la decompressione chirurgica va eseguita entro 6 h (ESAIC R40, 1C/2C).</p>' +
      '<p>Nella serie di Vandermeulen il 13 % dei pazienti con ematoma spinale non presentava alcun fattore di rischio identificabile: le linee guida non eliminano la complicanza, spostano la probabilità.</p>' +
    '</div></details>' +

    (extra.length ? '<details class="more"><summary>Note farmacologiche</summary><div class="more-body"><ul class="note-list">' +
      extra.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div></details>' : '') +

    '<details class="more"><summary>Come legge questa app</summary><div class="more-body">' +
      '<h3>Fonte primaria</h3>' +
      '<p>Il conto alla rovescia usa <b>ASRA PM 5ª ed.</b> Quando ESAIC/ESRA diverge la differenza viene segnalata, ma l’app non sceglie al posto tuo.</p>' +
      '<h3>Metodo delle linee guida</h3>' +
      '<p>Gli intervalli derivano dalla farmacocinetica: ASRA usa <b>2 × t½</b> per le dosi basse (residuo ≈ 25 %) e <b>5 × t½</b> per le dosi alte (residuo 3–6 %), con l’emivita del paziente insufficiente renale quando presente. ESAIC usa 2 × t½ per le basse e 4–5 × t½ per le alte. Nessuna raccomandazione supera il livello di evidenza II: RCT su una complicanza così rara non esistono, e ESAIC classifica <b>tutta</b> la certezza dell’evidenza come GRADE C.</p>' +
      '<h3>Range</h3>' +
      '<p>Quando la linea guida indica un range (es. clopidogrel 5–7 giorni) l’app calcola sull’estremo superiore e segna l’inferiore con una tacca.</p>' +
      '<h3>Classe di dose</h3>' +
      '<p>“Bassa” e “alta” sostituiscono “profilattica” e “terapeutica” dalla 5ª edizione: la stessa dose può essere terapeutica in un paziente e profilattica in un altro. Insufficienza renale, basso peso, età avanzata e inibitori della P-gp possono rendere “alta” una dose nominalmente bassa.</p>' +
      '<h3>Cosa non fa</h3>' +
      '<p>Non gestisce terapie combinate, emergenze né il paziente pediatrico. Per l’embricazione c’è la scheda dedicata. Non conosce il rischio trombotico del tuo paziente, che è l’altra metà della decisione. In gravidanza ASRA suggerisce di applicare le stesse raccomandazioni della paziente non gravida (IIC), con possibili eccezioni nella partoriente ad alto rischio trombotico che necessiti di un intervento urgente.</p>' +
    '</div></details>';

  startTick();
}


/* ============================================================
   8. Embricazione — stratificazione del rischio (ASRA Tab. 3)
   ============================================================ */
var RANK = { low: 1, moderate: 2, high: 3 };

function assessRisk(ind, v) {
  var hits = [], gap = null;
  var add = function (level, text) { hits.push({ level: level, text: text }); };

  if (ind === 'valve') {
    if (v.vstroke) add('high', 'Ictus o TIA negli ultimi 3 mesi');
    if (v.vtype === 'cage') add('high', 'Protesi caged ball o tilting disc');
    if (v.vtype === 'mvr') add(v.vrf ? 'high' : 'moderate', 'Protesi mitralica meccanica ' + (v.vrf ? 'con' : 'senza') + ' fattori di rischio maggiori per ictus');
    if (v.vtype === 'avr') add(v.vrf ? 'moderate' : 'low', 'Protesi aortica bileaflet ' + (v.vrf ? 'con' : 'senza') + ' fattori di rischio maggiori per ictus');
  }

  if (ind === 'af') {
    var s = v.chads;
    if (s === null || s === undefined || s === '') return { missing: 'il punteggio CHA₂DS₂-VASc' };
    if (v.astroke) add('high', 'Ictus o TIA negli ultimi 3 mesi');
    if (v.arheum) add('high', 'Cardiopatia valvolare reumatica');
    if (s >= 7) add('high', 'CHA₂DS₂-VASc ' + s + ' (≥ 7)');
    else if (s >= 5) add('moderate', 'CHA₂DS₂-VASc ' + s + ' (5–6)');
    else if (s >= 1 && !v.aprior) add('low', 'CHA₂DS₂-VASc ' + s + ' (1–4), senza pregresso ictus o TIA');
    else if (s >= 1 && v.aprior) gap = 'La Tabella 3 colloca nel rischio basso i punteggi CHA₂DS₂-VASc 1–4 solo in assenza di pregresso ictus o TIA. Con un pregresso ictus/TIA e punteggio ' + s + ' il paziente non ricade in nessuna delle tre fasce definite. Non lo classifico.';
    else gap = 'La Tabella 3 non contempla un CHA₂DS₂-VASc di 0: la fascia bassa parte da 1. Non lo classifico.';
  }

  if (ind === 'vte') {
    if (v.when === 'm1') add('high', 'TEV nell’ultimo mese');
    if (v.when === 'm3') add('high', 'TEV negli ultimi 3 mesi');
    if (v.when === 'm12') add('moderate', 'TEV fra 3 e 12 mesi fa');
    if (v.when === 'old') add('low', 'TEV da oltre 12 mesi');
    if (v.thromb === 'severe') add('high', 'Trombofilia severa');
    if (v.thromb === 'mild') add('moderate', 'Trombofilia non severa');
    if (v.apl) add('high', 'Anticorpi antifosfolipidi');
    if (v.cancer === 'high') add('high', 'Neoplasia attiva ad alto rischio di TEV');
    if (v.cancer === 'recent') add('moderate', 'Neoplasia attiva o anamnesi recente');
    if (v.recur) add('moderate', 'TEV ricorrente');
  }

  if (gap) return { gap: gap, hits: hits };
  if (!hits.length) return { missing: 'i dati dell’indicazione' };

  var level = hits.reduce(function (m, h) { return RANK[h.level] > RANK[m] ? h.level : m; }, 'low');
  return { level: level, hits: hits };
}

/* decisione sul bridging: regola generica ACCP + regola indicazione-specifica ASRA */
function bridgeDecision(ind, v, level) {
  var generic = level === 'high' ? 'yes' : 'no';
  var specific = null, specificText = null;

  if (ind === 'valve') {
    if (v.vtype === 'avr' && !v.vrf && !v.vstroke) { specific = 'no'; specificText = BRIDGE.perIndication.valve.avoid; }
    else { specific = 'yes'; specificText = BRIDGE.perIndication.valve.reasonable; }
  }
  if (ind === 'vte') {
    if (v.when === 'm1' || v.when === 'm3' || v.cancer !== 'no' || v.thromb === 'severe') {
      specific = 'consider'; specificText = BRIDGE.perIndication.vte.consider;
    } else { specific = 'no'; }
  }
  return { generic: generic, specific: specific, specificText: specificText };
}

/* ============================================================
   9. Embricazione — costruzione dei controlli
   ============================================================ */
function buildInd() {
  var box = $('#segInd');
  box.innerHTML = '';
  Object.keys(BRIDGE.indications).forEach(function (k, i) {
    var d = el('div');
    d.innerHTML = '<input type="radio" name="ind" id="ind-' + k + '" value="' + k + '" ' + (state.ind === k ? 'checked' : '') + '>' +
      '<label for="ind-' + k + '">' + BRIDGE.indications[k].label + '</label>';
    box.appendChild(d);
  });
  box.onchange = function (e) { state.ind = e.target.value; state.iv = {}; buildIndFields(); render(); };
  buildIndFields();
}

function buildIndFields() {
  var box = $('#indFields');
  box.innerHTML = '';
  BRIDGE.indications[state.ind].fields.forEach(function (f) {
    var hint = f.hintKey ? BRIDGE[f.hintKey] : f.hint;
    var w = el('div');
    if (f.type === 'check') {
      w.className = 'chk';
      w.innerHTML = '<input type="checkbox" id="iv-' + f.id + '" ' + (state.iv[f.id] ? 'checked' : '') + '>' +
        '<div><label for="iv-' + f.id + '">' + esc(f.label) + '</label>' +
        (hint ? '<p class="hint">' + esc(hint) + '</p>' : '') + '</div>';
    } else if (f.type === 'select') {
      w.className = 'field';
      w.innerHTML = '<label for="iv-' + f.id + '">' + esc(f.label) + '</label><select id="iv-' + f.id + '">' +
        f.options.map(function (o) { return '<option value="' + o[0] + '" ' + (state.iv[f.id] === o[0] ? 'selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') +
        '</select>' + (hint ? '<p class="hint">' + esc(hint) + '</p>' : '');
    } else {
      w.className = 'field';
      w.innerHTML = '<label for="iv-' + f.id + '">' + esc(f.label) + '</label>' +
        '<input type="number" id="iv-' + f.id + '" min="' + f.min + '" max="' + f.max + '" inputmode="numeric" placeholder="—" value="' + (state.iv[f.id] !== undefined && state.iv[f.id] !== null ? state.iv[f.id] : '') + '">' +
        (hint ? '<p class="hint">' + esc(hint) + '</p>' : '');
    }
    box.appendChild(w);
    var input = w.querySelector('#iv-' + f.id);
    if (f.type === 'select' && state.iv[f.id] === undefined) state.iv[f.id] = f.options[0][0];
    input.addEventListener(f.type === 'check' ? 'change' : 'input', function () {
      state.iv[f.id] = f.type === 'check' ? input.checked
        : f.type === 'number' ? (input.value === '' ? null : parseInt(input.value, 10))
        : input.value;
      render();
    });
  });
}

/* ============================================================
   10. Embricazione — render
   ============================================================ */
var DAYMS = 86400000;
function atHour(d, h) { var x = new Date(d.getTime()); x.setHours(h, 0, 0, 0); return x; }

function renderVka() {
  var out = $('#out');
  var v = state.iv, ind = state.ind;
  var res = assessRisk(ind, v);
  var pv = $('#procDate').value;
  var proc = pv ? new Date(pv) : null;
  if (proc && isNaN(proc.getTime())) proc = null;
  var pt = readPatient();
  var crcl = renderCrCl(pt, true);
  $('#panelPt').hidden = false;
  $('#panelPt').querySelector('h2').textContent = 'Paziente — serve il peso per l’EBPM e la ClCr per il prerequisito';

  /* --- dato mancante / non classificabile --- */
  if (res.missing || res.gap) {
    out.innerHTML =
      '<div class="verdict is-lab"><div class="v-head">' +
        '<div class="v-state">' + (res.gap ? 'Fuori dalla tabella' : 'Manca un dato') + '</div>' +
        '<div class="v-num" style="font-size:30px;letter-spacing:-.02em">' + (res.gap ? 'Non classifico' : 'Non calcolo') + '</div>' +
        '<div class="v-line">' + esc(res.gap || ('Inserisci ' + res.missing + ' per stratificare il rischio.')) + '</div>' +
      '</div>' + (res.gap ? '<div class="v-gate"><b>Cosa fare.</b> La stratificazione della Tabella 3 è dichiarata dagli autori come punto di partenza empirico, da combinare con il giudizio clinico. Qui il giudizio clinico è l’unica cosa che resta: valuta il caso con il cardiologo o l’ematologo.</div>' : '') +
      '</div>';
    stopTick(); return;
  }

  var level = res.level;
  var dec = bridgeDecision(ind, v, level);
  var bridging = dec.specific || dec.generic;
  var cls = level === 'high' ? 'is-stop' : level === 'moderate' ? 'is-wait' : 'is-clear';

  /* --- verdetto --- */
  var head =
    '<div class="v-state">Rischio tromboembolico ' + esc(BRIDGE.levels[level].label.toLowerCase()) + '</div>' +
    '<div class="v-num" style="font-size:30px;letter-spacing:-.02em">' +
      (bridging === 'no' ? 'Non embricare' : bridging === 'consider' ? 'Valuta il ponte' : 'Ponte indicato') + '</div>' +
    '<div class="v-line">' + esc(BRIDGE.levels[level].def) + '.' +
    '<ul class="why">' + res.hits.map(function (h) {
      return '<li>' + esc(h.text) + ' <span class="tl-tag">' + esc(BRIDGE.levels[h.level].label) + '</span></li>';
    }).join('') + '</ul></div>';

  /* --- divergenza fra regola generica ACCP e regola indicazione-specifica ASRA.
         Confronto la DIREZIONE (embrico / non embrico), non l'etichetta:
         "si può usare" e "si può considerare" concordano. --- */
  var perm = function (x) { return x === 'yes' || x === 'consider'; };
  var flag = '';
  if (dec.specific && perm(dec.specific) !== perm(dec.generic)) {
    var what = ind === 'valve' ? 'le protesi valvolari' : 'il TEV';
    if (!perm(dec.generic) && perm(dec.specific)) {
      flag = '<div class="v-flag"><b>Due regole ASRA, due risposte.</b> La regola generica — che riprende ACCP — embrica <b>solo</b> nel rischio alto, e qui il rischio è ' +
        esc(BRIDGE.levels[level].label.toLowerCase()) + ': non embricherebbe. Il testo specifico per ' + what +
        ' è più permissivo e ' + (dec.specific === 'yes' ? 'considera il bridging ragionevole' : 'lo fa considerare') +
        '. L’app segue la regola specifica perché è più circostanziata, ma la divergenza è reale ed è nello stesso documento.</div>';
    } else {
      flag = '<div class="v-flag"><b>Due regole ASRA, due risposte.</b> La regola generica classifica questo paziente ad alto rischio, dove il bridging <b>può essere usato</b>. Il testo specifico per ' + what +
        ' però elenca condizioni precise per il ponte, e nessuna è soddisfatta qui: il rischio alto deriva da un criterio che quel testo non menziona. ' +
        'L’app segue la regola specifica, ma la contraddizione è reale ed è nello stesso documento: valuta il caso.</div>';
    }
  }

  /* --- timeline --- */
  var tl = '';
  if (bridging === 'no') {
    tl = '<div class="tl">' +
      step(proc ? new Date(proc.getTime() - 5 * DAYMS) : null, 'G−5', 'Ultima dose di warfarin', 'Sospendere 5 giorni prima della data scelta.', true) +
      step(null, 'INR', 'Controllo dell’INR', 'Misurato e normalizzato secondo il range del laboratorio locale prima della puntura.', false, true) +
      step(proc, 'G 0', 'Blocco', 'Nessuna eparina di ponte, né prima né dopo. Nell’intervallo periprocedurale è indicata un’adeguata tromboprofilassi per TVP.', true) +
      '</div>' +
      '<div class="v-gate"><b>Perché no.</b> ' + esc(BRIDGE.protocol.accp) + '</div>';
  } else {
    var g5 = proc ? new Date(proc.getTime() - 5 * DAYMS) : null;
    var lastL = proc ? atHour(new Date(proc.getTime() - DAYMS), 8) : null;
    var gapH = proc && lastL ? (proc - lastL) / 3600e3 : null;
    var dose = pt.weight ? (pt.weight * 1).toFixed(0) + ' mg ×2/die (1 mg/kg × ' + pt.weight + ' kg)' : null;

    tl = '<div class="tl">' +
      step(g5, 'G−5', 'Ultima dose di warfarin', 'Scegliere prima la data della procedura, poi sospendere il warfarin 5 giorni prima.', true) +
      step(null, 'INR-guidato', 'Inizio EBPM', 'L’enoxaparina si inizia <b>quando l’INR è sceso sotto il limite inferiore del range target</b>. Non è un giorno fisso del calendario: l’app non lo inventa. ' + (dose ? 'Dose: <b>' + esc(dose) + '</b>.' : '<b>Inserisci il peso</b> per la dose.'), false, true) +
      step(lastL, 'G−1', 'Ultima dose di EBPM', 'La mattina del giorno precedente la procedura.', true) +
      step(proc, 'G 0', 'Blocco', 'INR misurato e normalizzato. Vale anche l’intervallo dell’EBPM a dose alta: almeno 24 h.', true) +
      '</div>';

    var pre = [];
    if (crcl !== null && crcl < 30) pre.push('<b>ClCr ' + crcl.toFixed(0) + ' mL/min: sotto la soglia di 30.</b> ASRA indica di usare in alternativa ENF endovena.');
    if (pt.weight === null) pre.push('Serve il peso per la dose di enoxaparina.');
    tl += '<div class="v-gate"><b>Prerequisiti EBPM.</b> ' + esc(BRIDGE.protocol.prereq) +
      (pre.length ? '<br><br>' + pre.join('<br>') : '') + '</div>';

    if (gapH !== null && gapH < 24) {
      tl += '<div class="v-flag"><b>Le due regole ASRA si scontrano sull’orologio.</b> Ultima EBPM la mattina del giorno prima (assumo le 08:00) e procedura alle ' +
        esc(fmtWhen(proc).split('· ')[1]) + ' danno <b>' + esc(fmtDur(gapH)) + '</b> di intervallo: sotto le <b>24 h</b> richieste per l’EBPM a dose alta. Anticipa l’ultima dose o sposta la procedura. ' +
        '<br><br><b>Inferenza dell’app:</b> ASRA scrive “la mattina”, senza un’ora. Ho assunto le 08:00.</div>';
    } else if (gapH !== null) {
      tl += '<div class="v-gate" style="background:var(--clear-bg);border-left-color:var(--clear)"><b style="color:var(--clear)">Le due regole sono coerenti.</b> Ultima EBPM la mattina del giorno prima (assumo le 08:00) → <b>' +
        esc(fmtDur(gapH)) + '</b> fino alla procedura: le 24 h richieste per l’EBPM a dose alta sono coperte. <br><br><b>Inferenza dell’app:</b> ASRA scrive “la mattina”, senza un’ora. Ho assunto le 08:00.</div>';
    }
  }

  out.innerHTML =
    '<div class="verdict ' + cls + '"><div class="v-head">' + head + '</div>' + tl + flag + '</div>' +

    '<div class="guide">' +
      '<div class="src"><div class="src-head"><span class="src-name">ASRA PM · 5ª ed., Tab. 3</span>' +
      '<span class="src-val">rischio ' + esc(BRIDGE.levels[level].label.toLowerCase()) + '</span></div><div class="src-body">' +
      '<p>' + esc(BRIDGE.protocol.accp) + (dec.specificText ? ' ' + esc(dec.specificText) : '') + '</p>' +
      '<div class="cite">' + esc(META.sources.A.full) + ' · doi:' + esc(META.sources.A.doi) + '<br>Tab. 3 adattata da Douketis et al.</div></div></div>' +
      (ind === 'valve' || ind === 'af' ? '<div class="src"><div class="src-head"><span class="src-name">Fattori di rischio maggiori per ictus</span><span class="src-val">nota † Tab. 3</span></div>' +
        '<div class="src-body"><p>' + esc(BRIDGE.strokeRF) + '</p></div></div>' : '') +
      (ind === 'vte' ? '<div class="src"><div class="src-head"><span class="src-name">Neoplasia ad alto rischio di TEV</span><span class="src-val">nota ‡ Tab. 3</span></div>' +
        '<div class="src-body"><p>' + esc(BRIDGE.cancerHigh) + '</p></div></div>' : '') +
    '</div>' +

    '<details class="more" open><summary>Fase post-operatoria — qui le fonti si contraddicono</summary><div class="more-body">' +
      '<h3>ASRA <span class="grade">' + esc(BRIDGE.post.asra.grade) + '</span></h3>' +
      '<p>' + esc(BRIDGE.post.asra.restart) + '</p><p>' + esc(BRIDGE.post.asra.catheter) + '</p>' +
      '<h3>ESAIC/ESRA <span class="grade">' + esc(BRIDGE.post.esaic.grade) + '</span></h3>' +
      '<p>' + esc(BRIDGE.post.esaic.text) + '</p>' +
      '<p style="font-family:var(--mono);font-size:11px;color:var(--ink-3)">' + esc(BRIDGE.post.esaic.rec) + '</p>' +
      '<h3>Ripresa dell’EBPM terapeutica</h3><p>' + esc(BRIDGE.post.lmwhResume) + '</p>' +
    '</div></details>' +

    '<div class="diverge"><b>La contraddizione, in chiaro.</b> ' + esc(BRIDGE.post.divergence) + '</div>' +

    '<div class="v-flag" style="border-radius:var(--r);border:1px solid var(--wait);border-left-width:3px;margin-bottom:12px"><b>Un buco nelle fonti.</b> ' + esc(BRIDGE.post.gap) + '</div>' +

    '<details class="more"><summary>Cosa questo modulo non fa</summary><div class="more-body">' +
      '<p>' + esc(BRIDGE.scope) + '</p>' +
      '<h3>La tabella è un punto di partenza, non un verdetto</h3>' +
      '<p>Gli autori di ASRA dichiarano la Tabella 3 come stratificazione <b>empirica</b>, da combinare con il giudizio clinico che incorpora i fattori individuali del paziente e quelli legati alla chirurgia. L’app calcola la fascia; non conosce il rischio emorragico dell’intervento, che è l’altra metà della decisione.</p>' +
      '<h3>Il bridging non è neutro</h3>' +
      '<p>ASRA registra che l’entusiasmo per il bridging si è raffreddato: il rischio tromboembolico non è sempre migliorato, mentre i tassi di sanguinamento perioperatorio sono aumentati. Per questo il default di questo modulo è <b>non embricare</b>, e il ponte compare solo quando le fonti lo sostengono.</p>' +
    '</div></details>';

  stopTick();
}

function step(when, tag, title, desc, key, soft) {
  return '<div class="tl-step' + (key ? ' key' : '') + (soft ? ' soft' : '') + '"><div class="tl-dot"></div>' +
    '<div class="tl-when">' + esc(tag) + (when ? ' · ' + esc(fmtWhen(when)) : '') + '</div>' +
    '<div class="tl-t">' + esc(title) + '</div><div class="tl-d">' + desc + '</div></div>';
}


/* ============================================================
   10b. Ponte antiaggregante — ESAIC R17/R20 + farmacologia ASRA
   ============================================================ */
function buildMode() {
  var box = $('#segMode');
  box.innerHTML =
    '<div><input type="radio" name="bmode" id="bm-vka" value="vka" checked>' +
    '<label for="bm-vka">Anticoagulante orale<span class="s">AVK → EBPM, prima del blocco</span></label></div>' +
    '<div><input type="radio" name="bmode" id="bm-dapt" value="dapt">' +
    '<label for="bm-dapt">Doppia antiaggregazione<span class="s">catetere in sede → tirofiban / cangrelor</span></label></div>';
  box.onchange = function (e) {
    state.bmode = e.target.value;
    $('#modeVka').hidden = state.bmode !== 'vka';
    $('#modeDapt').hidden = state.bmode !== 'dapt';
    render();
  };
}

function buildDapt() {
  var D = BRIDGE.dapt;
  var p = $('#segP2y'); p.innerHTML = '';
  Object.keys(D.p2y12).forEach(function (k) {
    var d = el('div');
    d.innerHTML = '<input type="radio" name="p2y" id="p2-' + k + '" value="' + k + '" ' + (state.p2y === k ? 'checked' : '') + '>' +
      '<label for="p2-' + k + '">' + esc(D.p2y12[k].label) + '</label>';
    p.appendChild(d);
  });
  p.onchange = function (e) { state.p2y = e.target.value; render(); };

  var g = $('#segAgent'); g.innerHTML = '';
  Object.keys(D.agents).forEach(function (k) {
    var d = el('div');
    d.innerHTML = '<input type="radio" name="agent" id="ag-' + k + '" value="' + k + '" ' + (state.agent === k ? 'checked' : '') + '>' +
      '<label for="ag-' + k + '">' + esc(D.agents[k].label) + '<span class="s">stop ' + D.agents[k].stop + ' h prima</span></label>';
    g.appendChild(d);
  });
  g.onchange = function (e) { state.agent = e.target.value; render(); };

  var s = $('#selAc'); s.innerHTML = '';
  Object.keys(D.anticoag).forEach(function (k) {
    var o = el('option'); o.value = k; o.textContent = D.anticoag[k].label; s.appendChild(o);
  });
  s.value = state.ac;
  s.onchange = function () { state.ac = s.value; render(); };
  $('#chkLoad').onchange = function () { state.load = $('#chkLoad').checked; render(); };
}

function renderDapt() {
  var D = BRIDGE.dapt, out = $('#out');
  $('#panelPt').hidden = true;
  var rv = $('#remDate').value;
  var rem = rv ? new Date(rv) : null;
  if (rem && isNaN(rem.getTime())) rem = null;

  /* --- caso a sé: dose di carico --- */
  if (state.load) {
    out.innerHTML =
      '<div class="verdict is-clear"><div class="v-head">' +
        '<div class="v-state">Finestra aperta adesso</div>' +
        '<div class="v-num" style="font-size:30px;letter-spacing:-.02em">Rimuovi subito</div>' +
        '<div class="v-line">' + esc(D.loading) + ' Nessun ponte: la finestra è farmacocinetica e si chiude da sola.</div>' +
      '</div>' +
      '<div class="v-gate"><b>Il conto alla rovescia è già partito.</b> Il vantaggio esiste solo finché il clopidogrel non ha raggiunto il pieno effetto. ESAIC non quantifica questa finestra e l’app non la inventa: ASRA colloca lo steady state a 2–15 h con un carico di 300–600 mg. Se l’occasione è passata, togli la spunta e usa il ponte.</div></div>' +
      srcDapt(D) + daptTail(D);
    stopTick(); return;
  }

  var ag = D.agents[state.agent], acK = state.ac, ac = D.anticoag[acK];
  var events = [{ h: ag.stop, t: 'Stop ' + ag.label, d: ag.text, key: true }];
  if (ac.stop) events.push({ h: ac.stop, t: 'Stop ' + ac.label, d: ac.text, key: false });
  events.sort(function (x, y) { return y.h - x.h; });
  var lead = events[0].h;

  var tl = '<div class="tl">' +
    '<div class="tl-step soft"><div class="tl-dot"></div><div class="tl-when">Per tutto il ponte</div>' +
    '<div class="tl-t">Aspirina 100 mg</div><div class="tl-d">' + esc(D.aspirin) + '</div></div>' +
    events.map(function (e) {
      return step(rem ? new Date(rem.getTime() - e.h * 3600e3) : null, '−' + e.h + ' h', e.t, esc(e.d), e.key);
    }).join('') +
    step(rem, 'Rimozione', 'Rimozione del catetere', 'Monitoraggio neurologico dopo la rimozione. ' + esc(D.monitor), true) +
    step(rem, 'Dopo', 'Ripresa dell’antiaggregante orale', esc(D.next) + ' ' + esc(D.nextDose), false, true) +
    '</div>';

  /* interazione recettoriale con il cangrelor */
  var flag = '';
  if (state.agent === 'cangrelor') {
    var blocked = D.p2y12[state.p2y].blockedByCangrelor;
    flag = '<div class="' + (blocked ? 'v-flag' : 'v-gate') + '"><b>' + esc(D.p2y12[state.p2y].label) + ' + cangrelor: attenzione al recettore.</b> ' +
      (blocked ? D.cangrelorInteraction.blocked : D.cangrelorInteraction.ok) +
      '<br><br>Qui le due fonti si incastrano bene: il cangrelor si ferma ' + ag.stop + ' h prima della rimozione (ESAIC) e ' +
      (blocked
        ? 'il ' + esc(D.p2y12[state.p2y].label.toLowerCase()) + ' va dato subito dopo la sospensione (ASRA) — ma ESAIC vuole la dose successiva solo <b>dopo</b> la rimozione. Le due si conciliano dando il ' + esc(D.p2y12[state.p2y].label.toLowerCase()) + ' <b>al momento della rimozione</b>' + (rem ? ', cioè alle <b class="mono">' + esc(fmtWhen(rem)) + '</b>' : '') + ': è la prima occasione che soddisfa entrambe.'
        : 'il ticagrelor può essere ripreso già durante l’infusione (ASRA), ma ESAIC vuole la dose successiva solo dopo la rimozione. Vale il vincolo più restrittivo: dopo la rimozione.') +
      '</div>';
  }
  flag += '<div class="v-gate">' + esc(ag.cross) + '</div>';

  out.innerHTML =
    '<div class="verdict is-wait"><div class="v-head">' +
      '<div class="v-state">Ponte antiaggregante</div>' +
      '<div class="v-num">' + esc(fmtDur(lead)) + '<u>di preavviso</u></div>' +
      '<div class="v-line">È l’anticipo con cui devi iniziare a fermare le cose per arrivare alla rimozione' +
      (rem ? ' delle <b class="mono">' + esc(fmtWhen(rem)) + '</b>' : '') + '. Lo detta ' + esc(events[0].t.replace('Stop ', '')) + '.' +
      (rem ? ' Prima azione: <b class="mono">' + esc(fmtWhen(new Date(rem.getTime() - lead * 3600e3))) + '</b>.' : ' Inserisci l’ora della rimozione per gli orari.') +
      '</div></div>' + tl + flag + '</div>' + srcDapt(D) + daptTail(D);
  stopTick();
}

function srcDapt(D) {
  return '<div class="guide">' +
    '<div class="src"><div class="src-head"><span class="src-name">ESAIC/ESRA · R20</span><span class="src-val">2C</span></div>' +
    '<div class="src-body"><p>' + esc(D.strategy) + '</p><p style="margin-top:8px">' + esc(D.interdisc) + '</p>' +
    '<div class="cite">' + esc(META.sources.E.full) + ' · doi:' + esc(META.sources.E.doi) + '</div></div></div>' +
    '<div class="src"><div class="src-head"><span class="src-name">ESAIC/ESRA · R17</span><span class="src-val">2C</span></div>' +
    '<div class="src-body"><p>' + esc(D.next) + '</p></div></div>' +
    '</div>';
}

function daptTail(D) {
  return '<div class="v-flag" style="border-radius:var(--r);border:1px solid var(--wait);border-left-width:3px;margin-bottom:12px">' +
    '<b>Tutto 2C.</b> ' + esc(D.gap) + '</div>' +
    '<details class="more"><summary>Lo scenario</summary><div class="more-body">' +
    '<p>' + esc(D.scenario) + '</p>' +
    '<h3>Ripresa del cangrelor</h3><p>' + esc(D.cangrelorInteraction.restart) + '</p>' +
    '<h3>Blocchi profondi ad alto rischio</h3><p>I blocchi di plesso lombare, sciatico parasacrale e infraclavicolare sono controindicati con gli inibitori del P2Y12. Con aspirina ad alta dose vanno eseguiti solo se l’analisi rischio–beneficio resta favorevole. [ESAIC]</p>' +
    '<h3>Catetere in sede sotto altri parenterali</h3><p>Per inibitori diretti della trombina parenterali, prostaglandine o inibitori GP IIb/IIIa a indicazione urgente con catetere in sede, ESAIC raccomanda gestione interdisciplinare, dosaggi di laboratorio e monitoraggio neurologico. Il catetere può essere rimosso dopo aver sospeso i farmaci a breve durata d’azione per 4–5 emivite (per esempio argatroban 4 h, prostaciclina 1 h). [E, R21, 2C]</p>' +
    '</div></details>';
}

function renderBridge() {
  if (state.bmode === 'dapt') renderDapt(); else renderVka();
}

/* ============================================================
   11. Dispatcher
   ============================================================ */
function render() {
  if (state.view === 'bridge') renderBridge(); else renderInterval();
}

/* ============================================================
   6. Ticker
   ============================================================ */
function stopTick() { if (state.tick) { clearInterval(state.tick); state.tick = null; } }
function startTick() { stopTick(); state.tick = setInterval(render, 30000); }

/* ============================================================
   7. Avvio
   ============================================================ */
if (typeof document !== 'undefined' && document.querySelector('#segBlock')) {
  buildBlocks(); buildDrugs(); buildDoses(); buildInd(); buildMode(); buildDapt();

  $('#tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    state.view = b.dataset.view;
    Array.prototype.forEach.call($('#tabs').children, function (x) {
      var on = x.dataset.view === state.view;
      x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('#viewInterval').hidden = state.view !== 'interval';
    $('#viewBridge').hidden = state.view !== 'bridge';
    render();
  });
  $('#procDate').addEventListener('input', render);
  $('#remDate').addEventListener('input', render);
  ['#age', '#weight', '#height', '#cr', '#last'].forEach(i => $(i).addEventListener('input', render));
  $('#crUnit').addEventListener('change', render);
  $('#segSex').addEventListener('change', render);

  $('#ver').textContent = 'dati v' + META.version;
  $('#colophon').innerHTML =
    'Intervallo v' + META.version + ' · dati aggiornati al ' + META.built + '<br>' +
    esc(META.sources.A.full) + ' · doi:' + esc(META.sources.A.doi) + '<br>' +
    esc(META.sources.E.full) + ' · doi:' + esc(META.sources.E.doi) + '<br>' +
    'Nessun testo delle linee guida è riprodotto verbatim: i contenuti sono parafrasi in italiano.';

  render();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
}

/* Motore esposto per i test (node test.cjs) */
globalThis.INTERVALLO_ENGINE = { evaluate, label, hoursOf, computeCrCl, ibwDevine, fmtDur, assessRisk, bridgeDecision };

})();
