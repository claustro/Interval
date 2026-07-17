(function () {
'use strict';

var R = globalThis.INTERVALLO_RULES;
if (!R) { console.error('rules.js non caricato: controlla l\'ordine dei tag <script> in index.html'); return; }
var META = R.META, DRUGS = R.DRUGS, BLOCKS = R.BLOCKS,
    SUPERFICIAL_CLASS = R.SUPERFICIAL_CLASS, SUPERFICIAL_ESAIC = R.SUPERFICIAL_ESAIC;

const $ = s => document.querySelector(s);
const el = t => document.createElement(t);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const state = { block: 'deep', drug: DRUGS[0].id, dose: null, tick: null };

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

function render() {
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
      '<p>Non gestisce bridging, terapie combinate, emergenze né il paziente pediatrico. Non conosce il rischio trombotico del tuo paziente, che è l’altra metà della decisione. In gravidanza ASRA suggerisce di applicare le stesse raccomandazioni della paziente non gravida (IIC), con possibili eccezioni nella partoriente ad alto rischio trombotico che necessiti di un intervento urgente.</p>' +
    '</div></details>';

  startTick();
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
  buildBlocks(); buildDrugs(); buildDoses();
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
globalThis.INTERVALLO_ENGINE = { evaluate, label, hoursOf, computeCrCl, ibwDevine, fmtDur };

})();
