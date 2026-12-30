# Tutlayin: istruzioni per Claude Code

Generatore di lingue artificiali nel browser, soprattutto per fantasy e fantascienza. Moduli ES senza dipendenze né build. Obiettivo dell'autore: lingue che reggano qualche frase in un romanzo. L'autore è laureato in linguistica e fa lui le verifiche linguistiche finali.

Architettura, sistemi e limiti sono descritti in `README.md`; la storia delle scelte in `CHANGELOG.md`. Leggi le sezioni pertinenti prima di modificare un sistema.

## Come rispondere
- In italiano, tono tecnico, asciutto, senza lodi né iperboli. Se un'idea è inefficiente o sbagliata, dillo subito. Se non sai qualcosa, dillo.
- Interfaccia, README, CHANGELOG, commenti e testi del programma restano in inglese.

## Comandi
- `python3 -m http.server` nella cartella, poi `http://localhost:8000` (su Windows può essere `python`). Da `file://` non funziona.
- `npm test`: tutta la suite, circa 6 minuti su 2 core. Un solo file: `node --test tests/gender.test.mjs`.
- `node tools/validate.mjs`: controllo del dizionario.
- `node tools/fingerprint.mjs > before.txt`: impronte di 76 lingue, da rifare dopo la modifica e confrontare. Non aggiungere questi file al repository.

## Procedura per ogni versione
1. Se la richiesta lascia aperta una scelta linguistica, proponi una soluzione e chiedi prima di iniziare.
2. Salva le impronte prima di modificare.
3. Modifica il motore, poi pagine, guida, descrizione ed esportazioni: una novità deve comparire in tutte.
4. Guarda un campione di lingue reali (più generi e seed), non solo i test: molti errori si vedono solo leggendo le forme.
5. Aggiungi test per la novità o per l'errore corretto.
6. Aggiorna insieme `src/version.js`, `package.json`, la prima voce di `CHANGELOG.md`, l'esempio di codice lingua in `index.html` (`TUT1.<versione>.D…`) e le sezioni di `README.md`, limiti compresi.
7. Esegui tutta la suite, prova la pagina nel browser (anche a 390 px di larghezza) e confronta le impronte.
8. Riassumi: cosa è cambiato, quali lingue esistenti cambiano, limiti, cosa deve verificare l'autore. Commit e push solo se richiesti.

Versioni: MAJOR.MINOR.PATCH. Nuova funzione = MINOR, correzione = PATCH.

## Regole del codice
- **Determinismo:** stesse opzioni, seed, vocabolario e versione danno sempre la stessa lingua, in ogni browser. Niente `Math.random` o date nel motore. Per mescolare usa `shuffle()`, mai `sort(() => r() - 0.5)`. Per scegliere da un testo usa `hashIndex()`, mai `hash() % n`. `localeCompare` sempre con `'en'`.
- **Flussi casuali:** ogni sistema nuovo usa il proprio `rng(`${spec.seed}|nome`)`, così non sposta le estrazioni degli altri.
- **Motore senza DOM:** solo `src/ui/main.js`, `theme.js`, `vocabulary-manager.js` e simili toccano la pagina. `session.js` gira in un worker e restituisce dati semplici.
- **Madre e figlia:** lessico e affissi nascono nella lingua madre; `src/history/changes.js` li porta alla figlia. `protoForm` è la forma madre, `form` quella attuale. `lang.spec` porta la fonotassi della figlia, `affixes.history.spec` quella della madre.
- **Proprietà non enumerabili:** `affixes.history` e `affixes.harmony` si perdono copiando `affixes` con lo spread. Passa l'oggetto originale a `inflect()`.
- **Oggetti in cache:** lessico, spec e vocabolario sono chiavi di `WeakMap`: non modificarli sul posto.
- **Regole fonetiche:** l'etichetta deve descrivere del tutto la regola, perché la cache dei risultati usa `id|label`. `src/writing/system.js` legge l'etichetta della palatalizzazione.
- `data/sentence-templates.json` è generato da `tools/sentences/`: modifica i sorgenti, non il JSON.

## Decisioni dell'autore da rispettare
- Nome: Tutlayin, in caratteri latini; il Tifinagh è solo grafico.
- Niente bundle offline. Niente paesaggio di sfondo; resta lo stile approvato nella 1.33.0.
- Scheda Names: 20 nomi predefiniti.
- Frasi universali con alternative `[a|b|c]`, senza allungare l'elenco.
- Calco pseudo-inglese solo nei riquadri "How it works"; testi esplicativi in `src/grammar/texts.js`.
- Il campo Seed resta separato dal Language code.

## Stato: 1.45.0
Fatto di recente: correzioni (1.41.1), genere grammaticale (1.42), Web Worker e velocità (1.43), fonotassi della figlia e armonia vocalica (1.44), radici e schemi per il modello semitico (1.45).

Da verificare: Firefox e Safari reali, soprattutto "Copy lexicon" in Safari; gli esempi di lingue naturali in `src/grammar/texts.js`, scritti senza fonti; gli elenchi di parole maschili e femminili in `src/morphology/gender.js`.

### Prossimo passo proposto: GramBank
L'autore vuole affrontare le 195 feature di GramBank. Proposta, da confermare: scaricare l'elenco ufficiale dal repository pubblico e fare una tabella con, per ogni feature, "generata", "in parte" o "assente", il file che la gestisce e la difficoltà. Le priorità le decide l'autore. Non scrivere l'elenco a memoria.

### Idee rimandate
- Verbi semitici coniugati per schemi; consonanti doppie e vocali lunghe.
- Pronomi di terza persona secondo il genere grammaticale; accordo di genere in verbi e articoli.
- Selettori per sistema di genere e armonia, oggi decisi dal seed.
- Registro cortese/onorifico; fusione di due generi linguistici; parole bloccabili o modificabili; famiglie lessicali più ricche.
