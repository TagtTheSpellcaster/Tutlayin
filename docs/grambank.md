# Tutlayin e le 195 feature di GramBank

Confronto tra il questionario di GramBank e Tutlayin 1.45.0. L'analisi riguarda la 1.45.0; le cinque incongruenze trovate sono state corrette nella 1.45.1, e le voci GB054, GB073, GB130 e GB521 sono aggiornate a quella versione. Le voci GB022, 023, 171, 172, 185, 186 e 198 sono aggiornate alla 1.46.0; le voci GB028, 030, 031 e 196 alla 1.47.0; le voci GB035, 036 e 037 alla 1.48.0; le voci GB250, 252, 253, 254 e 256 alla 1.49.0; le voci GB117 e GB126 alla 1.50.0; le voci GB059 e GB433 alla 1.51.0; la voce GB318 alla 1.52.0; le voci GB158, 159 e 160 alla 1.53.0; le voci GB257, 260, 262, 263, 264, 265, 266, 270, 273, 285 e 286 alla 1.54.0; le voci GB090, 092, 093, 094, 114, 115, 305 e 306 alla 1.55.0; le voci GB084, 107, 119, 120, 121, 298, 299, 309 e 520 alla 1.56.0; le voci GB118, 150, 151, 167 e 330 alla 1.57.0.

**Fonte.** `cldf/parameters.csv` del repository [grambank/grambank](https://github.com/grambank/grambank), commit `37f73da` (13 aprile 2026). Identificativi e domande sono gli stessi della versione 1.0.3. Le domande sono riportate in inglese, come nell'originale. Identificativi e domande: © autori di GramBank (Skirgård et al. 2023, [doi:10.1126/sciadv.adg6175](https://doi.org/10.1126/sciadv.adg6175)), licenza [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); stato, note e analisi sono aggiunte di Tutlayin.

## Risultato

| Stato | Feature | Difficoltà di ciò che manca |
|---|---|---|
| generata | 137 | – |
| in parte | 9 | 7 facili, 2 medie |
| assente | 49 | 20 facili, 25 medie, 4 difficili |

Tra le generate, 12 hanno sempre lo stesso valore in ogni lingua: GB027, GB047, GB048, GB049, GB071, GB134, GB135, GB136, GB140, GB187, GB305, GB306. Qui manca la variazione, non la costruzione.

## Come leggere la tabella

- **generata**: almeno una parte delle lingue ha il tratto e lo mostra in paradigmi, lessico derivato o frasi.
- **in parte**: il tratto è limitato, sta solo nel lessico, oppure nasce per caso.
- **assente**: nessuna lingua può averlo.
- **Valori**: codici GramBank che una lingua generata può ricevere. `0/1` = varia; `1 fisso` = uguale in tutte. Per gli ordini (GB024, 025, 065, 130, 193) 1 = numerale, dimostrativo, possessore, soggetto o aggettivo in prima posizione; 2 = in seconda; 3 = entrambi gli ordini.
- **File**: chi gestisce il tratto oppure, se è assente, dove andrebbe aggiunto.
- **Difficoltà**: *facile* = estende un meccanismo esistente; *media* = nuovo meccanismo o modifiche a più moduli; *difficile* = nuovi dati nel dizionario o ristrutturazione del motore. È una stima, e non comprende guida, descrizione, esportazioni e test, necessari in ogni caso.
- **⚠**: classificazione dubbia, da verificare.

## Metodo e limiti

Ogni voce è stata confrontata con il codice. Per le feature ambigue è stata letta anche la procedura di codifica di GramBank. Ordini, casi, accordo, negazione, comparativi, numerali, diatesi e suppletivismo sono stati controllati anche su 168 lingue generate, con opzioni scelte per coprire le combinazioni; derivazione e genere anche su 76 lingue dei vari generi. Le frequenze citate dipendono da questi campioni, non dalla distribuzione normale delle lingue.

Le assenze si basano sulla lettura del codice e del dizionario. Le classificazioni linguistiche restano da confermare dall'autore.

## Incongruenze trovate

Emerse durante il controllo della 1.45.0 e descritte com'erano allora. Tutte corrette nella 1.45.1: per il tempo sono stati corretti i testi, senza aggiungere particelle; l'opzione `partitive` è stata tolta.

1. **Tempo nelle lingue isolanti (GB521).** Presente, passato e futuro danno la stessa frase in tutte le 42 lingue isolanti provate. La scheda Description afferma invece che il tempo è marcato con particelle ([describe.js](../src/description/describe.js)); la guida è più prudente ("or are left to context").
2. **Ordine imposto dai modelli di frase (GB130).** 66 frasi su 517 fissano la sequenza con `seq`. "Tomorrow we travel" esce SV anche nelle lingue VSO, VOS e OVS, e gli imperativi mettono sempre il verbo prima dell'oggetto, anche nelle lingue OV.
3. **Pronomi senza caso (GB073).** Nelle lingue flessive con genere, *he, she, we, they* non prendono desinenze di caso: [inflect.js](../src/morphology/inflect.js) cerca la desinenza "senza genere", che in quelle lingue non esiste. Nelle flessive senza genere il caso c'è.
4. **Genere delle piante (GB054).** La soglia del 3% dei nomi esclude quasi sempre il campo `plants`: nei campioni le piante sono tra lo 0,1% e il 3,8% dei nomi.
5. **Articolo partitivo.** L'opzione `partitive` si comporta come `both`: nessun partitivo viene generato, ma la descrizione lo dichiara.

## Casi dubbi

17 voci: GB042, GB047, GB048, GB049, GB053, GB065, GB071, GB073, GB079, GB098, GB126, GB136, GB140, GB187, GB321, GB401, GB408. Il motivo è nelle note. Quelle che dipendono di più da una scelta di analisi:

- **GB047, 048, 049, 187**: un affisso regolare ma limitato alle coppie del dizionario è "produttivo"?
- **GB071, 098, 408**: *I/me* va contato come caso suppletivo? Se sì, ogni lingua ha un residuo di allineamento accusativo, anche quelle ergative.
- **GB042**: una desinenza fusa singolare+caso è una marca di singolare?
- **GB321**: quanti nomi imprevedibili fanno una "classe ampia"?

## Ordine di priorità proposto

Criterio: prima gli errori, poi ciò che si nota di più in poche frasi di romanzo rispetto al lavoro richiesto. Decide l'autore.

| # | Blocco | Feature | Perché |
|---|---|---|---|
| 1 | Correzioni (fatte, 1.45.1) | GB521, 130, 073, 054, partitivo | Il programma dichiarava cose che non fa, o si contraddiceva. |
| 2 | Accordo dei determinanti (fatto, 1.46.0) | GB171, 172, 185, 186, 198; posizione dell'articolo GB023 | Visibile in quasi ogni frase, un solo meccanismo. |
| 3a | Pronomi (fatto, 1.47.0) | GB028, 031, 196; valore 0 per GB030 | Molto caratterizzanti nei dialoghi. GB197 rimandata: la prima persona soggetto cade quasi sempre. |
| 3b | Dimostrativi (fatto, 1.48.0) | GB035, 036, 037 | Come sopra. |
| 4a | Possesso predicativo (fatto, 1.49.0) | GB252, 253, 254, 256; valore 0 per GB250 | Fino alla 1.48.0 ogni lingua diceva "I have" come l'inglese. |
| 4b | Copula (fatto, 1.50.0) | valore 0 per GB117 | Fino alla 1.49.0 ogni lingua diceva "X is Y" come l'inglese. |
| 4c | Possesso inalienabile (fatto, 1.51.0) | valore 0 per GB059 | Fino alla 1.50.0 ogni nome aveva la stessa costruzione. |
| 5a | Plurale nelle isolanti (fatto, 1.52.0) | GB318 | Fino alla 1.51.1 le lingue isolanti non avevano plurale. GB316, 317 e 046 rimandate. |
| 5b | Reduplicazione (fatto, 1.53.0) | GB158, 159, 160 | Fino alla 1.52.0 solo il plurale di alcune isolanti. |
| 6 | Domande e comparativi (fatto, 1.54.0) | GB257, 260, 264, 285, 286, 265, 270 | Fino alla 1.53.0 ogni lingua aveva la particella e un comparativo con *than* o l'ablativo. |
| 7a | Persona sul verbo, riflessivo e reciproco (fatto, 1.55.0) | GB090, 092, 093, 094, 114, 115 | Fino alla 1.54.0 il verbo mostrava solo il soggetto, sempre come suffisso. |
| 7b | Tempi e ausiliari (fatto, 1.56.0) | GB309, 119, 120, 121, 298 | Fino alla 1.55.1 c'era un solo passato e nessun ausiliare flesso. |
| 8 | Frase complessa (fatto, 1.57.0) | GB118, 150, 151, 167, 330 | Fino alla 1.56.0 un solo converbo, nessun verbo seriale e relative sempre accanto al nome. |
| – | Da rimandare | GB116, 129, 291, 329, 336 | Costo alto o resa scarsa nella pagina scritta. |

Le feature non citate qui possono seguire il blocco più vicino. GB402 (suppletivismo di *see*) richiede una sola riga e può entrare in qualunque versione.

## Tabella

| ID | Domanda | Stato | Valori | File | Difficoltà | Note |
|---|---|---|---|---|---|---|
| GB020 | Are there definite or specific articles? | generata | 0/1 | [realize.js](../src/syntax/realize.js), [select.js](../src/lexicon/select.js) | – | Determinante `the`, con l'opzione `articles`. Nessuna distinzione tra definito e specifico. |
| GB021 | Do indefinite nominals commonly have indefinite articles? | generata | 0/1 | [realize.js](../src/syntax/realize.js), [select.js](../src/lexicon/select.js) | – | Determinante `a`, con l'opzione `articles`. |
| GB022 | Are there prenominal articles? | generata | 0/1 | [determiners.js](../src/morphology/determiners.js), [realize.js](../src/syntax/realize.js) | – | L'articolo indefinito precede sempre il nome; dalla 1.46.0 il definito può seguirlo. |
| GB023 | Are there postnominal articles? | generata | 0/1 | [determiners.js](../src/morphology/determiners.js), [realize.js](../src/syntax/realize.js) | – | Dalla 1.46.0: solo articolo definito, come suffisso o parola separata. |
| GB024 | What is the order of numeral and noun in the NP? | generata | 1/2 | [choose.js](../src/numerals/choose.js), [realize.js](../src/syntax/realize.js) | – | Valore 3 (entrambi gli ordini) assente. |
| GB025 | What is the order of adnominal demonstrative and noun? | generata | 1/2 | [info.js](../src/discourse/info.js), [realize.js](../src/syntax/realize.js) | – | Valore 3 assente. |
| GB026 | Can adnominal property words occur discontinuously? | assente | 0 | [realize.js](../src/syntax/realize.js) | media | L'aggettivo è costruito dentro il sintagma nominale. |
| GB027 | Are nominal conjunction and comitative expressed by different elements? | generata | 1 fisso | [realize.js](../src/syntax/realize.js) | – | `and` è sempre distinto da `with`. Il comitativo però coincide sempre con lo strumentale. |
| GB028 | Is there a distinction between inclusive and exclusive? | generata | 0/1 | [pronouns.js](../src/morphology/pronouns.js) | – | 30% delle lingue. Anche nelle desinenze verbali e nei possessivi. |
| GB030 | Is there a gender distinction in independent 3rd person pronouns? | generata | 0/1 | [pronouns.js](../src/morphology/pronouns.js) | – | Sempre 1 nelle lingue con genere; 0 in tre quarti delle altre, dove *he* e *she* sono una parola sola. |
| GB031 | Is there a dual or unit augmented form (in addition to plural or augmented) for all person categories in the pronoun system? | generata | 0/1 | [pronouns.js](../src/morphology/pronouns.js), [affixes.js](../src/morphology/affixes.js) | – | Per tutte le persone, nei pronomi liberi e nell'accordo verbale, nelle lingue con il duale; solo nei pronomi in alcune isolanti. |
| GB035 | Are there three or more distance contrasts in demonstratives? | generata | 0/1 | [demonstratives.js](../src/morphology/demonstratives.js), [realize.js](../src/syntax/realize.js) | – | Dalla 1.48.0; 30% delle lingue, terzo termine vicino a chi ascolta o molto lontano. |
| GB036 | Do demonstratives show an elevation distinction? | generata | 0/1 | [demonstratives.js](../src/morphology/demonstratives.js), [realize.js](../src/syntax/realize.js) | – | Dalla 1.48.0; 7% delle lingue, *that* + *up/down*. |
| GB037 | Do demonstratives show a visible-nonvisible distinction? | generata | 0/1 | [demonstratives.js](../src/morphology/demonstratives.js), [realize.js](../src/syntax/realize.js) | – | Dalla 1.48.0; 8% delle lingue, radice propria per ciò che non si vede. |
| GB038 | Are there demonstrative classifiers? | assente | 0 | [system.js](../src/numerals/system.js), [realize.js](../src/syntax/realize.js) | media | I classificatori esistono solo con i numerali. |
| GB039 | Is there nonphonological allomorphy of noun number markers? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [classes.js](../src/morphology/classes.js), [rootpattern.js](../src/morphology/rootpattern.js) | – | Classi flessive del nome e plurali fratti. |
| GB041 | Are there several nouns (more than three) which are suppletive for number? | assente | 0 | [classes.js](../src/morphology/classes.js) | facile | `buildSuppletion` tratta solo verbi e aggettivi. |
| GB042 | Is there productive overt morphological singular marking on nouns? | in parte | 0/1 | [affixes.js](../src/morphology/affixes.js) | facile | ⚠ Solo desinenze fuse singolare+caso delle lingue flessive; il caso base è a zero. Dubbio se contino come marca di singolare. |
| GB043 | Is there productive morphological dual marking on nouns? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | – |  |
| GB044 | Is there productive morphological plural marking on nouns? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | – |  |
| GB046 | Is there an associative plural marker for nouns? | assente | 0 | [affixes.js](../src/morphology/affixes.js), [realize.js](../src/syntax/realize.js) | facile | Un affisso in più e almeno una frase che lo usi. |
| GB047 | Is there a productive morphological pattern for deriving an action/state noun from a verb? | generata | 1 fisso | [derive.js](../src/derivation/derive.js) | – | ⚠ Affisso regolare, ma applicato solo alle coppie elencate in `derivations.json` (circa 14 per lingua). Produttività da valutare. |
| GB048 | Is there a productive morphological pattern for deriving an agent noun from a verb? | generata | 1 fisso | [derive.js](../src/derivation/derive.js) | – | ⚠ Come GB047 (circa 17 da verbi per lingua). |
| GB049 | Is there a productive morphological pattern for deriving an object noun from a verb? | generata | 1 fisso | [derive.js](../src/derivation/derive.js) | – | ⚠ Tipo *result*, circa 8 da verbi per lingua. Mescola oggetto e risultato. |
| GB051 | Is there a gender/noun class system where sex is a factor in class assignment? | generata | 0/1 | [gender.js](../src/morphology/gender.js) | – | Il sesso conta in ogni lingua con genere. |
| GB052 | Is there a gender/noun class system where shape is a factor in class assignment? | assente | 0 | [gender.js](../src/morphology/gender.js) | media | Il dizionario non marca la forma; esistono solo tre brevi elenchi per i classificatori. |
| GB053 | Is there a gender/noun class system where animacy is a factor in class assignment? | in parte | 0/1 | [gender.js](../src/morphology/gender.js) | facile | ⚠ Le persone di sesso non dichiarato sono maschili per regola; gli animali non formano un gruppo. Nessun genere animato/inanimato. |
| GB054 | Is there a gender/noun class system where plant status is a factor in class assignment? | generata | 0/1 | [gender.js](../src/morphology/gender.js) | – | Dalla 1.45.1: il campo `plants` appartiene a un genere in circa il 15% dei sistemi semantici. |
| GB057 | Are there numeral classifiers? | generata | 0/1 | [choose.js](../src/numerals/choose.js), [system.js](../src/numerals/system.js) | – |  |
| GB058 | Are there possessive classifiers? | assente | 0 | [realize.js](../src/syntax/realize.js), [system.js](../src/numerals/system.js) | media | Riutilizzabile l'impianto dei classificatori numerali. |
| GB059 | Is the adnominal possessive construction different for alienable and inalienable nouns? | generata | 0/1 | [alienability.js](../src/syntax/alienability.js), [realize.js](../src/syntax/realize.js) | – | Dalla 1.51.0. Isolanti e agglutinanti; mai nelle flessive. |
| GB065 | What is the pragmatically unmarked order of adnominal possessor noun and possessed noun? | generata | 1/2 | [realize.js](../src/syntax/realize.js) | – | ⚠ Il possessore nominale segue l'ordine VO/OV, ma *my, your…* precedono sempre: nelle lingue VO non agglutinanti il valore corretto potrebbe essere 3. |
| GB068 | Do core adjectives (defined semantically as property concepts such as value, shape, age, dimension) act like verbs in predicative position? | assente | 0 | [realize.js](../src/syntax/realize.js), [inflect.js](../src/morphology/inflect.js) | media | ⚠ Dalla 1.50.0 l'aggettivo predicativo può stare senza copula, in alcune isolanti a differenza del nome, ma non prende morfologia verbale. |
| GB069 | Do core adjectives (defined semantically as property concepts; value, shape, age, dimension) used attributively require the same morphological treatment as verbs? | assente | 0 | [realize.js](../src/syntax/realize.js) | media | Dipende da GB068. |
| GB070 | Are there morphological cases for non-pronominal core arguments (i.e. S/A/P)? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | – |  |
| GB071 | Are there morphological cases for pronominal core arguments (i.e. S/A/P)? | generata | 1 fisso | [vocabulary.json](../data/vocabulary.json), [inflect.js](../src/morphology/inflect.js) | – | ⚠ *me* e *you* (oggetto) sono sempre radici diverse da *I* e *you*, anche nelle lingue isolanti. *he, she…* prendono il caso regolare. |
| GB072 | Are there morphological cases for oblique non-pronominal NPs (i.e. not S/A/P)? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [realize.js](../src/syntax/realize.js) | – | Con sistema di casi `moderate` o `extensive`. |
| GB073 | Are there morphological cases for independent oblique personal pronominal arguments (i.e. not S/A/P)? | generata | 0/1 | [realize.js](../src/syntax/realize.js), [inflect.js](../src/morphology/inflect.js) | – | ⚠ Solo terza persona e plurali; *me/you* usano sempre l'adposizione. Dalla 1.45.1 anche nelle flessive con genere. |
| GB074 | Are there prepositions? | generata | 0/1 | [realize.js](../src/syntax/realize.js) | – |  |
| GB075 | Are there postpositions? | generata | 0/1 | [realize.js](../src/syntax/realize.js) | – |  |
| GB079 | Do verbs have prefixes/proclitics, other than those that only mark A, S or P (do include portmanteau: A & S + TAM)? | in parte | 0/1 | [derive.js](../src/derivation/derive.js) | media | ⚠ Solo prefissi derivativi (ripetitivo, negativo, eccesso). La flessione è tutta suffissale. |
| GB080 | Do verbs have suffixes/enclitics, other than those that only mark A, S or P (do include portmanteau: A & S + TAM)? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | – |  |
| GB081 | Is there productive infixation in verbs? | assente | 0 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | media |  |
| GB082 | Is there overt morphological marking of present tense on verbs? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js) | – | Solo lingue flessive; nelle agglutinanti il presente è a zero. |
| GB083 | Is there overt morphological marking on the verb dedicated to past tense? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | – |  |
| GB084 | Is there overt morphological marking on the verb dedicated to future tense? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | – | Manca dove il futuro ha un ausiliare (GB121). |
| GB086 | Is a morphological distinction between perfective and imperfective aspect available on verbs? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | – | Suffissi di progressivo e perfetto, solo agglutinanti. Non è una vera opposizione perfettivo/imperfettivo. |
| GB089 | Can the S argument be indexed by a suffix/enclitic on the verb in the simple main clause? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | – |  |
| GB090 | Can the S argument be indexed by a prefix/proclitic on the verb in the simple main clause? | generata | 0/1 | [verb-person.js](../src/morphology/verb-person.js) | – | Dalla 1.55.0: 40% delle agglutinanti VO, 25% delle OV. |
| GB091 | Can the A argument be indexed by a suffix/enclitic on the verb in the simple main clause? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | – |  |
| GB092 | Can the A argument be indexed by a prefix/proclitic on the verb in the simple main clause? | generata | 0/1 | [verb-person.js](../src/morphology/verb-person.js) | – | Dalla 1.55.0, insieme a GB090. |
| GB093 | Can the P argument be indexed by a suffix/enclitic on the verb in the simple main clause? | generata | 0/1 | [verb-person.js](../src/morphology/verb-person.js) | – | Dalla 1.55.0: 60% delle agglutinanti e 20% delle flessive marcano l'oggetto, come suffisso o prefisso. |
| GB094 | Can the P argument be indexed by a prefix/proclitic on the verb in the simple main clause? | generata | 0/1 | [verb-person.js](../src/morphology/verb-person.js) | – | Dalla 1.55.0, solo nelle agglutinanti. Vedi GB093. |
| GB095 | Are variations in marking strategies of core participants based on TAM distinctions? | assente | 0 | [affixes.js](../src/morphology/affixes.js), [realize.js](../src/syntax/realize.js) | media | L'allineamento è unico per lingua. |
| GB096 | Are variations in marking strategies of core participants based on verb classes? | assente | 0 | [affixes.js](../src/morphology/affixes.js), [realize.js](../src/syntax/realize.js) | media |  |
| GB098 | Are variations in marking strategies of core participants based on person distinctions? | in parte | 0/1 | [vocabulary.json](../data/vocabulary.json), [inflect.js](../src/morphology/inflect.js), [realize.js](../src/syntax/realize.js) | media | ⚠ Non voluta: *I/me* distingue S da P anche dove i nomi sono ergativi o senza caso. |
| GB099 | Can verb stems alter according to the person of a core participant? | assente | 0 | [classes.js](../src/morphology/classes.js), [inflect.js](../src/morphology/inflect.js) | facile | La suppletivizzazione dipende solo dal tempo. |
| GB103 | Is there a benefactive applicative marker on the verb (including indexing)? | generata | 0/1 | [valency.js](../src/syntax/valency.js), [affixes.js](../src/morphology/affixes.js) | – | Un solo applicativo per beneficiario e strumento. |
| GB104 | Is there an instrumental applicative marker on the verb (including indexing)? | generata | 0/1 | [valency.js](../src/syntax/valency.js), [affixes.js](../src/morphology/affixes.js) | – | Vedi GB103. |
| GB105 | Can the recipient in a ditransitive construction be marked like the monotransitive patient? | assente | 0 | [realize.js](../src/syntax/realize.js), [frame.js](../src/syntax/frame.js) | facile | Il ricevente ha sempre dativo o *to*. |
| GB107 | Can standard negation be marked by an affix, clitic or modification of the verb? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | – | Solo agglutinanti, senza verbo negativo (GB298). |
| GB108 | Is there directional or locative morphological marking on verbs? | assente | 0 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | media |  |
| GB109 | Is there verb suppletion for participant number? | assente | 0 | [classes.js](../src/morphology/classes.js), [inflect.js](../src/morphology/inflect.js) | facile | Come GB099. |
| GB110 | Is there verb suppletion for tense or aspect? | generata | 0/1 | [classes.js](../src/morphology/classes.js) | – | Servono almeno 3 verbi: 55 delle 126 lingue con flessione. |
| GB111 | Are there conjugation classes? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [classes.js](../src/morphology/classes.js) | – |  |
| GB113 | Are there verbal affixes or clitics that turn intransitive verbs into transitive ones? | generata | 0/1 | [valency.js](../src/syntax/valency.js), [affixes.js](../src/morphology/affixes.js) | – | Causativo e applicativo. |
| GB114 | Is there a phonologically bound reflexive marker on the verb? | generata | 0/1 | [verb-person.js](../src/morphology/verb-person.js) | – | Dalla 1.55.0: 60% delle agglutinanti, 25% delle flessive. |
| GB115 | Is there a phonologically bound reciprocal marker on the verb? | generata | 0/1 | [verb-person.js](../src/morphology/verb-person.js) | – | Dalla 1.55.0: forma unica con il riflessivo o suffisso proprio. |
| GB116 | Do verbs classify the shape, size or consistency of absolutive arguments by means of incorporated nouns, verbal affixes or suppletive verb stems? | assente | 0 | [affixes.js](../src/morphology/affixes.js), [vocabulary.json](../data/vocabulary.json) | difficile | Mancano i dati semantici nel dizionario. |
| GB117 | Is there a copula for predicate nominals? | generata | 0/1 | [copula.js](../src/syntax/copula.js) | – | Dalla 1.50.0. Dove la copula manca solo al presente il valore resta da decidere (⚠). |
| GB118 | Are there serial verb constructions? | generata | 0/1 | [serial.js](../src/syntax/serial.js), [realize.js](../src/syntax/realize.js) | – | Dalla 1.57.0; direzione, destinatario e strumento. Circa 48% delle lingue. |
| GB119 | Can mood be marked by an inflecting word ("auxiliary verb")? | generata | 0/1 | [auxiliaries.js](../src/syntax/auxiliaries.js) | – | *Can* come verbo. L'ottativo resta suffisso o particella. |
| GB120 | Can aspect be marked by an inflecting word ("auxiliary verb")? | generata | 0/1 | [auxiliaries.js](../src/syntax/auxiliaries.js) | – | Perfetto con *have* o *be*, progressivo con *be* o *stay*. |
| GB121 | Can tense be marked by an inflecting word ("auxiliary verb")? | generata | 0/1 | [auxiliaries.js](../src/syntax/auxiliaries.js) | – | Futuro con *go* o con un verbo proprio. |
| GB122 | Is verb compounding a regular process? | assente | 0 | [derive.js](../src/derivation/derive.js) | media | Nessun composto verbale in 168 lingue. |
| GB123 | Are there verb-adjunct (aka light-verb) constructions? | assente | 0 | [derive.js](../src/derivation/derive.js), [vocabulary.json](../data/vocabulary.json) | media |  |
| GB124 | Is incorporation of nouns into verbs a productive intransitivizing process? | assente | 0 | [valency.js](../src/syntax/valency.js), [realize.js](../src/syntax/realize.js) | media |  |
| GB126 | Is there an existential verb? | in parte | 1 fisso | [vocabulary.json](../data/vocabulary.json) | facile | *exist* è sempre nel lessico e diverso dalla copula; dalla 1.49.0 compare nel possesso, dalla 1.50.0 nei luoghi di alcune lingue senza copula. |
| GB127 | Are different posture verbs used obligatorily depending on an inanimate locatum's shape or position (e.g. 'to lie' vs. 'to stand')? | assente | 0 | [realize.js](../src/syntax/realize.js), [vocabulary.json](../data/vocabulary.json) | media | La locazione usa sempre la copula. |
| GB129 | Is there a notably small number, i.e. about 100 or less, of verb roots in the language? | assente | 0 | [select.js](../src/lexicon/select.js) | difficile | Sempre più di 100 radici verbali; richiede prima GB123. |
| GB130 | What is the pragmatically unmarked order of S and V in intransitive clauses? | generata | 1/2 | [realize.js](../src/syntax/realize.js) | – | Dalla 1.45.1 vale per tutte le frasi. |
| GB131 | Is a pragmatically unmarked constituent order verb-initial for transitive clauses? | generata | 0/1 | [spec.js](../src/spec.js), [realize.js](../src/syntax/realize.js) | – |  |
| GB132 | Is a pragmatically unmarked constituent order verb-medial for transitive clauses? | generata | 0/1 | [spec.js](../src/spec.js), [realize.js](../src/syntax/realize.js) | – |  |
| GB133 | Is a pragmatically unmarked constituent order verb-final for transitive clauses? | generata | 0/1 | [spec.js](../src/spec.js), [realize.js](../src/syntax/realize.js) | – |  |
| GB134 | Is the order of constituents the same in main and subordinate clauses? | generata | 1 fisso | [realize.js](../src/syntax/realize.js) | – | Manca un ordine diverso nelle subordinate. |
| GB135 | Do clausal objects usually occur in the same position as nominal objects? | generata | 1 fisso | [realize.js](../src/syntax/realize.js) | – | La completiva sta sempre al posto dell'oggetto. |
| GB136 | Is the order of core argument (i.e. S/A/P) constituents fixed? | generata | 1 fisso | [realize.js](../src/syntax/realize.js), [info.js](../src/discourse/info.js) | – | ⚠ Ordine fisso. Topic e focus possono anteporre un costituente, ma solo in frasi pragmaticamente marcate. |
| GB137 | Can standard negation be marked clause-finally? | generata | 0/1 | [realize.js](../src/syntax/realize.js), [inflect.js](../src/morphology/inflect.js) | – | Come suffisso nelle agglutinanti a verbo finale; la particella precede sempre il verbo. |
| GB138 | Can standard negation be marked clause-initially? | generata | 0/1 | [realize.js](../src/syntax/realize.js) | – | Particella nelle lingue isolanti e flessive a verbo iniziale. |
| GB139 | Is there a difference between imperative (prohibitive) and declarative negation constructions? | generata | 0/1 | [local.js](../src/syntax/local.js), [realize.js](../src/syntax/realize.js) | – |  |
| GB140 | Is verbal predication marked by the same negator as all of the following types of predication: locational, existential and nominal? | generata | 1 fisso | [realize.js](../src/syntax/realize.js) | – | ⚠ Il negatore è unico, ma nessuna frase contiene un esistenziale negato. |
| GB146 | Is there a morpho-syntactic distinction between predicates expressing controlled versus uncontrolled events or states? | assente | 0 | [realize.js](../src/syntax/realize.js), [frame.js](../src/syntax/frame.js) | media | Il ruolo `experiencer` esiste già nei frame, ma è trattato come un agente. |
| GB147 | Is there a morphological passive marked on the lexical verb? | generata | 0/1 | [valency.js](../src/syntax/valency.js), [affixes.js](../src/morphology/affixes.js) | – |  |
| GB148 | Is there a morphological antipassive marked on the lexical verb? | generata | 0/1 | [valency.js](../src/syntax/valency.js), [affixes.js](../src/morphology/affixes.js) | – | Solo agglutinanti ergative. |
| GB149 | Is there a morphologically marked inverse on verbs? | assente | 0 | [valency.js](../src/syntax/valency.js), [realize.js](../src/syntax/realize.js) | media |  |
| GB150 | Is there clause chaining? | generata | 0/1 | [chaining.js](../src/syntax/chaining.js), [texts.js](../src/discourse/texts.js) | – | Dalla 1.57.0; fino a tre frasi, nei racconti delle agglutinanti con il converbo. Circa 20% delle lingue. |
| GB151 | Is there an overt verb marker dedicated to signalling coreference or noncoreference between the subject of one clause and an argument of an adjacent clause ("switch reference")? | generata | 0/1 | [chaining.js](../src/syntax/chaining.js), [inflect.js](../src/morphology/inflect.js) | – | Dalla 1.57.0; un suffisso per il soggetto diverso, il converbo per lo stesso, solo nelle catene. Circa 11% delle lingue. |
| GB152 | Is there a morphologically marked distinction between simultaneous and sequential clauses? | generata | 0/1 | [subordination.js](../src/syntax/subordination.js), [affixes.js](../src/morphology/affixes.js) | – | Suffisso *while* nelle agglutinanti con subordinatori suffissali. |
| GB155 | Are causatives formed by affixes or clitics on verbs? | generata | 0/1 | [valency.js](../src/syntax/valency.js), [affixes.js](../src/morphology/affixes.js) | – |  |
| GB156 | Is there a causative construction involving an element that is unmistakably grammaticalized from a verb for 'to say'? | assente | 0 | [valency.js](../src/syntax/valency.js), [vocabulary.json](../data/vocabulary.json) | facile |  |
| GB158 | Are verbs reduplicated? | generata | 0/1 | [reduplication.js](../src/morphology/reduplication.js), [inflect.js](../src/morphology/inflect.js) | – | Dalla 1.53.0, valore iterativo: 60% delle isolanti, 55% delle agglutinanti, 25% delle flessive. |
| GB159 | Are nouns reduplicated? | generata | 0/1 | [plural.js](../src/syntax/plural.js), [rootpattern.js](../src/morphology/rootpattern.js) | – | Dalla 1.52.0 il plurale di alcune isolanti ripete il nome intero: è produttivo, quindi basta per il valore 1. Il diminutivo semitico che ripete due consonanti della radice (`1V2V32V3`) resta un caso dubbio, ma non decide il valore. |
| GB160 | Are elements apart from verbs or nouns reduplicated? | generata | 0/1 | [reduplication.js](../src/morphology/reduplication.js), [inflect.js](../src/morphology/inflect.js) | – | Dalla 1.53.0, aggettivi con valore intensivo: 65% delle isolanti, 45% delle agglutinanti, 30% delle flessive. |
| GB165 | Is there productive morphological trial marking on nouns? | assente | 0 | [spec.js](../src/spec.js), [affixes.js](../src/morphology/affixes.js) | facile | Come il duale, ma tocca anche numerali e pagine. |
| GB166 | Is there productive morphological paucal marking on nouns? | assente | 0 | [spec.js](../src/spec.js), [affixes.js](../src/morphology/affixes.js) | facile | Come GB165. |
| GB167 | Is there a logophoric pronoun? | generata | 0/1 | [logophor.js](../src/syntax/logophor.js) | – | Dalla 1.57.0; solo singolare e soggetto. Circa 4% delle lingue. |
| GB170 | Can an adnominal property word agree with the noun in gender/noun class? | generata | 0/1 | [inflect.js](../src/morphology/inflect.js), [realize.js](../src/syntax/realize.js) | – |  |
| GB171 | Can an adnominal demonstrative agree with the noun in gender/noun class? | generata | 0/1 | [determiners.js](../src/morphology/determiners.js), [realize.js](../src/syntax/realize.js) | – | Dalla 1.46.0; non nelle isolanti. |
| GB172 | Can an article agree with the noun in gender/noun class? | generata | 0/1 | [determiners.js](../src/morphology/determiners.js), [realize.js](../src/syntax/realize.js) | – | Dalla 1.46.0; non nelle isolanti. |
| GB177 | Can the verb carry a marker of animacy of argument, unrelated to any gender/noun class of the argument visible in the NP domain? | assente | 0 | [inflect.js](../src/morphology/inflect.js), [realize.js](../src/syntax/realize.js) | media |  |
| GB184 | Can an adnominal property word agree with the noun in number? | generata | 0/1 | [inflect.js](../src/morphology/inflect.js), [realize.js](../src/syntax/realize.js) | – |  |
| GB185 | Can an adnominal demonstrative agree with the noun in number? | generata | 0/1 | [determiners.js](../src/morphology/determiners.js), [realize.js](../src/syntax/realize.js) | – | Dalla 1.46.0; non nelle isolanti. |
| GB186 | Can an article agree with the noun in number? | generata | 0/1 | [determiners.js](../src/morphology/determiners.js), [realize.js](../src/syntax/realize.js) | – | Dalla 1.46.0; non nelle isolanti. |
| GB187 | Is there any productive diminutive marking on the noun (exclude marking by system of nominal classification only)? | generata | 1 fisso | [derive.js](../src/derivation/derive.js), [rootpattern.js](../src/morphology/rootpattern.js) | – | ⚠ Affisso regolare ma limitato alle coppie del dizionario (circa 9 per lingua). |
| GB188 | Is there any productive augmentative marking on the noun (exclude marking by system of nominal classification only)? | assente | 0 | [derive.js](../src/derivation/derive.js) | facile | Il tipo *excess* non è un accrescitivo. |
| GB192 | Is there a gender system where a noun's phonological properties are a factor in class assignment? | generata | 0/1 | [gender.js](../src/morphology/gender.js) | – | Sistema `formal`. |
| GB193 | What is the order of adnominal property word and noun? | generata | 1/2 | [spec.js](../src/spec.js), [realize.js](../src/syntax/realize.js) | – | Valore 3 assente. |
| GB196 | Is there a male/female distinction in 2nd person independent pronouns? | generata | 0/1 | [pronouns.js](../src/morphology/pronouns.js) | – | 10% delle lingue con genere. Solo in tabelle e guida: le frasi usano il maschile. |
| GB197 | Is there a male/female distinction in 1st person independent pronouns? | assente | 0 | [vocabulary.json](../data/vocabulary.json), [realize.js](../src/syntax/realize.js) | facile |  |
| GB198 | Can an adnominal numeral agree with the noun in gender/noun class? | generata | 0/1 | [determiners.js](../src/morphology/determiners.js), [realize.js](../src/syntax/realize.js) | – | Dalla 1.46.0: solo lingue flessive, *uno* o *uno* e *due*. |
| GB203 | What is the order of the adnominal collective universal quantifier ('all') and the noun? | assente | 0 | [vocabulary.json](../data/vocabulary.json), [realize.js](../src/syntax/realize.js) | facile | *all* è nel lessico, ma nessuna regola lo colloca nel sintagma. |
| GB204 | Do collective ('all') and distributive ('every') universal quantifiers differ in their forms or their syntactic positions? | in parte | 1 fisso | [vocabulary.json](../data/vocabulary.json) | facile | *all* e *every* sono sempre parole diverse nel lessico, mai usate nelle frasi. |
| GB250 | Can predicative possession be expressed with a transitive 'habeo' verb? | generata | 0/1 | [possession.js](../src/syntax/possession.js) | – | Dalla 1.49.0 una strategia per lingua. Quella a topic non ha una feature tra le 195. |
| GB252 | Can predicative possession be expressed with an S-like possessum and a locative-coded possessor? | generata | 0/1 | [possession.js](../src/syntax/possession.js) | – | Dalla 1.49.0. |
| GB253 | Can predicative possession be expressed with an S-like possessum and a dative-coded possessor? | generata | 0/1 | [possession.js](../src/syntax/possession.js) | – | Dalla 1.49.0. |
| GB254 | Can predicative possession be expressed with an S-like possessum and a possessor that is coded like an adnominal possessor? | generata | 0/1 | [possession.js](../src/syntax/possession.js) | – | Dalla 1.49.0. |
| GB256 | Can predicative possession be expressed with an S-like possessor and a possessum that is coded like a comitative argument? | generata | 0/1 | [possession.js](../src/syntax/possession.js) | – | Dalla 1.49.0. |
| GB257 | Can polar interrogation be marked by intonation only? | generata | 0/1 | [questions.js](../src/syntax/questions.js) | – | Dalla 1.54.0: circa il 20% delle lingue. |
| GB260 | Can polar interrogation be indicated by a special word order? | generata | 0/1 | [questions.js](../src/syntax/questions.js) | – | Dalla 1.54.0: verbo prima del soggetto, solo in alcune flessive SVO con copula sempre presente (circa l'1% delle lingue). |
| GB262 | Is there a clause-initial polar interrogative particle? | generata | 0/1 | [questions.js](../src/syntax/questions.js) | – | Dalla 1.54.0 non dipende più solo dall'ordine: 45% delle VO e 8% delle OV con la particella. |
| GB263 | Is there a clause-final polar interrogative particle? | generata | 0/1 | [questions.js](../src/syntax/questions.js) | – | Dalla 1.54.0 non dipende più solo dall'ordine: 40% delle VO e 80% delle OV con la particella. |
| GB264 | Is there a polar interrogative particle that most commonly occurs neither clause-initially nor clause-finally? | generata | 0/1 | [questions.js](../src/syntax/questions.js) | – | Dalla 1.54.0: particella dopo il primo costituente, nel 12-15% delle lingue con la particella. |
| GB265 | Is there a comparative construction that includes a form that elsewhere means 'surpass, exceed'? | generata | 0/1 | [comparison.js](../src/syntax/comparison.js) | – | Dalla 1.54.0: parola propria per *exceed*, 55% delle isolanti. |
| GB266 | Is there a comparative construction that employs a marker of the standard which elsewhere has a locational meaning? | generata | 0/1 | [comparison.js](../src/syntax/comparison.js) | – | Ablativo o, dalla 1.54.0, parola *from*. |
| GB270 | Can comparatives be expressed using two conjoined clauses? | generata | 0/1 | [comparison.js](../src/syntax/comparison.js) | – | Dalla 1.54.0: due frasi accostate con aggettivi contrari. |
| GB273 | Is there a comparative construction with a standard marker that elsewhere has neither a locational meaning nor a 'surpass/exceed' meaning? | generata | 0/1 | [comparison.js](../src/syntax/comparison.js) | – | Parola *than*; dalla 1.54.0 solo in una parte delle lingue. |
| GB275 | Is there a bound comparative degree marker on the property word in a comparative construction? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [classes.js](../src/morphology/classes.js) | – | Suffisso nelle agglutinanti. |
| GB276 | Is there a non-bound comparative degree marker modifying the property word in a comparative construction? | generata | 0/1 | [realize.js](../src/syntax/realize.js) | – | Parola *more*. |
| GB285 | Can polar interrogation be marked by a question particle and verbal morphology? | generata | 0/1 | [questions.js](../src/syntax/questions.js) | – | Dalla 1.54.0: 5% delle agglutinanti. |
| GB286 | Can polar interrogation be indicated by overt verbal morphology only? | generata | 0/1 | [questions.js](../src/syntax/questions.js) | – | Dalla 1.54.0: suffisso finale del verbo, 32% delle agglutinanti. |
| GB291 | Can polar interrogation be marked by tone? | assente | 0 | [words.js](../src/phonology/words.js) | difficile | La fonologia non ha toni. |
| GB296 | Is there a phonologically or morphosyntactically definable class of ideophones that includes ideophones depicting imagery beyond sound? | assente | 0 | [vocabulary.json](../data/vocabulary.json), [words.js](../src/phonology/words.js) | media |  |
| GB297 | Can polar interrogation be indicated by a V-not-V construction? | assente | 0 | [realize.js](../src/syntax/realize.js) | media |  |
| GB298 | Can standard negation be marked by an inflecting word ("auxiliary verb")? | generata | 0/1 | [auxiliaries.js](../src/syntax/auxiliaries.js) | – | Verbo negativo, circa 6% delle lingue sulla media dei generi. |
| GB299 | Can standard negation be marked by a non-inflecting word ("auxiliary particle")? | generata | 0/1 | [realize.js](../src/syntax/realize.js) | – | Lingue isolanti e flessive, senza verbo negativo (GB298). |
| GB300 | Does the verb for 'give' have suppletive verb forms? | generata | 0/1 | [classes.js](../src/morphology/classes.js) | – | Probabilità 15% per lingua con flessione. |
| GB301 | Is there an inclusory construction? | assente | 0 | [realize.js](../src/syntax/realize.js) | media |  |
| GB302 | Is there a phonologically free passive marker ("particle" or "auxiliary")? | generata | 0/1 | [valency.js](../src/syntax/valency.js), [realize.js](../src/syntax/realize.js) | – |  |
| GB303 | Is there a phonologically free antipassive marker ("particle" or "auxiliary")? | generata | 0/1 | [valency.js](../src/syntax/valency.js), [realize.js](../src/syntax/realize.js) | – | Solo lingue ergative. |
| GB304 | Can the agent be expressed overtly in a passive clause? | generata | 0/1 | [frame.js](../src/syntax/frame.js), [realize.js](../src/syntax/realize.js) | – | Sempre possibile dove c'è il passivo. |
| GB305 | Is there a phonologically independent reflexive pronoun? | generata | 1 fisso | [info.js](../src/discourse/info.js), [vocabulary.json](../data/vocabulary.json) | – | Dalla 1.55.0, dove c'è il suffisso (GB114), la parola resta solo come focus o topic. |
| GB306 | Is there a phonologically independent non-bipartite reciprocal pronoun? | generata | 1 fisso | [vocabulary.json](../data/vocabulary.json), [realize.js](../src/syntax/realize.js) | – | *each other* è una radice unica, quindi non bipartita. Dalla 1.55.0, dove c'è il suffisso (GB115), resta solo come focus o topic. |
| GB309 | Are there multiple past or multiple future tenses, distinguishing distance from Time of Reference? | generata | 0/1 | [pasts.js](../src/morphology/pasts.js) | – | Solo passati (recente e remoto, a volte anche di oggi); nessun futuro multiplo. |
| GB312 | Is there overt morphological marking on the verb dedicated to mood? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | – | Imperativo e ottativo, solo agglutinanti. |
| GB313 | Are there special adnominal possessive pronouns that are not formed by an otherwise regular process? | generata | 0/1 | [vocabulary.json](../data/vocabulary.json), [realize.js](../src/syntax/realize.js) | – | *my, your…* sono radici autonome nelle isolanti e flessive. |
| GB314 | Can augmentative meaning be expressed productively by a shift of gender/noun class? | assente | 0 | [gender.js](../src/morphology/gender.js), [derive.js](../src/derivation/derive.js) | media |  |
| GB315 | Can diminutive meaning be expressed productively by a shift of gender/noun class? | assente | 0 | [gender.js](../src/morphology/gender.js), [derive.js](../src/derivation/derive.js) | media |  |
| GB316 | Is singular number regularly marked in the noun phrase by a dedicated phonologically free element? | assente | 0 | [realize.js](../src/syntax/realize.js), [vocabulary.json](../data/vocabulary.json) | facile | GB316–320: un'unica parola di numero nel sintagma. |
| GB317 | Is dual number regularly marked in the noun phrase by a dedicated phonologically free element? | assente | 0 | [realize.js](../src/syntax/realize.js), [vocabulary.json](../data/vocabulary.json) | facile | Vedi GB316. |
| GB318 | Is plural number regularly marked in the noun phrase by a dedicated phonologically free element? | generata | 0/1 | [plural.js](../src/syntax/plural.js), [realize.js](../src/syntax/realize.js) | – | Dalla 1.52.0. Solo isolanti: 60% senza classificatori; 30% con i classificatori, solo con nomi di persona. |
| GB319 | Is trial number regularly marked in the noun phrase by a dedicated phonologically free element? | assente | 0 | [realize.js](../src/syntax/realize.js), [vocabulary.json](../data/vocabulary.json) | facile | Vedi GB316; richiede GB165. |
| GB320 | Is paucal number regularly marked in the noun phrase by a dedicated phonologically free element? | assente | 0 | [realize.js](../src/syntax/realize.js), [vocabulary.json](../data/vocabulary.json) | facile | Vedi GB316; richiede GB166. |
| GB321 | Is there a large class of nouns whose gender/noun class is not phonologically or semantically predictable? | in parte | 0/1 | [gender.js](../src/morphology/gender.js) | facile | ⚠ Nel sistema formale l'ultimo suono predice oggi il 60–90% dei nomi. Dubbio se il resto sia una "classe ampia". |
| GB322 | Is there grammatical marking of direct evidence (perceived with the senses)? | generata | 0/1 | [local.js](../src/syntax/local.js), [realize.js](../src/syntax/realize.js) | – |  |
| GB323 | Is there grammatical marking of indirect evidence (hearsay, inference, etc.)? | generata | 0/1 | [local.js](../src/syntax/local.js), [realize.js](../src/syntax/realize.js) | – |  |
| GB324 | Is there an interrogative verb for content interrogatives (who?, what?, etc.)? | assente | 0 | [vocabulary.json](../data/vocabulary.json), [realize.js](../src/syntax/realize.js) | media |  |
| GB325 | Is there a count/mass distinction in interrogative quantifiers? | in parte | 1 fisso | [vocabulary.json](../data/vocabulary.json) | facile | *how many* e *how much* sempre distinti nel lessico, mai usati nelle frasi. |
| GB326 | Do (nominal) content interrogatives normally or frequently occur in situ? | generata | 0/1 | [local.js](../src/syntax/local.js), [realize.js](../src/syntax/realize.js) | – |  |
| GB327 | Can the relative clause follow the noun? | generata | 0/1 | [realize.js](../src/syntax/realize.js) | – | Sempre legata all'ordine VO. |
| GB328 | Can the relative clause precede the noun? | generata | 0/1 | [realize.js](../src/syntax/realize.js) | – | Sempre legata all'ordine OV. |
| GB329 | Are there internally-headed relative clauses? | assente | 0 | [realize.js](../src/syntax/realize.js) | difficile | La testa è costruita fuori dalla relativa. |
| GB330 | Are there correlative relative clauses? | generata | 0/1 | [relative.js](../src/syntax/relative.js), [realize.js](../src/syntax/realize.js) | – | Dalla 1.57.0; unica strategia dove c'è. Circa 13% delle lingue. |
| GB331 | Are there non-adjacent relative clauses? | assente | 0 | [realize.js](../src/syntax/realize.js) | media |  |
| GB333 | Is there a decimal numeral system? | generata | 0/1 | [system.js](../src/numerals/system.js) | – |  |
| GB334 | Is there synchronic evidence for any element of a quinary numeral system? | generata | 0/1 | [system.js](../src/numerals/system.js) | – |  |
| GB335 | Is there synchronic evidence for any element of a vigesimal numeral system? | generata | 0/1 | [system.js](../src/numerals/system.js) | – |  |
| GB336 | Is there a body-part tallying system? | assente | 0 | [choose.js](../src/numerals/choose.js), [system.js](../src/numerals/system.js) | media | Il README lo elenca tra i sistemi non realizzati. |
| GB400 | Are all person categories neutralized in some voice, tense, aspect, mood and/or negation? | assente | 0 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | facile | L'imperativo e le forme dipendenti non contano. |
| GB401 | Is there a class of patient-labile verbs? | in parte | 0/1 | [sentences](../tools/sentences), [realize.js](../src/syntax/realize.js) | facile | ⚠ Non voluta: *burn* e *open*, transitivi nel dizionario, compaiono intransitivi in frasi di alcuni generi ("The portal opens"). |
| GB402 | Does the verb for 'see' have suppletive verb forms? | assente | 0 | [classes.js](../src/morphology/classes.js) | facile | Una riga nell'elenco di `buildSuppletion`. |
| GB403 | Does the verb for 'come' have suppletive verb forms? | generata | 0/1 | [classes.js](../src/morphology/classes.js) | – | Probabilità 35% per lingua con flessione. |
| GB408 | Is there any accusative alignment of flagging? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [realize.js](../src/syntax/realize.js) | – | ⚠ Se si conta anche *I/me*, il valore sarebbe 1 in ogni lingua. |
| GB409 | Is there any ergative alignment of flagging? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [realize.js](../src/syntax/realize.js) | – |  |
| GB410 | Is there any neutral alignment of flagging? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [realize.js](../src/syntax/realize.js) | – |  |
| GB415 | Is there a politeness distinction in 2nd person forms? | generata | 0/1 | [local.js](../src/syntax/local.js), [realize.js](../src/syntax/realize.js) | – | Plurale di cortesia; nessun pronome dedicato. |
| GB421 | Is there a preposed complementizer in complements of verbs of thinking and/or knowing? | generata | 0/1 | [subordination.js](../src/syntax/subordination.js), [realize.js](../src/syntax/realize.js) | – |  |
| GB422 | Is there a postposed complementizer in complements of verbs of thinking and/or knowing? | generata | 0/1 | [subordination.js](../src/syntax/subordination.js), [realize.js](../src/syntax/realize.js) | – |  |
| GB430 | Can adnominal possession be marked by a prefix on the possessor? | assente | 0 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | facile | I casi sono solo suffissi. |
| GB431 | Can adnominal possession be marked by a prefix on the possessed noun? | assente | 0 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | facile | I possessivi sono solo suffissi. |
| GB432 | Can adnominal possession be marked by a suffix on the possessor? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [realize.js](../src/syntax/realize.js) | – | Genitivo. |
| GB433 | Can adnominal possession be marked by a suffix on the possessed noun? | generata | 0/1 | [affixes.js](../src/morphology/affixes.js), [inflect.js](../src/morphology/inflect.js) | – | Solo agglutinanti. Dalla 1.51.0 anche con possessore nominale, nelle lingue con nomi inalienabili. |
| GB519 | Can mood be marked by a non-inflecting word ("auxiliary particle")? | generata | 0/1 | [realize.js](../src/syntax/realize.js) | – | Particella ottativa *may*. |
| GB520 | Can aspect be marked by a non-inflecting word ("auxiliary particle")? | generata | 0/1 | [realize.js](../src/syntax/realize.js) | – | Progressivo e perfetto, dove non hanno un ausiliare (GB120). |
| GB521 | Can tense be marked by a non-inflecting word ("auxiliary particle")? | assente | 0 | [realize.js](../src/syntax/realize.js), [vocabulary.json](../data/vocabulary.json) | facile | Nelle isolanti il tempo non è marcato e resta al contesto. |
| GB522 | Can the S or A argument be omitted from a pragmatically unmarked clause when the referent is inferrable from context ("pro-drop" or "null anaphora")? | generata | 0/1 | [realize.js](../src/syntax/realize.js) | – | In tutte le lingue con flessione verbale. |

## Riferimento

Domande tratte da GramBank, Max Planck Institute for Evolutionary Anthropology, <https://grambank.clld.org>. Licenza CC BY 4.0.
