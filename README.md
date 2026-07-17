# Intervallo

PWA per il calcolo dell'**intervallo libero da terapia** fra l'ultima somministrazione di un
antitrombotico e un blocco neurassiale o periferico.

Tutto gira nel browser: nessun dato del paziente lascia il dispositivo, nulla viene salvato o trasmesso.

## Fonti

| | |
|---|---|
| **ASRA PM, 5ª ed.** | Kopp SL, Vandermeulen E, McBane RD, Perlas A, Leffert L, Horlocker T. *Regional anesthesia in the patient receiving antithrombotic or thrombolytic therapy: ASRA PM Evidence-Based Guidelines (fifth edition).* Reg Anesth Pain Med 2025;0:1–29. doi:10.1136/rapm-2024-105766 |
| **ESAIC/ESRA** | Kietaibl S, Ferrandis R, Godier A, et al. *Regional anaesthesia in patients on antithrombotic drugs. Joint ESAIC/ESRA guidelines.* Eur J Anaesthesiol 2022;39:100–132. doi:10.1097/EJA.0000000000001600 |

**Nessun testo delle linee guida è riprodotto verbatim.** Entrambi i documenti sono coperti da
copyright con divieto esplicito di riproduzione. L'app codifica i *dati* (soglie, ore, gradi di
raccomandazione — fatti non tutelabili) e ne riporta una **parafrasi in italiano**, con citazione
puntuale e DOI su ogni schermata.

## Decisioni di progetto, dichiarate

| Scelta | Motivo |
|---|---|
| **ASRA come fonte primaria** del conto alla rovescia; ESAIC mostrata a fianco. | Quando le due divergono l'app **segnala** la differenza e non sceglie. |
| **Range → estremo superiore.** Es. clopidogrel 5–7 gg → conta 7 gg, tacca a 5 gg sulla barra. | Coerente con l'impostazione antiemorragica di ASRA. |
| **Nessun fallthrough silenzioso.** Se manca la ClCr (o l'età, per il fondaparinux) l'app dice *"non calcolo"*. | Un numero costruito su un'ipotesi è peggio di nessun numero. |
| **Peso corretto (AdjBW = IBW Devine + 0,4 × eccesso) se BMI ≥ 30** e altezza inserita. | Inferenza dell'app, **non** prevista dalle linee guida, dichiarata nell'interfaccia. Senza correzione la ClCr è sovrastimata e l'intervallo troppo corto — l'errore andrebbe nella direzione sbagliata. |
| **Soglia "anziano" = 75 anni** per il fondaparinux. | ASRA distingue *young/elderly* senza definirli. Inferenza dell'app, marcata come tale a schermo. |

## Fuori scope

Bridging · terapie antitrombotiche combinate · emergenze · paziente pediatrico · rischio trombotico
individuale. Con più antitrombotici in corso vale l'intervallo **più lungo** (ESAIC R19, 1C).

## Copertura

20 molecole/regimi: apixaban, rivaroxaban, edoxaban, dabigatran, warfarin (+ nota acenocumarolo e
fenprocumone), EBPM dose bassa e alta, ENF e.v. e s.c. (tre fasce), fondaparinux dose bassa e alta,
ASA dose bassa e alta, clopidogrel, prasugrel, ticagrelor, cangrelor, cilostazolo, inibitori GP IIb/IIIa,
inibitori parenterali della trombina, fibrinolitici.
Per ognuno: intervallo pre-procedura, ripresa post-procedura, gestione del catetere in sede.

## Struttura

```
index.html            guscio — carica rules.js, poi app.js (l'ordine conta)
app.css               fogli di stile
app.js                motore + rendering (IIFE, script classico)
rules.js              DATI DELLE LINEE GUIDA — separati dalla UI
test.cjs              63 asserzioni sui valori delle linee guida
manifest.webmanifest  · sw.js · icon*.png|svg
```

**Script classici, non moduli ES.** Scelta obbligata: i moduli ES non si caricano da `file://`
(il browser li blocca per CORS, origin `null`), quindi l'app non partirebbe aprendo `index.html`
con un doppio clic. `rules.js` espone `globalThis.INTERVALLO_RULES`, `app.js` è una IIFE che lo legge
ed espone `globalThis.INTERVALLO_ENGINE` per i test. La separazione dati/UI resta intatta.

## Uso in locale

Doppio clic su `index.html`. Funziona offline e senza server.
Unica differenza: il service worker non si registra da `file://` (richiede HTTPS) — irrilevante,
i file sono già sul disco.

## Pubblicazione su GitHub Pages

```bash
git init && git add . && git commit -m "Intervallo v1.0.0"
git branch -M main
git remote add origin git@github.com:<utente>/intervallo.git
git push -u origin main
```

Poi *Settings → Pages → Source: Deploy from a branch → main / (root)*.
Tutti i percorsi sono relativi: funziona anche in sottocartella (`utente.github.io/intervallo/`).
Il service worker richiede HTTPS — GitHub Pages lo fornisce.

## Test

```bash
node test.cjs
```

63 asserzioni: ogni soglia renale, ogni fascia di dose, entrambe le fonti, Cockcroft-Gault (mg/dL e
µmol/L, correzione del peso), e un controllo di completezza dei dati.

## Aggiornare i dati

Modifica **solo** `rules.js`, poi alza `META.version` e la costante `CACHE` in `sw.js`
(altrimenti i client restano sulla versione in cache). La UI non contiene valori clinici.
