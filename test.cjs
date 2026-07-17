const fs = require('fs');
eval(fs.readFileSync(__dirname + '/rules.js', 'utf8'));
eval(fs.readFileSync(__dirname + '/app.js', 'utf8'));

const { DRUGS } = globalThis.INTERVALLO_RULES;
const { evaluate, label, hoursOf, computeCrCl } = globalThis.INTERVALLO_ENGINE;

let pass=0, fail=0;
const T=(name, got, want)=>{ const ok = got===want; ok?pass++:fail++;
  console.log((ok?'  ok  ':'  FAIL')+'  '+name.padEnd(56)+ (ok?got:`got "${got}" want "${want}"`)); };

const drug=id=>DRUGS.find(d=>d.id===id);
const ev=(id,dose,src,ctx)=>{ const d=drug(id); const l=d.deep?.[dose]?.[src];
  const e=evaluate(l,ctx); return e.missing?`MISSING(${e.missing[0]})`:e.absent?'ABSENT':label(e.r); };

console.log('\n— ASRA: DOAC, blocco neurassiale/profondo —');
T('apixaban high, ClCr 90',        ev('apixaban','high','A',{crcl:90,age:60}), '72 h');
T('apixaban high, ClCr 25',        ev('apixaban','high','A',{crcl:25,age:80}), '72 h');
T('apixaban low',                  ev('apixaban','low','A',{crcl:70,age:60}),  '36 h');
T('rivaroxaban high',              ev('rivaroxaban','high','A',{crcl:70,age:60}), '72 h');
T('rivaroxaban low, ClCr 60',      ev('rivaroxaban','low','A',{crcl:60,age:60}), '24 h');
T('rivaroxaban low, ClCr 25',      ev('rivaroxaban','low','A',{crcl:25,age:78}), '30 h');
T('rivaroxaban low, ClCr assente', ev('rivaroxaban','low','A',{crcl:null,age:60}), 'MISSING(clearance della creatinina)');
T('edoxaban high',                 ev('edoxaban','high','A',{crcl:70,age:60}), '72 h');
T('dabigatran high, ClCr 60',      ev('dabigatran','high','A',{crcl:60,age:60}), '72 h');
T('dabigatran high, ClCr 50',      ev('dabigatran','high','A',{crcl:50,age:60}), '72 h');
T('dabigatran high, ClCr 49',      ev('dabigatran','high','A',{crcl:49,age:70}), '120 h');
T('dabigatran high, ClCr 30',      ev('dabigatran','high','A',{crcl:30,age:70}), '120 h');
T('dabigatran high, ClCr 29',      ev('dabigatran','high','A',{crcl:29,age:82}), 'blocco sconsigliato');
T('dabigatran low, ClCr 60',       ev('dabigatran','low','A',{crcl:60,age:60}), '48 h');
T('dabigatran low, ClCr 20',       ev('dabigatran','low','A',{crcl:20,age:85}), 'blocco sconsigliato');

console.log('\n— ESAIC: DOAC —');
T('apixaban high ESAIC ClCr 70',   ev('apixaban','high','E',{crcl:70,age:60}), '72 h');
T('apixaban high ESAIC ClCr 25',   ev('apixaban','high','E',{crcl:25,age:80}), 'valore di laboratorio');
T('dabigatran high ESAIC ClCr 45', ev('dabigatran','high','E',{crcl:45,age:70}), 'valore di laboratorio');
T('dabigatran high ESAIC ClCr 60', ev('dabigatran','high','E',{crcl:60,age:60}), '72 h');
T('rivaroxaban low ESAIC ClCr 25', ev('rivaroxaban','low','E',{crcl:25,age:80}), '30 h');

console.log('\n— Eparine —');
T('EBPM bassa ASRA',               ev('lmwh-low','std','A',{crcl:70,age:60}),  '12 h');
T('EBPM bassa ESAIC ClCr 25',      ev('lmwh-low','std','E',{crcl:25,age:80}),  '24 h');
T('EBPM bassa ESAIC ClCr 70',      ev('lmwh-low','std','E',{crcl:70,age:60}),  '12 h');
T('EBPM alta ASRA',                ev('lmwh-high','std','A',{crcl:70,age:60}), '24 h');
T('EBPM alta ESAIC ClCr 25',       ev('lmwh-high','std','E',{crcl:25,age:80}), '48 h');
T('ENF e.v. ASRA',                 ev('ufh-iv','std','A',{crcl:null,age:60}),  '4–6 h');
T('ENF s.c. bassa ASRA',           ev('ufh-sc-low','std','A',{crcl:null,age:60}), '4–6 h');
T('ENF s.c. 7500-10000 ASRA',      ev('ufh-sc-high','mid','A',{crcl:null,age:60}), '12 h');
T('ENF s.c. >10000 ASRA',          ev('ufh-sc-high','high','A',{crcl:null,age:60}), '24 h');

console.log('\n— Fondaparinux —');
T('fonda low, ClCr 90, 60 aa',     ev('fondaparinux','low','A',{crcl:90,age:60}), '36 h');
T('fonda low, ClCr 90, 80 aa',     ev('fondaparinux','low','A',{crcl:90,age:80}), '42 h');
T('fonda low, ClCr 40',            ev('fondaparinux','low','A',{crcl:40,age:70}), '58 h');
T('fonda low, ClCr 25',            ev('fondaparinux','low','A',{crcl:25,age:80}), 'blocco sconsigliato');
T('fonda low ESAIC, ClCr 40',      ev('fondaparinux','low','E',{crcl:40,age:70}), '72 h');
T('fonda high, ClCr 90, 60 aa',    ev('fondaparinux','high','A',{crcl:90,age:60}), '70 h');
T('fonda high, ClCr 90, 80 aa',    ev('fondaparinux','high','A',{crcl:90,age:80}), '105 h');
T('fonda high ESAIC',              ev('fondaparinux','high','E',{crcl:90,age:60}), 'blocco sconsigliato');
T('fonda low, ClCr assente 80 aa', ev('fondaparinux','low','A',{crcl:null,age:80}), 'MISSING(clearance della creatinina)');

console.log('\n— AVK e antiaggreganti —');
T('warfarin ASRA',                 ev('warfarin','std','A',{crcl:null,age:70}), '5 giorni');
T('aspirina bassa ASRA',           ev('aspirin','low','A',{crcl:null,age:70}),  'nessun intervallo');
T('aspirina alta ASRA',            ev('aspirin','high','A',{crcl:null,age:70}), 'nessun intervallo');
T('aspirina alta ESAIC',           ev('aspirin','high','E',{crcl:null,age:70}), '3–7 giorni');
T('clopidogrel ASRA',              ev('clopidogrel','std','A',{crcl:null,age:70}), '5–7 giorni');
T('prasugrel ASRA',                ev('prasugrel','std','A',{crcl:null,age:70}), '7–10 giorni');
T('prasugrel ESAIC',               ev('prasugrel','std','E',{crcl:null,age:70}), '7 giorni');
T('ticagrelor ASRA',               ev('ticagrelor','std','A',{crcl:null,age:70}), '5 giorni');
T('cangrelor ASRA',                ev('cangrelor','std','A',{crcl:null,age:70}), '3 h');
T('cangrelor ESAIC',               ev('cangrelor','std','E',{crcl:null,age:70}), 'ABSENT');
T('cilostazolo ASRA',              ev('cilostazol','std','A',{crcl:null,age:70}), '2 giorni');
T('abciximab ASRA',                ev('gp2b3a','abciximab','A',{crcl:null,age:70}), '24–48 h');
T('eptifibatide ASRA',             ev('gp2b3a','eptifibatide','A',{crcl:null,age:70}), '4–8 h');
T('DTI parenterali ASRA',          ev('dti-parenteral','std','A',{crcl:null,age:70}), 'blocco sconsigliato');
T('trombolitici ASRA',             ev('thrombolytic','std','A',{crcl:null,age:70}), '48 h');

console.log('\n— Ore convertite (per il countdown) —');
const H=(id,dose,src,ctx)=>{const e=evaluate(drug(id).deep[dose][src],ctx);return hoursOf(e.r);};
T('clopidogrel = 168 h',           H('clopidogrel','std','A',{crcl:null,age:70}), 168);
T('warfarin = 120 h',              H('warfarin','std','A',{crcl:null,age:70}), 120);
T('ticagrelor = 120 h',            H('ticagrelor','std','A',{crcl:null,age:70}), 120);

console.log('\n— Cockcroft-Gault —');
const r1=computeCrCl({age:70,sex:'M',weight:80,height:null,cr:1.2,unit:'mgdl'});
T('uomo 70aa 80kg Cr 1,2 -> 64,8', r1.crcl, 64.8);
const r2=computeCrCl({age:70,sex:'F',weight:80,height:null,cr:1.2,unit:'mgdl'});
T('donna stessa -> 55,1',          r2.crcl, 55.1);
const r3=computeCrCl({age:70,sex:'M',weight:80,height:null,cr:106.08,unit:'umol'});
T('umol/L equivalente a 1,2 mg/dL',r3.crcl, 64.8);
const r4=computeCrCl({age:60,sex:'M',weight:120,height:170,cr:1.0,unit:'mgdl'});
T('obeso BMI 41,5 -> peso corretto',r4.adjusted, true);
T("  ClCr con peso corretto (AdjBW 87,6 kg)", r4.crcl, 97.3);
const r5=computeCrCl({age:60,sex:'M',weight:120,height:null,cr:1.0,unit:'mgdl'});
T('  stesso senza altezza (TBW)',   r5.crcl, 133.3);

console.log('\n— Coerenza dei dati —');
let ok=true;
for(const d of DRUGS){
  for(const dose of d.doses){
    if(dose.unavailable) continue;
    if(!d.deep?.[dose.id]?.A?.length){ console.log('  FAIL  '+d.id+'/'+dose.id+' senza regole ASRA'); ok=false; fail++; }
    if(!d.resume?.[dose.id]){ console.log('  FAIL  '+d.id+'/'+dose.id+' senza sezione ripresa'); ok=false; fail++; }
  }
}
if(ok){ pass++; console.log('  ok    ogni coppia farmaco/dose ha regole ASRA e sezione ripresa'); }

console.log(`\n${pass} passati, ${fail} falliti\n`);
process.exit(fail?1:0);
