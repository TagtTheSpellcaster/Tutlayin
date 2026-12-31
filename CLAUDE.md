# Tutlayin: istruzioni per Claude Code

Generatore di lingue artificiali nel browser, soprattutto per fantasy e fantascienza. Moduli ES senza dipendenze né build; unica eccezione approvata: eSpeak NG in `src/speech/` (2.5.0). Obiettivo dell'autore: lingue che reggano qualche frase in un romanzo. L'autore è laureato in linguistica e fa lui le verifiche linguistiche finali.

Architettura, sistemi e limiti sono descritti in `README.md`; la storia delle scelte in `CHANGELOG.md`. Leggi le sezioni pertinenti prima di modificare un sistema.

## Come rispondere
- In italiano, tono tecnico, asciutto, senza lodi né iperboli. Se un'idea è inefficiente o sbagliata, dillo subito. Se non sai qualcosa, dillo.
- Interfaccia, README, CHANGELOG, commenti e testi del programma restano in inglese.

## Comandi
- `python3 -m http.server` nella cartella, poi `http://localhost:8000` (su Windows può essere `python`). Da `file://` non funziona. Con Python 3.14 su Windows il server a volte tronca `render.js` e la pagina resta su "Loading vocabulary…": ricaricare, o usare un altro server statico.
- `npm test`: tutta la suite, circa 6 minuti su 2 core, 3-4 su 8. Un solo file: `node --test tests/gender.test.mjs`.
- `node tools/validate.mjs`: controllo del dizionario.
- `node tools/fingerprint.mjs > before.txt`: impronte di 76 lingue, da rifare dopo la modifica e confrontare. Non aggiungere questi file al repository. Usa solo i seed `g1` e `g2`: i sistemi decisi dal solo seed (pronomi, dimostrativi) vi compaiono in pochi tipi, quindi per quelli confronta anche altri seed.

## Procedura per ogni versione
1. Se la richiesta lascia aperta una scelta linguistica, proponi una soluzione e chiedi prima di iniziare.
2. Salva le impronte prima di modificare.
3. Modifica il motore, poi pagine, guida, descrizione ed esportazioni: una novità deve comparire in tutte.
4. Guarda un campione di lingue reali (più generi e seed), non solo i test: molti errori si vedono solo leggendo le forme.
5. Aggiungi test per la novità o per l'errore corretto.
6. Aggiorna insieme `src/version.js`, `package.json`, la prima voce di `CHANGELOG.md`, l'esempio di codice lingua in `index.html` (`TUT1.<versione>.D…`) e le sezioni di `README.md`, limiti compresi.
7. Esegui tutta la suite, prova la pagina nel browser (anche a 390 px di larghezza) e confronta le impronte.
8. Riassumi: cosa è cambiato, quali lingue esistenti cambiano, limiti, cosa deve verificare l'autore. Commit e push solo se richiesti. Si lavora e si committa direttamente su `main`, senza creare rami, salvo richiesta dell'autore.

Versioni: MAJOR.MINOR.PATCH. Nuova funzione = MINOR, correzione = PATCH.

## Regole del codice
- **Determinismo:** stesse opzioni, seed, vocabolario e versione danno sempre la stessa lingua, in ogni browser. Niente `Math.random` o date nel motore. Per mescolare usa `shuffle()`, mai `sort(() => r() - 0.5)`. Per scegliere da un testo usa `hashIndex()`, mai `hash() % n`. `localeCompare` sempre con `'en'`.
- **Flussi casuali:** ogni sistema nuovo usa il proprio `rng(`${spec.seed}|nome`)`, così non sposta le estrazioni degli altri.
- **Motore senza DOM:** solo `src/ui/main.js`, `theme.js`, `vocabulary-manager.js` e simili toccano la pagina. `session.js` gira in un worker e restituisce dati semplici.
- **Madre e figlia:** lessico e affissi nascono nella lingua madre; `src/history/changes.js` li porta alla figlia. `protoForm` è la forma madre, `form` quella attuale. `lang.spec` porta la fonotassi della figlia, `affixes.history.spec` quella della madre.
- **Proprietà non enumerabili:** `affixes.history` e `affixes.harmony` si perdono copiando `affixes` con lo spread. Passa l'oggetto originale a `inflect()`.
- **Celle di persona:** nelle lingue con due "noi" la cella `1.plural` diventa `1.exclusive` e `1.inclusive` (così il duale). Per elencarle usa `personCells(spec, affixes)`, per cercarne una `cellIn()`.
- **Aggiunte tardive:** parole e desinenze di una funzione nuova nascono dopo tutte le altre, con generatori propri (come in `pronouns.js` e `demonstratives.js`, tramite `late-words.js`), così le lingue esistenti non cambiano. I pronomi e i dimostrativi aggiunti non sono nel dizionario: non dare per scontato che ogni voce del lessico ci sia.
- **Oggetti in cache:** lessico, spec e vocabolario sono chiavi di `WeakMap`: non modificarli sul posto.
- **Transitività:** un nome o un pronome in `O` è sempre oggetto diretto (`directObject()` in `src/syntax/realize.js`), tranne con *be* ed *exist*. Il campo `transitivity` del dizionario è incompleto (162 verbi su 998 non l'hanno) e in parte sbagliato: non usarlo da solo per decidere i casi.
- **Due pulsanti:** *Generate language* usa i valori del modulo; *Instant generate* prima li estrae a caso (`randomize()` in `src/ui/main.js`, l'unico posto con `Math.random` insieme al seed automatico) e li lascia nel modulo.
- **Regole fonetiche:** l'etichetta deve descrivere del tutto la regola, perché la cache dei risultati usa `id|label`. `src/writing/system.js` legge l'etichetta della palatalizzazione.
- `data/sentence-templates.json` è generato da `tools/sentences/`: modifica i sorgenti, non il JSON.

## Decisioni dell'autore da rispettare
- Nome: Tutlayin, in caratteri latini; il Tifinagh è solo grafico.
- Niente bundle offline. Niente paesaggio di sfondo; resta lo stile approvato nella 1.33.0.
- Scheda Names: 20 nomi predefiniti.
- Frasi universali con alternative `[a|b|c]`, senza allungare l'elenco.
- Calco pseudo-inglese solo nei riquadri "How it works"; testi esplicativi in `src/grammar/texts.js`.
- Licenza e copyright in calce a `index.html` e `vocabulary.html` (1.55.1), non nei file esportati: le lingue generate sono di chi le genera.
- Il campo Seed resta separato dal Language code.
- Le frasi modello non impongono mai un ordine delle parole (`seq` non esiste più dalla 1.45.1): vale sempre l'ordine della lingua, anche in comandi e domande.
- Le lingue isolanti non marcano il tempo: lo dicono i testi, niente particelle di tempo.
- Niente articolo partitivo; i codici che lo contengono valgono "both" (`currentValue()` in `src/spec.js`).
- Genere semantico: a un campo bastano 5 nomi; ogni genere minore parte da un campo grande (3% dei nomi).
- Pronomi nelle flessive con genere: *he, she, it* e i riflessivi hanno le desinenze del proprio genere, gli altri quelle del primo.
- Determinanti (1.46.0, `src/morphology/determiners.js`): gerarchia articolo → dimostrativo → aggettivo; numerali solo *uno* o *uno e due*, solo nelle flessive; nessun accordo nelle isolanti. Desinenze proprie al nominativo singolare nelle flessive. Solo l'articolo definito può essere posposto; il suffisso sta sul nome, mai sull'aggettivo. Decide il seed, senza selettore; i possessivi restano invariabili.
- Pronomi (1.47.0, `src/morphology/pronouns.js`): inclusivo/esclusivo nel 30% delle lingue, anche in desinenze verbali e possessivi; *we* si segna frase per frase (`WE` esclusivo, `WE_IN` inclusivo); duale in tutte le lingue con il duale; *you* femminile nel 10% delle lingue con genere; nessun genere in prima persona; terza persona unica solo nelle lingue senza genere. Decide il seed, senza selettori.
- Dimostrativi (1.48.0, `src/morphology/demonstratives.js`): un termine 5%, due 50%, tre 30%, due + altezza 7%, due + visibilità 8%; mai più di una dimensione aggiuntiva. Terzo termine: metà delle volte vicino a chi ascolta, metà molto lontano. Altezza: *that* + *up/down*, *that* semplice per lo stesso livello. Visibilità: radice propria per ciò che non si vede. Da solo prende sempre il caso; dove i dimostrativi si accordano è neutro (maschile se manca il neutro) e l'aggettivo del predicato concorda. Lingue a un termine: niente *that* nel lessico, nei confronti *this* + *there*; *here* e *there* restano due. Decide il seed, senza selettore.
- Possesso predicativo (1.49.0, `src/syntax/possession.js`): una strategia per lingua. Percentuali (isolanti / agglutinanti / flessive): *have* 30/20/40, dativo 5/15/25, locativo 5/15/15, genitivo 0/20/5, comitativo 25/20/15, topic 35/10/0. Verbo sempre *exist*, mai la copula; *have* esce dal lessico dove non si usa. Possessore al posto del soggetto e cosa posseduta al posto dell'oggetto; il topic sta sempre in testa. Frasi e testi si scrivono con *have*: la costruzione la mette `possessiveClause()`. Decide il seed, senza selettore.
- Copula (1.50.0, `src/syntax/copula.js`): percentuali (isolanti / agglutinanti / flessive): sempre presente 25/50/60, solo con i nomi 35/0/0, assente al presente 0/50/40, sempre assente 40/0/0. Mai la copula con gli aggettivi e non con i nomi. Nelle ultime due i luoghi usano *exist* in ogni tempo (70%) o seguono i nomi (30%). Senza copula il pronome soggetto resta; la copula ricompare dove un suffisso ha bisogno di un verbo. *Be* esce dal lessico solo dove è sempre assente. Frasi e testi si scrivono con *be*. Decide il seed, senza selettore.
- Possesso inalienabile (1.51.0, `src/syntax/alienability.js`): percentuali (isolanti / agglutinanti / flessive) 45/55/0. Parentela e corpo 60%, solo parentela 25%, solo corpo 15%; elenco chiuso (gruppi `kinship` e `body_parts` più poche parole), *friend, name, soul, clan, blood* alienabili. Isolanti: giustapposizione, "I hand", "man hand". Agglutinanti: suffisso solo sugli inalienabili, "hand-my" e "man hand-his" senza genitivo; gli altri con la parola *my* o il genitivo. La strategia genitivo di *have* segue la classe del nome. Alternative di classi diverse: una frase nominale intera per ciascuna. Decide il seed, senza selettore.
- Plurale nelle isolanti (1.52.0, `src/syntax/plural.js`): parola di plurale 60%, nome ripetuto 15%, nessuno 25%; con i classificatori 30/0/70 e solo con persone, dèi e spiriti. Origine della parola: radice propria 50%, *they* 35% (mai senza copula), *all* 15%. Posizione: 80% prima del nome nelle VO e dopo nelle OV. Mai con i numerali; altrimenti sempre segnato. `spec.plural` resta `none`. Niente parole di singolare o duale; associativo rimandato. Decide il seed, senza selettore.
- Reduplicazione (1.53.0, `src/morphology/reduplication.js`): aggettivo intensivo e verbo iterativo; percentuali (isolanti / agglutinanti / flessive): entrambi 45/35/15, solo aggettivi 20/10/15, solo verbi 15/20/10, nessuno 20/35/60. La parziale esiste solo accanto alla totale: con entrambe le funzioni, fuori dalle isolanti, 60% una totale e una parziale. Oltre le tre sillabe si copiano le prime due. La copia si fa sulla radice attuale, le desinenze una volta sola. Dove manca: parola *very* (nuova) prima dell'aggettivo, *again* in fondo alla frase, entrambe tardive e mai richieste da `templateRefs()`. Mai con comparativo, progressivo o perfetto. Decide il seed, senza selettore.
- Domande sì/no (1.54.0, `src/syntax/questions.js`): percentuali (isolanti / agglutinanti / flessive): particella 80/45/60, suffisso verbale 0/32/0, suffisso e particella 0/5/0, solo intonazione 20/18/25, inversione 0/0/15 (solo SVO con copula sempre presente, altrimenti particella). Posizione della particella (iniziale / finale / dopo il primo costituente): VO 45/40/15, OV 8/80/12; dopo gli eventuali saluti. Il suffisso è l'ultimo del verbo e fa ricomparire la copula. Con l'inversione il pronome soggetto resta. L'inversione non riguarda le domande con *who* e *what*, che prendono la particella solo dove la usano anche le domande sì/no. Decide il seed, senza selettore.
- Comparativi (1.54.0, `src/syntax/comparison.js`): percentuali (isolanti / agglutinanti / flessive): locativo 20/60/45 (ablativo o *from*), *than* 5/15/45, *exceed* 55/0/0 (parola nuova e tardiva), due frasi con aggettivi contrari 20/25/10 (elenco chiuso di coppie; senza contrario, negazione). Con *exceed* e due frasi l'aggettivo è semplice e mancano il suffisso comparativo e i supplettivi. *More* mai davanti a un supplettivo. Frasi e testi si scrivono con `cmp` e *than*: la costruzione la mette `comparisonClause()`. Decide il seed, senza selettore.
- Persona sul verbo (1.55.0, `src/morphology/verb-person.js`): oggetto sul verbo (isolanti / agglutinanti / flessive) 0/60/20, di cui 60% solo al posto dei pronomi e 40% anche con i nomi; la terza singolare ha sempre una forma; solo oggetto diretto, senza distinguere *him, her, it*. Soggetto prefisso solo nelle agglutinanti, 40% VO e 25% OV, con le stesse forme (classi comprese); il tempo resta suffisso. Oggetto dal lato del soggetto 70%, e lì prima il soggetto 60%; nelle flessive suffisso dopo la desinenza. Riflessivo 0/60/25: una forma anche per il reciproco 50%, due forme 35%, solo riflessivo 15%; dopo la radice e le diatesi, in fondo nelle flessive; il verbo diventa intransitivo. *Myself* e *each other* restano nel lessico. Decide il seed, senza selettore.

- Gradi di passato (1.56.0, `src/morphology/pasts.js`): percentuali (agglutinanti / flessive): un passato 70/85, recente e remoto 22/15, oggi, recente e remoto 8/0. Recente fino a ieri compreso, con le desinenze di prima; racconti e "The mountain was young" al remoto, il resto al recente. Niente futuri multipli. Decide il seed, senza selettore.
- Ausiliari flessi (1.56.0, `src/syntax/auxiliaries.js`): percentuali (agglutinanti / flessive), un'estrazione per funzione: perfetto 20/60 (*have*, altrimenti *be*), progressivo 25/50 (*be* o *stay*, mai lo stesso verbo del perfetto), futuro 10/25 (*go* 60%, radice propria 40%, mai *want*), *can* 15/50, negazione 8/3 (verbo negativo). L'ausiliare porta tempo, persona e suffissi finali; il verbo principale è la radice nuda con diatesi, riflessivo e oggetto. Prima del verbo nelle VO, dopo nelle OV; solo il più esterno si coniuga, nell'ordine negazione, futuro, *can*, aspetto. Con l'inversione si sposta solo l'ausiliare. Il verbo negativo basta senza copula e prende l'imperativo dove non c'è un proibitivo proprio. *May* non è mai ausiliare. Dopo *want* sempre la radice nuda. Decide il seed, senza selettore.
- Verbi seriali (1.57.0, `src/syntax/serial.js`): percentuali (isolanti / agglutinanti / flessive) 90/45/15; tre funzioni al 60% ciascuna, almeno una: direzione (*go*), destinatario (*give*), strumento (*take*). Tempo e persona su tutti e due i verbi, negazione e simili una volta sola; ordine dei fatti in ogni ordine delle parole. Elenchi chiusi di verbi e strumenti; niente serie se il verbo è già *go* o *give*. Decide il seed, senza selettore.
- Catene di frasi (1.57.0, `src/syntax/chaining.js`): solo agglutinanti con il converbo, 75% OV e 20% VO; di queste il 60% segna il cambio di soggetto (converbo per lo stesso soggetto, suffisso nuovo dopo la persona per uno diverso), le altre incatenano solo lo stesso soggetto. Nei racconti, al massimo tre righe unite, anche in inglese; le frasi ridotte vengono sempre prima. Mai con *if*, *when*, *because*. Decide il seed, senza selettore.
- Relative correlative (1.57.0, `src/syntax/relative.js`): 20% OV, 5% VO, unica strategia della lingua; "which man dog sees, that here is", con *this* nelle lingue a un termine. Il relativizzatore esce dal lessico. Decide il seed, senza selettore.
- Pronome logoforico (1.57.0, `src/syntax/logophor.js`): percentuali 12/8/3, mai con il solo discorso diretto; radice propria, solo singolare, senza genere, mai omesso. Le frasi segnano il soggetto coreferente con `coref`. Decide il seed, senza selettore.
- Complementi (1.58.0, `src/syntax/adjuncts.js`): luogo, provenienza, mezzo, destinatario, avverbi e secondo termine di paragone prima dell'oggetto (o del verbo, se manca) nell'85% delle OV (WALS 84: 298 su 342, 87%); dopo verbo e oggetto nelle altre e in tutte le VO. *Again* ed *exceed* + nome restano in fondo. Il locativo da solo vale *in, on, at*; ogni altro luogo tiene l'adposizione con il nome al locativo. *Who* e *what* prendono il caso di ciò che chiedono. Decide il seed, senza selettore.
- Parole di uso comune (1.58.0, `src/morphology/missing-words.js`): *quickly, silently, always, never* e i riflessivi necessari in ogni lingua, aggiunti per ultimi dove mancano.
- Compositore (2.0.0, `src/compose/`, `src/ui/composer.js`): scheda *Compose*, composizione guidata con le parole della lingua e quelle create su richiesta (2.3.0). La struttura (descritta in testa a `sentence.js`) dice solo il significato; ordine e costruzioni li mette `realize()`. Una subordinata per frase: completiva, *to…*, relativa su soggetto o oggetto, avverbiale, stesso soggetto. Frasi insensate ammesse. "My sentences" salva la struttura nel browser e la ridice nella lingua corrente. Rimandati: *no, nobody, nothing*, più aggettivi, *with whom*, evidenziali, topic e focus.
- Scheda *Compose* (2.1.0, `src/compose/examples.js`): spiegazione estesa, cinque esempi per ogni tipo di frase dal più semplice al più complesso, tutorial in modale opaca all'85% con *Previous* e *Next* che costruisce gli esempi del tipo scelto senza toccare la frase dell'utente. Un clic in un campo di parola ne seleziona il testo. Gli esempi usano solo parole richieste dalle frasi universali; un controllo nuovo del modulo va aggiunto a `choices()`.
- Reggenze (2.0.0, `src/syntax/government.js`): i 998 verbi in un file separato, senza toccare `vocabulary.json`; complemento fisso per verbo, uguale in ogni lingua (*look at* locativo; *listen, pray, belong to* dativo; *talk, fight with* strumentale; *think, dream about*); *wait, watch, help, fear, trust* con oggetto diretto; verbi dell'utente con oggetto facoltativo. Un verbo nuovo nel dizionario va aggiunto anche qui (un test lo controlla).
- Quantificatori (2.0.0, `src/syntax/quantifiers.js`): *all, many, few, some, every* invariabili, dal lato dei numerali, plurale tranne *every*; solo *all* con articolo, dimostrativo o possessore, e fuori da essi; mai il classificatore. Solo nel compositore e negli esempi.
- *Must* e *need* (2.2.0, `src/syntax/auxiliaries.js`): *must* accanto a *not* e *can* nel compositore; verbo ausiliare con le quote di *can* (0/15/50), altrimenti parola invariabile prima del verbo, mai suffisso. *Must not* è un divieto: ordine futuro, *must*, negazione, *can*, aspetto; la mancanza di obbligo si dice con *need* negato. L'estrazione è l'ultima del flusso `auxiliaries`. *Need* e *must* sono tra le parole di uso comune (in coda all'elenco). Solo nel compositore e negli esempi, mai come supposizione. Decide il seed, senza selettore.
- Parole su richiesta (2.3.0, `src/lexicon/on-request.js`): solo su clic, un pulsante per senso; solo voci del dizionario, nomi, verbi, aggettivi e avverbi del compositore (`kindOf()` in `src/compose/words.js`); ammesse anche quelle escluse da epoca, bioma o genere, con un avviso. La forma dipende solo da lingua e parola, mai dalle altre richieste: gli omonimi tra parole create sono accettati. Derivati e composti con le basi, create se mancano; mai prestiti. Elenco nel browser per lingua, fuori dal codice lingua. `withWords()` restituisce una lingua nuova: nomi, scrittura, grammatica, descrizione e storia usano sempre quella originale, solo ciò che elenca o cerca parole usa quella estesa (`full` in `session.js`).
- Salvataggio (2.4.0, `src/save.js`): il JSON si riapre; la lingua si rigenera dalle opzioni nella chiave `save` e si confronta con parole e frasi del file, dicendo le differenze. Il file porta anche parole su richiesta, frasi, scrittura scelta e modifiche al dizionario, che valgono solo per quella lingua. Un'opzione nuova dell'utente va aggiunta a `saveBlock()` e `readSaved()`.
- Esportazioni (2.4.0, `src/export.js`, `src/export/`): una grammatica completa, uguale in PDF, EPUB, Markdown e HTML, con tutti gli esempi (anche del compositore), glossario per argomenti e dizionario nei due sensi; gli stessi dati nel JSON. PDF dalla stampa del browser, A4 predefinito, testo non sotto 11 pt e piccolo non sotto 10. Niente deve essere più largo della pagina: Chrome rimpicciolisce tutto il documento. Le frasi che parlano della pagina le toglie `withoutPage()`: un testo nuovo che nomina schede o pulsanti va controllato lì.
- Ascolto (2.5.0, `src/speech/`, `src/ui/listen.js`): eSpeak NG ridotto a 1,5 MB, caricato al primo clic; tabella unica con tutti i 59 suoni, fatta da `tools/speech/build.mjs` (il pacchetto originale da 25 MB resta fuori dal repository). Un suono nuovo in `src/ipa.js` va aggiunto a `phonemes.js`, una voce cambiata richiede di rifare i file. Voci: donna (predefinita), uomo, bambino; niente voci anziane, niente fiato. Variazioni di altezza, velocità e durata sempre al livello più forte provato, prese dal testo; le vocali lunghe non si accorciano. Pause segnate da `realize()` con simboli (`pauses.js`), che non entrano in parole, impronte o JSON: una costruzione nuova che unisce due proposizioni deve segnarle. La voce sale solo nelle domande sì/no senza altra marca. Pulsanti solo nella pagina, mai nelle esportazioni. I toni (arrabbiato, spaventato, triste, solenne) sono rimandati alla 2.6.0: prima nel prototipo, poi in `MANNERS`; li sceglie chi ascolta.
- MAJOR: quando cambia ciò che il programma fa per l'utente, o quando i vecchi codici non si caricano più. Nella 2.0.0 i codici `TUT1` restano validi; `CHANGELOG.md` va aggiornato allora.

## Stato: 2.5.0
Fatto di recente: genere grammaticale (1.42), Web Worker e velocità (1.43), fonotassi della figlia e armonia vocalica (1.44), radici e schemi per il modello semitico (1.45), cinque correzioni nate dal confronto con GramBank (1.45.1), accordo dei determinanti e articolo posposto (1.46), pronomi (1.47), dimostrativi (1.48), possesso predicativo (1.49), copula (1.50), possesso inalienabile (1.51), modi di dire con *of* (1.51.1), plurale nelle isolanti (1.52), reduplicazione (1.53), domande e comparativi (1.54), persona sul verbo e riflessivo (1.55), caso dell'oggetto e licenza in calce alle pagine (1.55.1), passati multipli e ausiliari flessi (1.56), frase complessa (1.57), complementi, casi e parole mancanti prima del compositore (1.58), compositore, reggenze e quantificatori (2.0), esempi e tutorial del compositore (2.1), *must* e *need* (2.2), parole su richiesta (2.3), salvataggio e riapertura in JSON e grammatica completa in PDF, EPUB e Markdown (2.4), ascolto (2.5).

Controlli fatti sulla 1.51.0: suite completa (354 test); 152 lingue confrontate campo per campo con la 1.50.0, dove cambiano solo frasi, testi e modi di dire con un possessore, nelle lingue con la distinzione; scheda e guida nel browser integrato, anche a 390 px. Sulla 1.51.1: suite completa (355 test); stesse 152 lingue, dove cambiano solo i modi di dire aggiunti. Sulla 1.52.0: suite completa (367 test); 152 lingue confrontate campo per campo con la 1.51.1, dove le parole esistenti non cambiano e, fuori dalle isolanti, cambiano solo le frasi rese plurali; scheda, guida e lessico nel browser integrato, anche a 390 px. Sulla 1.53.0: suite completa (379 test); 152 lingue confrontate campo per campo con la 1.52.0, dove le parole esistenti non cambiano, si aggiungono solo *very* e *again* e cambiano solo le frasi con le due parole; scheda, guida, frasi e descrizione nel browser integrato, scheda e guida anche a 390 px. Sulla 1.54.0: suite completa (393 test); 152 lingue confrontate campo per campo con la 1.53.0, dove le parole esistenti non cambiano, si aggiunge solo *exceed*, possono uscire *question particle* e *than* e cambiano solo domande sì/no e comparativi; scheda, frasi e descrizione nel browser integrato, scheda e guida anche a 390 px. Sulla 1.55.0: suite completa (403 test); 152 lingue confrontate campo per campo con la 1.54.0, dove parole e desinenze esistenti non cambiano, le lingue senza la novità (70) restano identiche e, dove il soggetto resta suffisso, cambiano solo frasi con l'oggetto sul verbo o il riflessivo; scheda, guida, frasi e descrizione nel browser integrato a 390 px. Sulla 1.55.1: suite completa (405 test); 152 lingue (metà ergative) confrontate campo per campo con la 1.55.0, dove parole e desinenze non cambiano e cambiano solo 84 frasi su 18130 e le righe dei testi con *watch*, tutte in lingue con i casi; le due pagine nel browser integrato a 390 px. Sulla 1.56.0: suite completa (414 test); 152 lingue confrontate campo per campo con la 1.55.1, dove nessuna parola o desinenza esistente cambia forma, le isolanti (40) restano identiche e nelle agglutinanti senza novità (36) cambiano solo le due frasi con *want* più verbo; scheda, guida, frasi e descrizione nel browser integrato a 390 px. Sulla 1.57.0: suite completa (424 test); 152 lingue con seed tutti diversi confrontate campo per campo con la 1.56.0, dove nessuna parola o desinenza esistente cambia forma, si aggiunge solo il pronome logoforico, esce solo il relativizzatore e frasi e testi cambiano solo nelle lingue con una novità; scheda, guida, frasi e descrizione nel browser integrato a 390 px. Sulla 1.58.0: suite completa (431 test); 152 lingue confrontate campo per campo con la 1.57.0, dove nessuna parola o desinenza esistente cambia forma, si aggiungono solo le parole di uso comune e, dove i complementi restano dopo, cambiano solo *who*, *what* e tre frasi con *under*, *over* e *among*; scheda, guida, frasi e descrizione nel browser integrato a 390 px. Sulla 2.0.0: suite completa (440 test); 152 lingue confrontate campo per campo con la 1.58.0, dove non cambia nulla tranne il testo nuovo sui quantificatori; scheda *Compose*, guida ed esportazione Markdown nel browser integrato a 390 px. Sulla 2.1.0: suite completa (442 test); motore, dizionario e frasi modello non toccati, quindi nessun confronto tra lingue; esempi provati in 95 lingue; scheda e tutorial nel browser integrato, anche a 390 px e in tema chiaro. Sulla 2.2.0: suite completa (449 test); 152 lingue confrontate campo per campo con la 2.1.0, dove parole, desinenze, frasi e testi non cambiano, si aggiunge solo *need* (in 101) e *must* diventa verbo (in 37); scheda *Compose* e tabelle della grammatica nel browser integrato a 390 px. Sulla 2.3.0: suite completa (460 test); impronte identiche alla 2.2.0 in 152 lingue (seed `g1`, `g2`, `h1`, `h2`); tutte le parole mancanti create in 57 lingue, senza coincidenze con il lessico; scheda *Compose* e lessico nel browser integrato a 390 px. Sulla 2.4.0: suite completa (472 test); motore non toccato, 76 impronte identiche alla 2.3.0; PDF di quattro lingue in A4 e A5 (tre anche in US Letter) con la dimensione del testo misurata nel file; EPUB convertito con Calibre; esportazioni e riapertura del JSON nel browser integrato, barra dei pulsanti a 390 px. Sulla 2.5.0: suite completa (479 test); impronte identiche alla 2.4.0 in 152 lingue (seed `g1`, `g2`, `h1`, `h2`); ascolto di parole, frasi e testi nel browser integrato, anche a 390 px.

Da verificare (autore):
- Firefox e Safari reali, soprattutto "Copy lexicon" in Safari.
- Gli esempi di lingue naturali in `src/grammar/texts.js`, scritti senza fonti, compresi i due testi `determiners.*`, i due `pronouns.*`, i sei `demonstratives.*`, i sei `having.*`, i quattro `copula.*`, `possession.split` e `possession.juxtaposed`.
- Gli elenchi di parole maschili e femminili in `src/morphology/gender.js`.
- Le percentuali dei determinanti e la soglia di 5 nomi per i campi semantici: sono stime.
- La lunghezza dell'articolo suffisso: usa la forma intera di *the*, anche di due sillabe.
- Quali frasi con *we* sono inclusive (`WE_IN` in `tools/sentences/`) e le percentuali dei pronomi.
- La posizione di *there* in *this there*: sempre dopo, in ogni lingua.
- I termini di altezza e visibilità come alternative in "Do not [touch|eat|take] this": il piano parlava solo del terzo termine, e "that out of sight" con *touch* ed *eat* è forzato. Per toglierli basta limitare `whichDemonstrative()` in `src/syntax/realize.js` al sistema a tre termini.
- Le percentuali del possesso per tipo morfologico: sono stime (solo la media sui generi è stata confrontata con WALS 117).
- Il topic come possessore prende la marca di topic (*topic marker*) dove la lingua ne ha una: scelta fatta durante l'implementazione.
- "I have the purse" e "The queen has the brood": posseduto definito, poco naturale con *exist*.
- Le percentuali della copula per tipo morfologico: sono stime (la media sui generi è stata confrontata con WALS 120, *exist* con WALS 119).
- "The heist is tonight": i predicati di tempo seguono i nomi, scelta fatta durante l'implementazione.
- Le percentuali del possesso inalienabile e delle classi di nomi: sono stime (solo la media sui generi è stata confrontata con WALS 59).
- L'elenco dei nomi inalienabili in `src/syntax/alienability.js`: *ancestor*, *descendant*, *kinswoman*, i parenti adottivi e affidatari e *co-wife* sono alienabili.
- L'ambiguità di "I hand" nelle isolanti senza articoli, soprattutto con il topic come possessore ("I, hand exists").
- "A heart of stone" e "a hand of iron": *of* indica la materia, ma prende la costruzione del possesso, anche inalienabile ("heart-his stone").
- Le percentuali del plurale nelle isolanti: sono stime, non confrontate con WALS 33 e 34.
- I tre testi `number.word`, `number.repeat` e `number.none` in `src/grammar/texts.js`, con esempi scritti senza fonti.
- *God* e *spirit* trattati come persone davanti alla parola di plurale: scelta fatta durante l'implementazione.
- Le percentuali della reduplicazione: sono stime (circa 62% delle lingue sulla media dei generi, contro l'85% di WALS 27, che conta tutte le funzioni).
- I quattro testi `reduplication.*` in `src/grammar/texts.js`: gli esempi (*beyaz, bembeyaz*; *orang-orang*) sono scritti senza fonti; la frase su Europa occidentale e parziale/totale viene da WALS 27.
- *Very* sempre prima dell'aggettivo e *again* sempre in fondo alla frase, qualunque sia l'ordine: scelta fatta durante l'implementazione.
- GB159: passata a "generata" per il plurale con il nome ripetuto.
- Le percentuali di domande e comparativi per tipo morfologico: sono stime (le medie sui generi sono state confrontate con WALS 116, 92 e 121).
- I cinque testi `questions.*`, i quattro `comparison.*` e `adjectives.plain` in `src/grammar/texts.js`: esempi di lingue naturali e aree geografiche scritti senza fonti.
- Con l'inversione *can* e *not* invariabili si spostano insieme al verbo ("can help you me?"): scelta fatta durante l'implementazione. Dalla 1.56.0 l'ausiliare flesso si sposta da solo, e il *not* invariabile con lui.
- Le coppie di aggettivi contrari in `src/syntax/comparison.js` (*small* è contrario di *large*, *old* di *new*).
- Le due frasi del comparativo sono accostate senza segno di pausa ("road long river short"): scelta fatta durante l'implementazione.
- Le percentuali della persona sul verbo e del riflessivo: sono stime (le medie sui generi sono state confrontate con WALS 102, 104 e 106).
- I testi `verb-structure.prefixing`, `agreement.prefix`, i due `object-agreement.*` e i tre `reflexive.*` in `src/grammar/texts.js`: esempi di lingue naturali scritti senza fonti.
- I prefissi di soggetto cambiano con la classe del verbo, come i suffissi da cui derivano: scelta fatta durante l'implementazione.
- L'oggetto è marcato anche quando è indefinito: scelta fatta durante l'implementazione.
- Le percentuali di passati e ausiliari: sono stime (le medie sui generi sono state confrontate con WALS 66, 67 e 112).
- I testi `tense.distance`, `auxiliaries`, `aspect.one`, `negation.only` e `negation.ability` in `src/grammar/texts.js`: esempi di lingue naturali scritti senza fonti.
- *Be* 60% e *stay* 40% nel progressivo: quota scelta durante l'implementazione.
- Nelle OV le parole invariabili restano prima del verbo principale e gli ausiliari dopo ("not eat have-I"): scelta fatta durante l'implementazione.
- Il remoto nelle flessive ha una sola serie di desinenze per tutte le classi: scelta fatta durante l'implementazione.
- Le percentuali della frase complessa: sono stime. Le medie sui generi (seriali 48%, catene 20%, cambio di soggetto 11%, correlative 13%, logoforico 4%) sono state confrontate con GramBank (53, 29, 17, 12 e 7%): catene, cambio di soggetto e logoforico restano sotto.
- I testi `relative.*`, `serial`, `chaining.*` e `logophor` in `src/grammar/texts.js`: esempi di lingue naturali e aree geografiche scritti senza fonti (il pronome *yè* dell'ewe viene da GramBank).
- L'inglese delle righe unite dalle catene ("The man came, saw the dog, and the dog ran").
- Gli elenchi di verbi di moto, di trasferimento e di strumenti in `src/syntax/serial.js`.
- La meta di *go* nei verbi seriali tiene il dativo dove c'è: scelta fatta durante l'implementazione.
- Il *that* delle correlative e l'aggettivo detto del logoforico prendono il genere del nome o della persona a cui si riferiscono, non il neutro: scelta fatta durante l'implementazione. *Which* è invariabile.
- I due testi `adjuncts.*` in `src/grammar/texts.js`: giapponese e turco citati senza fonti.
- Con l'oggetto sul verbo anche con i nomi, il verbo segna anche *what*: scelta fatta durante l'implementazione.
- Nei racconti i luoghi hanno l'adposizione anche dove c'è il caso ("to the village" al nominativo con *to*), nelle frasi modello no: incoerenza precedente alla 1.58.0, lasciata così per scelta dell'autore.
- La tabella delle reggenze in `src/syntax/government.js`: 998 verbi classificati senza fonti.
- *All* fuori da articolo e possessivo ("all the dogs"), sullo stesso lato dei numerali anche quando stanno dopo il nome ("dogs the all").
- *For* con il dativo; *about, against, without* e simili con il nome nel caso base: scelte fatte durante l'implementazione.
- Con *have* al genitivo e un quantificatore si usa la costruzione locativa: scelta fatta durante l'implementazione.
- Il comparativo a due frasi negato nega entrambe ("man large not, I small not").
- Il testo `quantifiers` in `src/grammar/texts.js`, scritto senza fonti.
- Le quote di *must* come ausiliare: sono quelle di *can*, stime non confrontate con una fonte.
- I due testi `necessity.*` in `src/grammar/texts.js`: italiano e tedesco citati senza fonti.
- *Must* invariabile sta prima del verbo anche nelle OV; con un ausiliare in fondo l'ordine è "must sleep will-we": conseguenza della regola della 1.56.0.
- *Never* con *must* sta nel posto degli avverbi, fuori dal gruppo verbale: la lettura di divieto ("was never allowed to") è solo nell'inglese.
- L'inglese del compositore (`src/compose/english.js`): plurali e passati di nomi e verbi rari; *he* per le persone di sesso non detto dal nome.
- La plausibilità di derivati e composti creati su richiesta, il genere dei nomi nuovi e l'effetto delle parole ereditate per concetti moderni.
- Un aggettivo creato su richiesta può diventare il contrario nei comparativi a due frasi: conseguenza accettata durante l'implementazione.
- La stampa in PDF da Firefox e Safari, e l'EPUB su un lettore vero (provato solo con Calibre).
- L'ordine dei capitoli della grammatica esportata e i titoli delle parti.
- L'ascolto su Safari (computer e iPhone) e Firefox.
- Dove cadono le pause: nessuna prima di una completiva con *that* e di una relativa normale; sempre attorno alle avverbiali, anche brevi.
- I casi dubbi (⚠) di `docs/grambank.md`.

### Piano: GramBank
`docs/grambank.md` confronta il programma con le 195 feature: stato, file e difficoltà. Quando una versione ne cambia qualcuna, aggiorna righe e totali. L'ordine qui sotto è una proposta: prima di ogni blocco l'autore lo conferma e approva le scelte linguistiche; niente codice prima del suo sì.

1. Correzioni: fatto (1.45.1).
2. Accordo dei determinanti e articolo posposto: fatto (1.46.0).
3. Pronomi: fatto (1.47.0). Dimostrativi: fatto (1.48.0).
4. Possesso predicativo (GB250, 252, 253, 254, 256): fatto (1.49.0). Copula (GB117): fatto (1.50.0). Possesso inalienabile (GB059): fatto (1.51.0).
5. Plurale nelle isolanti (GB318): fatto (1.52.0). Reduplicazione (GB158, 159, 160): fatto (1.53.0).
6. Domande e comparativi (GB257, 260, 264, 285, 286, 265, 270): fatto (1.54.0).
7. Persona sul verbo, riflessivo e reciproco (GB090, 092, 093, 094, 114, 115): fatto (1.55.0). Più passati (GB309) e ausiliari flessi (GB119, 120, 121, 298): fatto (1.56.0).
8. Frase complessa (GB118, 150, 151, 167, 330): fatto (1.57.0). I blocchi del piano sono finiti.

Da rimandare: GB116, 129, 291, 329, 336. GB402 richiede una riga sola e può entrare in qualunque versione.

### Idee rimandate
- Più futuri; ottativo con ausiliare; participi e infiniti con desinenza propria.
- Verbi semitici coniugati per schemi; consonanti doppie e vocali lunghe.
- Pronomi di terza persona secondo il genere grammaticale; accordo di genere nei verbi e nei possessivi; articolo suffisso che passa all'aggettivo (bulgaro, rumeno).
- Reduplicazione: diminutivo, distributivo sui numerali, durativo.
- Domande: inversione con *who* e *what*, "V-not-V" (GB297). Comparativi: superlativo, uguaglianza, *less*.
- Plurale associativo (GB046); parole di singolare e duale (GB316, 317).
- Genere in prima persona (GB197); frasi rivolte a una donna, per mostrare il *you* femminile; *mine* e *ours* inclusivi ed esclusivi.
- Dimostrativi: *here* e *there* con gli stessi termini, forme plurali da soli (*these are good*), termini aggiuntivi nei testi.
- Selettori per sistema di genere, armonia, posizione dell'articolo, pronomi e dimostrativi, oggi decisi dal seed.
- Registro cortese/onorifico; fusione di due generi linguistici; parole bloccabili o modificabili; famiglie lessicali più ricche.

### Proposte a lungo termine (da approvare)
- **Pronuncia delle frasi:** fatto (2.5.0). Restano i toni, proposti per la 2.6.0.
- **Compositore di frasi:** fatto (2.0.0), con le parole create su richiesta (2.3.0). Le costruzioni nuove vanno scritte da subito come funzioni usabili con parole qualsiasi, e aggiunte al modulo.
- **Albero di famiglia:** più discendenti della stessa madre, a più livelli. Dopo il compositore.
- **Regola per MAJOR:** approvata, vedi le decisioni.
