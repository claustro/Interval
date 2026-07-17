/* ============================================================
   rules.js — dati delle linee guida, separati dalla UI.
   Fonti codificate:
   [A] Kopp SL, Vandermeulen E, McBane RD, Perlas A, Leffert L, Horlocker T.
       Regional anesthesia in the patient receiving antithrombotic or
       thrombolytic therapy: ASRA PM Evidence-Based Guidelines (5th ed).
       Reg Anesth Pain Med 2025. doi:10.1136/rapm-2024-105766
   [E] Kietaibl S, Ferrandis R, Godier A, et al. Regional anaesthesia in
       patients on antithrombotic drugs. Joint ESAIC/ESRA guidelines.
       Eur J Anaesthesiol 2022;39:100-132. doi:10.1097/EJA.0000000000001600

   NOTA: nessun testo delle linee guida e' riprodotto verbatim.
   I contenuti testuali sono parafrasi in italiano; i valori numerici,
   le soglie e i gradi di raccomandazione sono dati fattuali.
   ============================================================ */

const META = {
  version: '1.0.1',
  built: '2026-07-17',
  sources: {
    A: {
      short: 'ASRA PM, 5ª ed.',
      full: 'Kopp SL et al. Reg Anesth Pain Med 2025;0:1–29',
      doi: '10.1136/rapm-2024-105766',
      note: 'Pubblicata online il 29/01/2025 (con correction notice). Supera la 4ª ed. 2018.'
    },
    E: {
      short: 'ESAIC/ESRA',
      full: 'Kietaibl S et al. Eur J Anaesthesiol 2022;39:100–132',
      doi: '10.1097/EJA.0000000000001600',
      note: 'Linee guida europee congiunte, 2022.'
    }
  }
};

/* ------------------------------------------------------------
   TIPI DI RISULTATO
   hours   : intervallo fisso in ore
   days    : intervallo fisso in giorni
   range   : intervallo min–max (unit: 'h' | 'd')
   lab     : nessun intervallo fisso, serve un valore di laboratorio
   against : blocco sconsigliato (con eventuale via d'uscita)
   zero    : nessun intervallo richiesto
   ------------------------------------------------------------ */

const T = {
  h: (v, o = {}) => ({ type: 'hours', value: v, ...o }),
  d: (v, o = {}) => ({ type: 'days', value: v, ...o }),
  range: (a, b, unit, o = {}) => ({ type: 'range', min: a, max: b, unit, ...o }),
  lab: (o = {}) => ({ type: 'lab', ...o }),
  against: (o = {}) => ({ type: 'against', ...o }),
  zero: (o = {}) => ({ type: 'zero', ...o })
};

/* `when` : condizioni valutate in ordine, la prima che matcha vince.
   crclMin = ClCr >= n ; crclMax = ClCr < n ; ageMin = eta >= n */

const DRUGS = [

  /* ===================== DOAC — anti-Xa diretti ===================== */
  {
    id: 'apixaban',
    label: 'Apixaban',
    brand: 'Eliquis',
    group: 'DOAC — inibitore diretto del fattore Xa',
    renal: 'optional',
    assay: 'Livello plasmatico di apixaban < 30 ng/mL, oppure attività anti-Xa ≤ 0,1 UI/mL.',
    doses: [
      { id: 'low', label: 'Dose bassa', hint: '2,5 mg ×2/die — profilassi TVP dopo PTA/PTG; riduzione del rischio di recidiva di TVP/EP dopo terapia iniziale.' },
      { id: 'high', label: 'Dose alta', hint: '5 mg ×2/die (FANV) · 10 mg ×2/die ×7 gg poi 5 mg ×2/die (trattamento TVP/EP) · 2,5 mg ×2/die se ≥2 fra: età ≥80, peso <60 kg, creatinina ≥1,5 mg/dL.' }
    ],
    deep: {
      low: {
        A: [{ when: {}, r: T.h(36, { grade: 'IIC', text: 'Sospendere la dose bassa di apixaban almeno 36 h prima del blocco neurassiale o profondo. Se l’intervallo è < 36 h, valutare il dosaggio plasmatico o l’attività anti-Xa.' }) }],
        E: [{ when: {}, r: T.h(36, { grade: '1C', text: 'Ultima assunzione almeno 36 h prima della procedura neurassiale.' }) }]
      },
      high: {
        A: [{ when: {}, r: T.h(72, { grade: 'IIC', text: 'Sospendere la dose alta di apixaban almeno 72 h prima del blocco neurassiale o profondo. Se l’intervallo è < 72 h, valutare il dosaggio plasmatico o l’attività anti-Xa. Nessun aggiustamento per funzione renale previsto da ASRA per l’apixaban.' }) }],
        E: [
          { when: { crclMax: 30 }, r: T.lab({ grade: '2C', text: 'Con ClCr < 30 mL/min la procedura può essere eseguita se il dosaggio di laboratorio appropriato rientra nel range normale del laboratorio locale.' }) },
          { when: {}, r: T.h(72, { grade: '1C', text: 'Ultima assunzione almeno 72 h prima della procedura neurassiale.' }) }
        ]
      }
    },
    resume: {
      low: { A: { text: 'Puntura o rimozione del catetere almeno 6 h prima della prima dose postoperatoria.', grade: 'IIC' } },
      high: { A: { text: 'Puntura o rimozione del catetere almeno 24 h prima della prima dose postoperatoria.', grade: 'IIC' } }
    },
    catheter: {
      low: 'Se una dose bassa viene somministrata inavvertitamente con catetere in sede: sospendere ≥ 36 h prima della rimozione, oppure documentare livello < 30 ng/mL o anti-Xa ≤ 0,1 UI/mL. [A, IIC]',
      high: 'Se una dose alta viene somministrata inavvertitamente con catetere in sede: sospendere ≥ 72 h prima della rimozione, oppure documentare livello < 30 ng/mL o anti-Xa ≤ 0,1 UI/mL. [A, IIC]'
    },
    extra: ['Puntura traumatica: il produttore raccomanda di ritardare di 48 h la dose successiva di apixaban. [A]']
  },

  {
    id: 'rivaroxaban',
    label: 'Rivaroxaban',
    brand: 'Xarelto',
    group: 'DOAC — inibitore diretto del fattore Xa',
    renal: 'required',
    assay: 'Livello plasmatico di rivaroxaban < 30 ng/mL, oppure attività anti-Xa ≤ 0,1 UI/mL.',
    doses: [
      { id: 'low', label: 'Dose bassa', hint: '10 mg/die (profilassi TVP dopo PTA/PTG; profilassi VTE nel paziente medico; recidiva TVP/EP) · 2,5 mg ×2/die + ASA (CAD/PAD).' },
      { id: 'high', label: 'Dose alta', hint: '20 mg/die (FANV; 15 mg/die se ClCr 15–50) · 15 mg ×2/die ×21 gg poi 20 mg/die (trattamento TVP/EP).' }
    ],
    deep: {
      low: {
        A: [
          { when: { crclMax: 30 }, r: T.h(30, { grade: 'IIC', text: 'Con ClCr < 30 mL/min sospendere la dose bassa di rivaroxaban almeno 30 h prima del blocco.' }) },
          { when: {}, r: T.h(24, { grade: 'IIC', text: 'Sospendere la dose bassa di rivaroxaban almeno 24 h prima del blocco neurassiale o profondo. Se l’intervallo è < 24 h, valutare il dosaggio plasmatico o l’anti-Xa.' }) }
        ],
        E: [
          { when: { crclMax: 30 }, r: T.h(30, { grade: '1C', text: 'Con ClCr < 30 mL/min ultima assunzione almeno 30 h prima.' }) },
          { when: {}, r: T.h(24, { grade: '1C', text: 'Ultima assunzione almeno 24 h prima della procedura neurassiale.' }) }
        ]
      },
      high: {
        A: [{ when: {}, r: T.h(72, { grade: 'IIC', text: 'Sospendere la dose alta di rivaroxaban almeno 72 h prima del blocco neurassiale o profondo. Se l’intervallo è < 72 h, valutare il dosaggio plasmatico o l’anti-Xa. Nessun aggiustamento per funzione renale previsto da ASRA per la dose alta.' }) }],
        E: [
          { when: { crclMax: 30 }, r: T.lab({ grade: '2C', text: 'Con ClCr < 30 mL/min la procedura può essere eseguita se il dosaggio di laboratorio appropriato rientra nel range normale del laboratorio locale.' }) },
          { when: {}, r: T.h(72, { grade: '1C', text: 'Ultima assunzione almeno 72 h prima della procedura neurassiale.' }) }
        ]
      }
    },
    resume: {
      low: { A: { text: 'Puntura o rimozione del catetere almeno 6 h prima della prima dose postoperatoria.', grade: 'IIC' } },
      high: { A: { text: 'Puntura o rimozione del catetere almeno 24 h prima della prima dose postoperatoria.', grade: 'IIC' } }
    },
    catheter: {
      low: 'Dose bassa somministrata inavvertitamente con catetere in sede: sospendere ≥ 24 h (30 h se ClCr < 30) prima della rimozione, oppure documentare livello < 30 ng/mL o anti-Xa ≤ 0,1 UI/mL. [A, IIC]',
      high: 'Dose alta somministrata inavvertitamente con catetere in sede: sospendere ≥ 72 h prima della rimozione, oppure documentare livello < 30 ng/mL o anti-Xa ≤ 0,1 UI/mL. [A, IIC]'
    },
    extra: ['Puntura traumatica: il produttore raccomanda di ritardare di 24 h la dose successiva di rivaroxaban. [A]']
  },

  {
    id: 'edoxaban',
    label: 'Edoxaban',
    brand: 'Lixiana / Savaysa',
    group: 'DOAC — inibitore diretto del fattore Xa',
    renal: 'optional',
    assay: 'Livello plasmatico di edoxaban < 30 ng/mL, oppure attività anti-Xa ≤ 0,1 UI/mL.',
    doses: [
      { id: 'low', label: 'Dose bassa', hint: 'Non esiste un’indicazione approvata per edoxaban a dose bassa.', unavailable: 'ASRA 5ª ed. rileva che non esiste indicazione approvata per l’edoxaban a dose bassa. Seleziona “Dose alta”.' },
      { id: 'high', label: 'Dose alta', hint: '60 mg/die (FANV, ClCr >50–≤95; non usare se ClCr >95) · 30 mg/die se ClCr 15–50, peso ≤60 kg o inibitori della P-gp · trattamento TVP/EP 60 mg/die.' }
    ],
    deep: {
      high: {
        A: [{ when: {}, r: T.h(72, { grade: 'IIC', text: 'Sospendere la dose alta di edoxaban almeno 72 h prima del blocco neurassiale o profondo. Se l’intervallo è < 72 h, valutare il dosaggio plasmatico o l’anti-Xa. Mancano dati specifici sull’edoxaban: la raccomandazione si basa sul profilo farmacocinetico e sull’opinione di esperti.' }) }],
        E: [
          { when: { crclMax: 30 }, r: T.lab({ grade: '2C', text: 'Con ClCr < 30 mL/min la procedura può essere eseguita se il dosaggio di laboratorio appropriato rientra nel range normale del laboratorio locale.' }) },
          { when: {}, r: T.h(72, { grade: '1C', text: 'Ultima assunzione almeno 72 h prima della procedura neurassiale.' }) }
        ]
      }
    },
    resume: {
      high: { A: { text: 'Puntura o rimozione del catetere almeno 24 h prima della prima dose postoperatoria.', grade: 'IIC' } }
    },
    catheter: {
      high: 'Dose alta somministrata inavvertitamente con catetere in sede: sospendere ≥ 72 h prima della rimozione, oppure documentare livello < 30 ng/mL o anti-Xa ≤ 0,1 UI/mL. [A, IIC]'
    },
    extra: ['ASRA non riporta raccomandazioni sulla puntura traumatica per l’edoxaban. [A]']
  },

  /* ===================== DOAC — inibitore diretto della trombina ===================== */
  {
    id: 'dabigatran',
    label: 'Dabigatran',
    brand: 'Pradaxa',
    group: 'DOAC — inibitore diretto della trombina',
    renal: 'required',
    assay: 'Livello plasmatico di dabigatran < 30 ng/mL (dTT). PT e aPTT non sono utilizzabili per quantificarlo.',
    doses: [
      { id: 'low', label: 'Dose bassa', hint: '110 mg il 1º giorno poi 220 mg/die — profilassi TVP/EP dopo PTA (ClCr > 30).' },
      { id: 'high', label: 'Dose alta', hint: '150 mg ×2/die (FANV, ClCr > 30; trattamento TVP/EP) · 75 mg ×2/die se ClCr 15–30 o ClCr 30–50 con inibitori P-gp.' }
    ],
    deep: {
      low: {
        A: [
          { when: { crclMax: 30 }, r: T.against({ grade: 'IIC', escape: true, text: 'Con ClCr < 30 mL/min ASRA sconsiglia il blocco neurassiale o profondo, a meno che non sia disponibile un dosaggio plasmatico di dabigatran < 30 ng/mL.' }) },
          { when: {}, r: T.h(48, { grade: 'IIC', text: 'Sospendere la dose bassa di dabigatran almeno 48 h prima del blocco neurassiale o profondo. Se l’intervallo è < 48 h, valutare il dosaggio plasmatico.' }) }
        ],
        E: [{ when: {}, r: T.h(48, { grade: '1C', text: 'Ultima assunzione almeno 48 h prima della procedura neurassiale.' }) }]
      },
      high: {
        A: [
          { when: { crclMax: 30 }, r: T.against({ grade: 'IIC', escape: true, text: 'Con ClCr < 30 mL/min ASRA sconsiglia il blocco neurassiale o profondo, a meno che non sia disponibile un dosaggio plasmatico di dabigatran < 30 ng/mL.' }) },
          { when: { crclMin: 30, crclMax: 50 }, r: T.h(120, { grade: 'IIC', text: 'Con ClCr 30–49 mL/min sospendere la dose alta di dabigatran per 120 h prima del blocco. Se l’intervallo è < 120 h, valutare il dosaggio plasmatico.' }) },
          { when: { crclMin: 50 }, r: T.h(72, { grade: 'IIC', text: 'Con ClCr ≥ 50 mL/min sospendere la dose alta di dabigatran almeno 72 h prima del blocco. Se l’intervallo è < 72 h, valutare il dosaggio plasmatico.' }) }
        ],
        E: [
          { when: { crclMax: 50 }, r: T.lab({ grade: '2C', text: 'Con ClCr < 50 mL/min la procedura può essere eseguita se il tempo di trombina rientra nel range normale del laboratorio locale (o livello < 30 ng/mL).' }) },
          { when: {}, r: T.h(72, { grade: '1C', text: 'Ultima assunzione almeno 72 h prima della procedura neurassiale.' }) }
        ]
      }
    },
    resume: {
      low: { A: { text: 'Puntura o rimozione del catetere almeno 6 h prima della prima dose postoperatoria.', grade: 'IIC' } },
      high: { A: { text: 'Puntura o rimozione del catetere almeno 24 h prima della prima dose postoperatoria.', grade: 'IIC' } }
    },
    catheter: {
      low: 'Dose bassa somministrata inavvertitamente con catetere in sede: sospendere ≥ 48 h prima della rimozione, oppure documentare livello < 30 ng/mL. [A, IIC]',
      high: 'Dose alta somministrata inavvertitamente con catetere in sede: sospendere ≥ 72 h (120 h se ClCr 30–49) prima della rimozione, oppure documentare livello < 30 ng/mL. [A, IIC]'
    },
    extra: ['ASRA non riporta raccomandazioni sulla puntura traumatica per il dabigatran. [A]']
  },

  /* ===================== AVK ===================== */
  {
    id: 'warfarin',
    label: 'Warfarin',
    brand: 'Coumadin',
    group: 'Antagonista della vitamina K',
    renal: 'no',
    gate: 'INR misurato e normalizzato secondo il range del laboratorio locale.',
    doses: [{ id: 'std', label: 'Dose terapeutica', hint: 'Qualsiasi dose in terapia cronica.' }],
    deep: {
      std: {
        A: [{ when: {}, r: T.d(5, { grade: 'IB', gate: true, text: 'Sospendere il warfarin 5 giorni prima della procedura programmata e misurare l’INR, che deve essere normalizzato (range normale del laboratorio locale) prima della puntura. Il tempo non basta: serve il valore.' }) }],
        E: [{ when: {}, r: T.d(5, { grade: '1C/2C', gate: true, text: 'La procedura neurassiale va eseguita quando l’AVK è sospeso e l’INR è rientrato nel range normale del laboratorio locale (es. 1,1), indipendentemente dall’INR target. Proposta un’ultima assunzione 5 giorni prima (2C). Un INR < 1,5 può essere accettabile nel singolo paziente dopo analisi rischio–beneficio (2C).' }) }]
      }
    },
    resume: {
      std: { A: { text: 'Rimuovere i cateteri neurassiali con INR < 1,5. Con INR 1,5–3 il rischio di mantenere il catetere è ignoto: mantenere o rimuovere con cautela monitorando INR e durata della terapia. Con INR > 3 ridurre o sospendere la dose se il catetere è in sede (grado IA). Valutazione neurologica per almeno 48 h dopo la rimozione.', grade: 'IIC/IA' } }
    },
    catheter: {
      std: 'Durante analgesia peridurale con warfarin a dose bassa: monitorare l’INR quotidianamente. Test neurologici sensitivo-motori di routine; soluzione analgesica calibrata per minimizzare il blocco motorio. [A, IIC/IC]'
    },
    extra: [
      'INR ≤ 1,4 in pazienti mai esposti al warfarin non comporta aumento del rischio di sanguinamento spinale. [A]',
      'Acenocumarolo (Sintrom): ESAIC propone un’ultima assunzione 3 giorni prima; fenprocumone 7 giorni. Il criterio resta l’INR normalizzato. [E, 2C]'
    ]
  },

  /* ===================== EBPM ===================== */
  {
    id: 'lmwh-low',
    label: 'EBPM — dose bassa',
    brand: 'Enoxaparina, dalteparina, nadroparina, tinzaparina',
    group: 'Eparina a basso peso molecolare',
    renal: 'required',
    assay: 'Attività anti-Xa ≤ 0,1 UI/mL (livello accettabile non determinato; ASRA suggerisce questa soglia).',
    doses: [{ id: 'std', label: 'Dose bassa (profilattica)', hint: 'Enoxaparina 40 mg/die o 30 mg ×2/die · dalteparina 5000 UI/die · ESAIC: ≤ 50 UI anti-Xa/kg/die.' }],
    deep: {
      std: {
        A: [{ when: {}, r: T.h(12, { grade: 'IC', text: 'La puntura deve avvenire almeno 12 h dopo la dose bassa di EBPM. Se l’intervallo è < 12 h, valutare l’attività anti-Xa (2C). ASRA non prevede un prolungamento fisso per l’insufficienza renale, ma suggerisce di considerare l’anti-Xa residuo nell’anziano, nel grande obeso e nell’insufficienza renale severa.' }) }],
        E: [
          { when: { crclMax: 30 }, r: T.h(24, { grade: '1C', text: 'Con ClCr < 30 mL/min dimezzare la dose bassa di EBPM oppure raddoppiare l’intervallo libero a 24 h.' }) },
          { when: {}, r: T.h(12, { grade: '1C', text: 'Ultima somministrazione almeno 12 h prima della procedura neurassiale.' }) }
        ]
      }
    },
    resume: {
      std: { A: { text: 'Dose bassa ×2/die: prima dose il giorno successivo e comunque ≥ 12 h dopo la puntura; il catetere va rimosso prima di iniziare l’EBPM e la somministrazione ritardata di 4 h dopo la rimozione. Dose bassa monosomministrazione: prima dose ≥ 12 h dopo la puntura, seconda non prima di 24 h dalla prima; il catetere può essere mantenuto e va rimosso 12 h dopo l’ultima dose, con dose successiva ≥ 4 h dopo la rimozione.', grade: 'IC' } }
    },
    catheter: {
      std: 'Con catetere neurassiale in sede è sconsigliata la somministrazione concomitante di farmaci che alterano l’emostasi (antiaggreganti, eparina standard, destrano), qualunque sia il regime di EBPM (grado IA). Se la terapia con EBPM è > 4 giorni, controllare la conta piastrinica prima della puntura (grado IC). [A]'
    },
    extra: ['Sangue durante il posizionamento di ago o catetere: non impone il rinvio dell’intervento, ma si suggerisce di ritardare di 24 h l’inizio dell’EBPM, discutendone con il chirurgo. [A, IIC]']
  },

  {
    id: 'lmwh-high',
    label: 'EBPM — dose alta',
    brand: 'Enoxaparina, dalteparina, tinzaparina',
    group: 'Eparina a basso peso molecolare',
    renal: 'required',
    assay: 'Attività anti-Xa ≤ 0,1 UI/mL (livello accettabile non determinato; ASRA suggerisce questa soglia).',
    doses: [{ id: 'std', label: 'Dose alta (terapeutica / bridging)', hint: 'Enoxaparina 1 mg/kg ×2/die o 1,5 mg/kg/die · dalteparina 120 UI/kg ×2/die o 200 UI/kg/die · tinzaparina 175 UI/kg/die · ESAIC: > 50 UI anti-Xa/kg/die.' }],
    deep: {
      std: {
        A: [{ when: {}, r: T.h(24, { grade: 'IC', text: 'Con dosi alte (terapeutiche) di EBPM la puntura o il posizionamento del catetere vanno ritardati di almeno 24 h. Se l’intervallo è < 24 h, considerare l’anti-Xa, in particolare oltre i 75 anni e con ClCr ≤ 30 mL/min (IIC). Con insufficienza renale moderata (ClCr 30–49) o severa (< 30) l’ultima dose andrebbe dimezzata.' }) }],
        E: [
          { when: { crclMax: 30 }, r: T.h(48, { grade: '1C', text: 'Con ClCr < 30 mL/min dimezzare la dose alta di EBPM oppure raddoppiare l’intervallo libero a 48 h; in alternativa attendere il valore target di laboratorio (anti-Xa ≤ 0,1 UI/mL).' }) },
          { when: {}, r: T.h(24, { grade: '1C', text: 'Ultima somministrazione almeno 24 h prima della procedura neurassiale.' }) }
        ]
      }
    },
    resume: {
      std: { A: { text: 'L’EBPM a dose alta può essere ripresa 24 h dopo chirurgia non ad alto rischio emorragico e 48–72 h dopo chirurgia ad alto rischio emorragico. I cateteri neurassiali vanno rimossi 4 h prima della prima dose postoperatoria, e la prima dose postoperatoria va data almeno 24 h dopo la puntura o il posizionamento del catetere — vale l’intervallo più lungo fra i due.', grade: 'IC' } }
    },
    catheter: {
      std: 'ESAIC: EBPM ad alta dose, AVK, DOAC ed eparina non frazionata ad alta dose non vanno somministrati con un catetere neurassiale in sede; nel frattempo si può usare una dose bassa di EBPM. [E, 2C]'
    },
    extra: [
      'Studi osservazionali recenti: una quota significativa di pazienti mantiene anti-Xa dosabile a 24 h dall’ultima dose alta. In un trial prospettico 2023 (n=103) il tempo mediano perché l’anti-Xa scendesse sotto 0,2 UI/mL è risultato 31,5 h. [A]',
      'Terapia con EBPM > 4 giorni: controllare la conta piastrinica prima della puntura (rischio di HIT). [A, IC]'
    ]
  },

  /* ===================== ENF ===================== */
  {
    id: 'ufh-iv',
    label: 'ENF endovenosa',
    brand: 'Eparina sodica e.v.',
    group: 'Eparina non frazionata',
    renal: 'no',
    gate: 'Stato coagulativo valutato e normale (aPTT / anti-Xa / ACT nel range del laboratorio locale).',
    doses: [{ id: 'std', label: 'Infusione o boli e.v.', hint: 'Qualsiasi regime endovenoso.' }],
    deep: {
      std: {
        A: [{ when: {}, r: T.range(4, 6, 'h', { grade: 'IA', gate: true, text: 'Sospendere l’infusione di eparina per almeno 4–6 h e verificare che lo stato coagulativo sia normale prima del blocco neurassiale o profondo. Ritardare la risomministrazione e.v. di almeno 1 h dopo la puntura.' }) }],
        E: [{ when: {}, r: T.h(6, { grade: '2C', gate: true, text: 'ENF ad alta dose: la procedura può essere eseguita quando anti-Xa, aPTT o ACT sono rientrati nel range normale del laboratorio locale; è proposta un’ultima somministrazione e.v. almeno 6 h prima. Per ENF a dose bassa e.v. (≤ 100 UI/kg/die): 4 h.' }) }]
      }
    },
    resume: {
      std: { A: { text: 'Ritardare l’eparina e.v. di almeno 1 h dopo il posizionamento dell’ago. Rimuovere il catetere 4–6 h dopo l’ultima dose e dopo valutazione dello stato coagulativo; rieparinizzare 1 h dopo la rimozione. Monitorare il paziente nel postoperatorio per il blocco motorio e usare la minima concentrazione di anestetico locale utile a evidenziare precocemente un ematoma.', grade: 'IA' } }
    },
    catheter: {
      std: 'Non è suggerito mantenere cateteri neurassiali o di plesso profondo in corso di anticoagulazione piena in cardiochirurgia. Se l’eparinizzazione è imprevista, monitorare lo stato neurologico e usare la minima concentrazione di anestetico locale. [A, IIC]'
    },
    extra: [
      'Terapia con ENF > 4 giorni: controllare la conta piastrinica prima del blocco o della rimozione del catetere (HIT). [A, IC]',
      'Puntura ematica o difficoltosa: non ci sono dati a sostegno della cancellazione obbligatoria del caso. Comunicare con il chirurgo e decidere caso per caso. [A, IA]',
      'L’anestesia neurassiale non è raccomandata in corso di anticoagulazione ad alta dose e bypass cardiopolmonare. [A]'
    ]
  },

  {
    id: 'ufh-sc-low',
    label: 'ENF sottocute — dose bassa',
    brand: 'Eparina calcica / sodica s.c.',
    group: 'Eparina non frazionata',
    renal: 'no',
    gate: 'In alternativa all’attesa: stato coagulativo valutato e normale.',
    doses: [{ id: 'std', label: '5000 UI ×2 o ×3/die', hint: 'Tromboprofilassi. ESAIC: ≤ 200 UI/kg/die s.c.' }],
    deep: {
      std: {
        A: [{ when: {}, r: T.range(4, 6, 'h', { grade: 'IIC', text: 'Con ENF s.c. a dose bassa preoperatoria (5000 UI ×2 o ×3/die) la puntura deve avvenire almeno 4–6 h dopo la somministrazione, oppure con stato coagulativo valutato e normale.' }) }],
        E: [{ when: {}, r: T.h(4, { grade: '1C', text: 'Ultima somministrazione almeno 4 h prima della procedura neurassiale.' }) }]
      }
    },
    resume: {
      std: { A: { text: 'Non c’è controindicazione a mantenere un catetere neurassiale con ENF a dose bassa. Rimuovere il catetere almeno 4–6 h dopo la somministrazione; l’eparina successiva può essere data subito dopo la rimozione.', grade: 'IIC' } }
    },
    catheter: { std: 'Revisione quotidiana della terapia per identificare altri farmaci che agiscono sull’emostasi (antiaggreganti, EBPM, anticoagulanti orali). [A, IB]' },
    extra: ['Terapia con ENF > 4 giorni: controllare la conta piastrinica prima del blocco o della rimozione del catetere (HIT). [A, IC]']
  },

  {
    id: 'ufh-sc-high',
    label: 'ENF sottocute — dose alta',
    brand: 'Eparina calcica / sodica s.c.',
    group: 'Eparina non frazionata',
    renal: 'no',
    gate: 'Conferma di stato coagulativo normale (aPTT).',
    doses: [
      { id: 'mid', label: '7500–10 000 UI ×2/die o ≤ 20 000 UI/die', hint: 'Dose intermedia.' },
      { id: 'high', label: '> 10 000 UI per dose o > 20 000 UI/die', hint: 'Dose alta.' }
    ],
    deep: {
      mid: {
        A: [{ when: {}, r: T.h(12, { grade: 'IIC', gate: true, text: 'Con 7500–10 000 UI ×2/die o una dose giornaliera ≤ 20 000 UI, il blocco neurassiale deve avvenire almeno 12 h dopo la somministrazione s.c., con conferma di stato coagulativo normale.' }) }],
        E: [{ when: {}, r: T.h(12, { grade: '2C', gate: true, text: 'ENF ad alta dose s.c.: proposta un’ultima somministrazione almeno 12 h prima; la procedura può essere eseguita se anti-Xa, aPTT o ACT sono nel range normale del laboratorio locale.' }) }]
      },
      high: {
        A: [{ when: {}, r: T.h(24, { grade: 'IIC', gate: true, text: 'Con > 10 000 UI per dose o > 20 000 UI/die, il blocco neurassiale deve avvenire almeno 24 h dopo la somministrazione s.c., con conferma di stato coagulativo normale.' }) }],
        E: [{ when: {}, r: T.h(12, { grade: '2C', gate: true, text: 'ESAIC non distingue questa fascia: per l’ENF ad alta dose s.c. (> 200 UI/kg/die) propone almeno 12 h e il rientro dei test nel range normale del laboratorio locale.' }) }]
      }
    },
    resume: {
      mid: { A: { text: 'La sicurezza dei cateteri neurassiali con dosi > 5000 UI per volta o > 15 000 UI/die non è stabilita. Valutare rischi e benefici caso per caso, potenziare il monitoraggio neurologico e usare soluzioni che minimizzino il blocco sensitivo-motorio.', grade: 'IIC' } },
      high: { A: { text: 'La sicurezza dei cateteri neurassiali con dosi > 5000 UI per volta o > 15 000 UI/die non è stabilita. Valutare rischi e benefici caso per caso, potenziare il monitoraggio neurologico e usare soluzioni che minimizzino il blocco sensitivo-motorio.', grade: 'IIC' } }
    },
    catheter: {
      mid: 'Sicurezza non stabilita. Decisione individuale + monitoraggio neurologico potenziato. [A, IIC]',
      high: 'Sicurezza non stabilita. Decisione individuale + monitoraggio neurologico potenziato. [A, IIC]'
    },
    extra: [
      'L’effetto dell’ENF non è lineare: dosi > 5000 UI aumentano intensità e durata dell’effetto in modo sproporzionato. [A]',
      'Terapia con ENF > 4 giorni: controllare la conta piastrinica (HIT). [A, IC]'
    ]
  },

  /* ===================== Fondaparinux ===================== */
  {
    id: 'fondaparinux',
    label: 'Fondaparinux',
    brand: 'Arixtra',
    group: 'Inibitore parenterale del fattore Xa',
    renal: 'required',
    age: 'required',
    assay: 'Attività anti-Xa calibrata sul fondaparinux ≤ 0,1 UI/mL.',
    elderlyCut: 75,
    doses: [
      { id: 'low', label: 'Dose bassa', hint: '2,5 mg/die — profilassi VTE.' },
      { id: 'high', label: 'Dose alta', hint: '5–10 mg/die — trattamento di TVP ed EP acute.' }
    ],
    deep: {
      low: {
        A: [
          { when: { crclMax: 30 }, r: T.against({ grade: 'IIC', text: 'Con insufficienza renale severa (ClCr < 30 mL/min) ASRA sconsiglia i blocchi neurassiali e di plesso/nervo profondo, per l’emivita di 72 h. Il farmaco è comunque controindicato con ClCr < 30 e nei pazienti < 50 kg.' }) },
          { when: { crclMin: 30, crclMax: 50 }, r: T.h(58, { grade: 'IIC', text: 'Con insufficienza renale moderata (ClCr 30–50 mL/min) sospendere il fondaparinux per almeno 58 h.' }) },
          { when: { ageMin: 75 }, r: T.h(42, { grade: 'IIC', ageInferred: true, text: 'Nel paziente anziano con funzione renale normale sospendere la dose bassa (2,5 mg/die) per 42 h.' }) },
          { when: {}, r: T.h(36, { grade: 'IIC', ageInferred: true, text: 'Nel paziente giovane con funzione renale normale sospendere la dose bassa (2,5 mg/die) per 36 h.' }) }
        ],
        E: [
          { when: { crclMax: 50 }, r: T.h(72, { grade: '1C', text: 'Con ClCr < 50 mL/min l’ultima dose bassa deve precedere di almeno 72 h la procedura, oppure ridurre il fondaparinux a 1,5 mg/die.' }) },
          { when: {}, r: T.h(36, { grade: '1C', text: 'Ultima somministrazione a dose bassa (≤ 2,5 mg/die) almeno 36 h prima della procedura neurassiale.' }) }
        ]
      },
      high: {
        A: [
          { when: { crclMax: 30 }, r: T.against({ grade: 'IIC', text: 'Fondaparinux controindicato con ClCr < 30 mL/min; ASRA sconsiglia i blocchi neurassiali e profondi per l’emivita di 72 h.' }) },
          { when: { ageMin: 75 }, r: T.h(105, { grade: 'IIC', ageInferred: true, text: 'Nel paziente anziano con funzione renale normale sospendere la dose alta (5–10 mg/die) per almeno 105 h.' }) },
          { when: {}, r: T.h(70, { grade: 'IIC', ageInferred: true, text: 'Nel paziente giovane con funzione renale normale sospendere la dose alta (5–10 mg/die) per almeno 70 h.' }) }
        ],
        E: [{ when: {}, r: T.against({ grade: '1C', escape: true, text: 'Con dosi alte di fondaparinux (> 2,5 mg/die) ESAIC non raccomanda le procedure neurassiali. Se inevitabili (es. rimozione del catetere), eseguirle solo con anti-Xa calibrato rientrato nel range normale del laboratorio locale (2C); è proposto un intervallo di circa 4 giorni (2C).' }) }]
      }
    },
    resume: {
      low: { A: { text: 'I cateteri neurassiali vanno rimossi almeno 6 h prima della prima dose postoperatoria.', grade: 'IIC' } },
      high: { A: { text: 'I cateteri neurassiali vanno rimossi almeno 6 h prima della prima dose postoperatoria.', grade: 'IIC' } }
    },
    catheter: {
      low: 'Se si considera la puntura prima degli intervalli raccomandati, testare l’attività anti-Xa calibrata sul fondaparinux (≤ 0,1 UI/mL). [A, IIC]',
      high: 'Se si considera la puntura prima degli intervalli raccomandati, testare l’attività anti-Xa calibrata sul fondaparinux (≤ 0,1 UI/mL). [A, IIC]'
    },
    extra: [
      'Emivita plasmatica: 17 h nel giovane sano, 21 h nell’anziano sano, 29 h con ClCr 30–50, 72 h con ClCr < 30. La protamina non è efficace. [A]',
      'ASRA non definisce numericamente “giovane” e “anziano”. Questa app usa 75 anni come soglia: è un’inferenza dell’app, non un dato della linea guida.'
    ]
  },

  /* ===================== Antiaggreganti ===================== */
  {
    id: 'aspirin',
    label: 'Acido acetilsalicilico',
    brand: 'Aspirina, Cardioaspirin',
    group: 'Antiaggregante — COX-1',
    renal: 'no',
    doses: [
      { id: 'low', label: 'Dose bassa (< 200 mg/die)', hint: 'Cardioaspirin 100 mg. ESAIC: < 200 mg/die.' },
      { id: 'high', label: 'Dose alta (≥ 200 mg/die)', hint: 'ESAIC: ≥ 200 mg/die.' }
    ],
    deep: {
      low: {
        A: [{ when: {}, r: T.zero({ grade: 'IC', text: 'FANS e aspirina non rappresentano un rischio aggiuntivo di sanguinamento maggiore dopo tecniche loco-regionali e non comportano un livello di rischio tale da interferire con l’esecuzione di blocchi neurassiali o di plesso/nervo profondo. Nessuna indicazione specifica su timing della singola iniezione, tecniche con catetere, monitoraggio postoperatorio o timing di rimozione del catetere.' }) }],
        E: [{ when: {}, r: T.zero({ grade: '1C', text: 'L’aspirina a basse dosi (< 200 mg) non è una controindicazione alle procedure neurassiali, se l’analisi rischio–beneficio è favorevole. L’anestesia spinale single-shot è preferibile alla peridurale (1C).' }) }]
      },
      high: {
        A: [{ when: {}, r: T.zero({ grade: 'IC', text: 'ASRA non distingue per dose: FANS e aspirina non creano un livello di rischio tale da interferire con l’esecuzione dei blocchi. Divergenza rispetto a ESAIC, che per dosi ≥ 200 mg propone 3–7 giorni.' }) }],
        E: [{ when: {}, r: T.range(3, 7, 'd', { grade: '1C', text: 'Con dosi alte di aspirina (≥ 200 mg) l’ultima assunzione dovrebbe precedere di almeno 3 giorni (con conta piastrinica normale), fino a 7 giorni, la procedura neurassiale. Considerare test specifici di funzione piastrinica.' }) }]
      }
    },
    resume: {
      low: { A: { text: 'Nessuna indicazione specifica di timing. ESAIC: la dose successiva può essere data al punto orario normalmente prescritto.', grade: 'IC' } },
      high: { A: { text: 'ESAIC: la dose alta successiva può essere somministrata almeno 6 h dopo la procedura neurassiale (2C).', grade: '—' } }
    },
    catheter: {
      low: 'Nessuna preoccupazione specifica sul timing di rimozione del catetere. [A, IC]',
      high: 'Nessuna preoccupazione specifica sul timing di rimozione del catetere secondo ASRA. [A, IC]'
    },
    extra: ['I FANS da soli non aumentano significativamente il rischio di ematoma spinale, ma l’associazione con ENF, EBPM, anticoagulanti orali e trombolitici aumenta la frequenza di complicanze emorragiche. [A]']
  },

  {
    id: 'clopidogrel',
    label: 'Clopidogrel',
    brand: 'Plavix',
    group: 'Antiaggregante — tienopiridina, P2Y12',
    renal: 'no',
    doses: [{ id: 'std', label: '75 mg/die (o dose di carico)', hint: 'Steady state in 7 giorni con 75 mg/die; in 2–15 h con carico 300–600 mg.' }],
    deep: {
      std: {
        A: [{ when: {}, r: T.range(5, 7, 'd', { grade: 'IIC', text: 'L’intervallo suggerito fra sospensione del clopidogrel e puntura è 5–7 giorni. Gli intervalli riflettono la scheda tecnica e il recupero della funzione piastrinica: la maggior parte dei pazienti recupera al tempo più breve, ma i pazienti ad alto rischio emorragico richiedono intervalli più lunghi.' }) }],
        E: [{ when: {}, r: T.range(5, 7, 'd', { grade: '1C', text: 'Indipendentemente dalla dose, l’ultima assunzione deve precedere di 5–7 giorni la procedura neurassiale. Una conta piastrinica normale e/o un test di aggregazione possono aiutare a orientarsi verso i 5 giorni.' }) }]
      }
    },
    resume: {
      std: { A: { text: 'La tienopiridina può essere ripresa subito dopo la puntura o la rimozione del catetere, purché non venga somministrata una dose di carico. Se viene data una dose di carico, si suggerisce un intervallo di 6 h fra rimozione del catetere e somministrazione.', grade: 'IIC' } }
    },
    catheter: {
      std: 'I cateteri neurassiali e di plesso profondo possono essere mantenuti per 1–2 giorni con clopidogrel, purché non venga somministrata una dose di carico (l’effetto antiaggregante non è immediato). [A, IIC]'
    },
    extra: []
  },

  {
    id: 'prasugrel',
    label: 'Prasugrel',
    brand: 'Efient',
    group: 'Antiaggregante — tienopiridina, P2Y12',
    renal: 'no',
    doses: [{ id: 'std', label: 'Dose standard', hint: '' }],
    deep: {
      std: {
        A: [{ when: {}, r: T.range(7, 10, 'd', { grade: 'IIC', text: 'L’intervallo suggerito fra sospensione del prasugrel e puntura è 7–10 giorni.' }) }],
        E: [{ when: {}, r: T.d(7, { grade: '1C', text: 'Indipendentemente dalla dose, l’ultima assunzione deve precedere di 7 giorni la procedura neurassiale.' }) }]
      }
    },
    resume: {
      std: { A: { text: 'Può essere ripreso subito dopo la puntura o la rimozione del catetere, purché non venga somministrata una dose di carico; se si somministra un carico, attendere 6 h dalla rimozione. ESAIC: dose successiva almeno 24 h dopo la procedura (2C).', grade: 'IIC' } }
    },
    catheter: {
      std: 'I cateteri neurassiali e di plesso profondo non vanno mantenuti con il prasugrel, per la rapidità d’azione. [A, IIC]'
    },
    extra: ['Recupero della reattività piastrinica dopo sospensione: ≥ 50 % dei pazienti in 6ª giornata, ≥ 75 % in 7ª, ≥ 90 % in 9ª. [A]']
  },

  {
    id: 'ticagrelor',
    label: 'Ticagrelor',
    brand: 'Brilique',
    group: 'Antiaggregante — P2Y12 reversibile',
    renal: 'no',
    doses: [{ id: 'std', label: 'Dose standard', hint: '' }],
    deep: {
      std: {
        A: [{ when: {}, r: T.d(5, { grade: '2C', text: 'L’intervallo raccomandato fra sospensione del ticagrelor e puntura è 5 giorni. Modificato rispetto alla 4ª edizione, che indicava 5–7 giorni.' }) }],
        E: [{ when: {}, r: T.d(5, { grade: '1C', text: 'Indipendentemente dalla dose, l’ultima assunzione deve precedere di 5 giorni la procedura neurassiale.' }) }]
      }
    },
    resume: {
      std: { A: { text: 'Può essere ripreso subito dopo la puntura o la rimozione del catetere, purché non venga somministrata una dose di carico; se si somministra un carico, attendere 6 h dalla rimozione. ESAIC: dose successiva almeno 24 h dopo la procedura (2C).', grade: 'IIC' } }
    },
    catheter: {
      std: 'I cateteri neurassiali non vanno mantenuti con il ticagrelor, per la rapidità d’azione. [A, IIC]'
    },
    extra: ['Dopo la sospensione la funzione piastrinica recupera del 70 % in 3 giorni e torna al basale in 5 giorni. [A]']
  },

  {
    id: 'cangrelor',
    label: 'Cangrelor',
    brand: 'Kengrexal',
    group: 'Antiaggregante — P2Y12 e.v. reversibile',
    renal: 'no',
    doses: [{ id: 'std', label: 'Infusione e.v.', hint: '30 µg/kg bolo + 4 µg/kg/min.' }],
    deep: {
      std: {
        A: [{ when: {}, r: T.h(3, { grade: 'IIC', text: 'Il rischio di sanguinamento in presenza di effetto residuo del cangrelor è ignoto. Sulla base dell’emivita di eliminazione, evitare la puntura per 3 h dopo la sospensione.' }) }],
        E: []
      }
    },
    resume: {
      std: { A: { text: 'La prima dose postoperatoria di cangrelor va somministrata 8 h dopo la rimozione del catetere neurassiale o di plesso profondo.', grade: 'IIC' } }
    },
    catheter: { std: 'I cateteri vanno rimossi prima di reintrodurre il cangrelor nel postoperatorio. [A, IIC]' },
    extra: ['Emivita plasmatica 3–6 min; recupero piastrinico dell’80 % a 60 min e del 90 % a 90 min. ESAIC non lo copre. [A]']
  },

  {
    id: 'cilostazol',
    label: 'Cilostazolo',
    brand: 'Pletal',
    group: 'Antiaggregante — inibitore PDE III',
    renal: 'no',
    doses: [{ id: 'std', label: 'Dose standard', hint: '' }],
    deep: {
      std: {
        A: [{ when: {}, r: T.d(2, { grade: 'IIC', text: 'Il rischio di sanguinamento in presenza di effetto residuo del cilostazolo è ignoto. Sulla base dell’emivita di eliminazione, evitare la puntura per 2 giorni dopo la sospensione.' }) }],
        E: []
      }
    },
    resume: {
      std: { A: { text: 'La prima dose postoperatoria di cilostazolo va somministrata 6 h dopo la rimozione del catetere neurassiale o di plesso profondo.', grade: 'IIC' } }
    },
    catheter: { std: 'I cateteri vanno rimossi prima di reintrodurre il cilostazolo nel postoperatorio. [A, IIC]' },
    extra: ['Emivita 11 h, prolungata nell’insufficienza renale severa; emivita terminale del metabolita attivo 21 h. ESAIC non lo copre. [A]']
  },

  {
    id: 'gp2b3a',
    label: 'Inibitori GP IIb/IIIa',
    brand: 'Abciximab, eptifibatide, tirofiban',
    group: 'Antiaggregante — antagonisti GP IIb/IIIa',
    renal: 'no',
    doses: [
      { id: 'abciximab', label: 'Abciximab (ReoPro)', hint: '' },
      { id: 'eptifibatide', label: 'Eptifibatide / tirofiban', hint: '' }
    ],
    deep: {
      abciximab: {
        A: [{ when: {}, r: T.range(24, 48, 'h', { grade: 'IC', gate: true, text: 'Il tempo di normalizzazione dell’aggregazione piastrinica dopo abciximab è 24–48 h. Evitare la puntura finché la funzione piastrinica non è recuperata. Cautela nel paziente in duplice terapia con possibile effetto residuo da FANS.' }) }],
        E: []
      },
      eptifibatide: {
        A: [{ when: {}, r: T.range(4, 8, 'h', { grade: 'IC', gate: true, text: 'Il tempo di normalizzazione dell’aggregazione piastrinica dopo eptifibatide o tirofiban è 4–8 h. Evitare la puntura finché la funzione piastrinica non è recuperata.' }) }],
        E: []
      }
    },
    resume: {
      abciximab: { A: { text: 'Sono controindicati entro 4 settimane da un intervento. Se somministrati in emergenza dopo una tecnica neurassiale o di plesso profondo, limitare l’infusione a farmaci che minimizzano il blocco sensitivo-motorio e monitorare attentamente il paziente sul piano neurologico.', grade: 'IC' } },
      eptifibatide: { A: { text: 'Sono controindicati entro 4 settimane da un intervento. Se somministrati in emergenza dopo una tecnica neurassiale o di plesso profondo, limitare l’infusione a farmaci che minimizzano il blocco sensitivo-motorio e monitorare attentamente il paziente sul piano neurologico.', grade: 'IC' } }
    },
    catheter: {
      abciximab: 'Il timing di rimozione dipende dal rischio trombotico in atto, dalla necessità di proseguire la terapia antitrombotica e dal rischio emorragico durante gestione e rimozione. [A, IIC]',
      eptifibatide: 'Il timing di rimozione dipende dal rischio trombotico in atto, dalla necessità di proseguire la terapia antitrombotica e dal rischio emorragico durante gestione e rimozione. [A, IIC]'
    },
    extra: ['La trombocitopenia è un effetto collaterale noto. ESAIC non li copre nella ricerca sistematica. [A]']
  },

  /* ===================== Inibitori diretti della trombina parenterali ===================== */
  {
    id: 'dti-parenteral',
    label: 'Inibitori parenterali della trombina',
    brand: 'Argatroban, bivalirudina, desirudina',
    group: 'Anticoagulante parenterale',
    renal: 'no',
    doses: [{ id: 'std', label: 'Qualsiasi regime', hint: 'Tipicamente pazienti con HIT che richiedono livelli terapeutici.' }],
    deep: {
      std: {
        A: [{ when: {}, r: T.against({ grade: 'IIC', text: 'Nei pazienti che ricevono inibitori parenterali della trombina, ASRA sconsiglia le tecniche neurassiali. Non esiste antidoto e l’effetto antitrombinico non è reversibile farmacologicamente.' }) }],
        E: [{ when: {}, r: T.against({ grade: '2C', escape: true, text: 'ESAIC non li include nella ricerca sistematica. In caso di indicazione urgente con catetere già in sede, gestione interdisciplinare con dosaggi di laboratorio e monitoraggio neurologico; il catetere può essere rimosso dopo aver sospeso i farmaci a breve durata d’azione per 4–5 emivite (es. argatroban 4 h).' }) }]
      }
    },
    resume: { std: { A: { text: 'ASRA non fornisce raccomandazioni di ripresa: sconsiglia il blocco.', grade: '—' } } },
    catheter: { std: 'ESAIC: rimozione dopo pausa di 4–5 emivite del farmaco a breve durata d’azione (argatroban ≈ 4 h). [E, 2C]' },
    extra: ['L’effetto è monitorato con aPTT e persiste 1–3 h dopo somministrazione e.v. [A]']
  },

  /* ===================== Fibrinolitici / trombolitici ===================== */
  {
    id: 'thrombolytic',
    label: 'Fibrinolitici / trombolitici',
    brand: 'Alteplase, tenecteplase, streptochinasi, urochinasi',
    group: 'Trombolitico',
    renal: 'no',
    gate: 'Documentazione della normalizzazione degli esami coagulativi, incluso il fibrinogeno.',
    doses: [{ id: 'std', label: 'Qualsiasi regime', hint: '' }],
    deep: {
      std: {
        A: [{ when: {}, r: T.h(48, { grade: 'IA', gate: true, text: 'Nei pazienti che hanno ricevuto fibrinolitici o trombolitici, ASRA raccomanda di non eseguire la puntura per almeno 48 h ed è suggerita la documentazione della normalizzazione degli esami coagulativi, incluso il fibrinogeno. Le linee guida originali sui trombolitici suggeriscono di evitare questi farmaci per 10 giorni dopo la puntura di vasi non comprimibili (grado IA).' }) }],
        E: []
      }
    },
    resume: {
      std: { A: { text: 'Nei pazienti che hanno ricevuto un blocco neurassiale in prossimità della terapia fibrinolitica, monitoraggio neurologico frequente (es. ogni 2 h) per almeno 48 h dall’ultima dose. Se il blocco è associato a infusione peridurale continua, limitare l’infusione a farmaci che minimizzano il blocco sensitivo-motorio.', grade: 'IC' } }
    },
    catheter: {
      std: 'Non esiste una raccomandazione definitiva per la rimozione del catetere nel paziente che riceve fibrinolitici in modo imprevisto durante l’infusione peridurale. Si suggerisce di misurare il fibrinogeno (uno degli ultimi fattori a recuperare) per valutare l’effetto residuo e il timing di rimozione. Monitoraggio neurologico frequente per almeno 48 h dopo la rimozione. [A, IIC]'
    },
    extra: ['Fibrinogeno e plasminogeno sono massimamente depressi a 5 h e ancora significativamente depressi a 27 h dalla terapia. [A]']
  }
];

/* ------------------------------------------------------------
   BLOCCHI — categorizzazione ESAIC Tab. 2
   ------------------------------------------------------------ */
const BLOCKS = {
  deep: {
    id: 'deep',
    label: 'Neurassiale o nervoso profondo',
    sub: 'Alto rischio emorragico',
    examples: 'Spinale · peridurale · paravertebrale toracico e lombare · plesso lombare · compartimento dello psoas · infraclavicolare · plesso cervicale profondo · ganglio stellato · sciatico prossimale · simpatico lombare · sacrale · quadrato dei lombi · fascia transversalis · PENG',
    note: 'ASRA: per i blocchi di plesso profondo o nervo periferico profondo si raccomanda di applicare le stesse regole del blocco neurassiale (grado IC).'
  },
  superficial: {
    id: 'superficial',
    label: 'Nervoso superficiale',
    sub: 'Basso rischio emorragico — sede comprimibile',
    examples: 'Interscalenico · sopraclavicolare · ascellare · soprascapolare · femorale · triangolo femorale · canale degli adduttori · sciatico (subgluteo, popliteo) · fascia iliaca · ESP · serrato · intercostale · TAP · guaina dei retti · ilioinguinale · iliopogastrico · pudendo · peribulbare · sub-Tenon · plesso cervicale superficiale',
    note: 'ESAIC: i blocchi superficiali possono essere eseguiti in presenza di anticoagulanti o antiaggreganti (R37, 1C); gli intervalli liberi da terapia non si applicano. ASRA è meno esplicita: per le tecniche di plesso o nervo periferico diverse da quelle profonde, suggerisce di decidere in base a comprimibilità della sede, vascolarizzazione e conseguenze di un eventuale sanguinamento (grado IIC).'
  }
};

const SUPERFICIAL_ESAIC = {
  zero: 'Nessun intervallo libero da terapia richiesto. Dose successiva al punto orario normalmente prescritto. Nessun test di laboratorio di routine (considerare un dosaggio specifico se si sospetta accumulo, es. insufficienza renale). [E, Tab. 4]',
  range: 'Nessun intervallo libero da terapia richiesto, purché il valore sia entro o al di sotto del range terapeutico individuale del paziente. Per i DOAC i range terapeutici non sono ancora definiti. [E, Tab. 4]'
};

/* Categoria ESAIC per i blocchi superficiali (Tab. 4) */
const SUPERFICIAL_CLASS = {
  apixaban: 'zero',
  rivaroxaban: 'zero',
  edoxaban: 'zero',
  dabigatran: 'zero',
  warfarin: 'range',
  'lmwh-low': 'zero',
  'lmwh-high': 'range',
  'ufh-iv': 'range',
  'ufh-sc-low': 'zero',
  'ufh-sc-high': 'range',
  fondaparinux: 'zero',
  aspirin: 'zero',
  clopidogrel: 'range',
  prasugrel: 'range',
  ticagrelor: 'range',
  cangrelor: 'range',
  cilostazol: 'range',
  gp2b3a: 'range',
  'dti-parenteral': 'range',
  thrombolytic: 'range'
};

/* Esposto come oggetto globale: funziona da file://, da GitHub Pages e in Node.
   I moduli ES non si caricano da file:// (CORS, origin null). */
globalThis.INTERVALLO_RULES = { META, DRUGS, BLOCKS, SUPERFICIAL_CLASS, SUPERFICIAL_ESAIC };
