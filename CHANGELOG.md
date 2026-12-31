# Changelog

Versioning: `MAJOR.MINOR.PATCH`. MAJOR changes when the program does something of a new kind for its user, or when old language codes can no longer be loaded; MINOR increases for every other new feature (patch resets to 0); PATCH increases for every bug fix. The number lives in `src/version.js` (shown in the page header and written in vocabulary exports); `package.json` must match, and a test checks both and the first entry below.

History before 1.6.0 is reconstructed from the development sessions; it was not tracked release by release.

## 2.10.0
- **Sound changes have no exceptions.** Until now a word that would have become the same as another one kept its older shape, so no language had homonyms. Now every word follows every change, and about 3% of the words share their form with an unrelated one (*bear* and *darkness*, *not* and *wolf*).
- **Words replaced**: where context could not tell the two apart (two words of the grammar, a word and its derivative, two words of one kind and field, a numeral) one of them gives way: a derived word is made again from its base, a noun takes the diminutive affix, any other word gets a new root. The History tab lists both the homonyms and the words replaced; the lexicon, the dictionary, the description and the exports name the twin of a word.
- **Personal endings with the same form**: in 30% of the agglutinating and 60% of the fusional languages two persons share an ending (*second = third* or *first = third* in the plural, *second = third* in the singular of one tense). Sound changes can add others.
- **Subject pronouns** are said where the ending is that of another person too, and dropped elsewhere as before. New topic in the guide, notes and examples in the tables, the description and the exports.
- Fixed: a sound that every word had lost could live on in an ending. It was missing from the inventory of sounds and had no sign in the script, so the Writing tab and the exports of some languages with an abugida failed. Such sounds now count, and are no longer listed as lost.
- Audit: homonyms as a share of the words, words replaced, and persons with the same verb form against chapter 29 of WALS. The absence of shared endings reported in 2.9.0 had been measured on agglutinating languages only.
- Consequence for existing seeds: **nearly every language changes**, in words and endings. A code made before still opens, with the usual warning, and gives the new language. A language saved as JSON is made again from its options, and the program says what differs; to keep an old language as it was, use the files exported with the earlier version.
- Tests: `homonyms.test.mjs`, `syncretism.test.mjs`; tests that wanted every form to be different now want the clashes to be tolerable ones.

## 2.9.0
- **Audit of the generator** (`node tools/audit.mjs`): makes hundreds or thousands of languages, reads 36 traits of each and compares how often they occur, alone and in three combinations, with 32 chapters of WALS and three features of Grambank. It also counts the languages against five known implications, shows which traits go together, and measures each language: homonyms, words kept from a sound change, length of words, endings with the same form, sentences that cannot be said. 720 languages by default, in about a minute; the work is shared among processes. Same number, seed and version, same report.
- `docs/audit.md`: the report on 2400 languages of this version.
- Consequence for existing seeds: none. No language changes.
- Tests: `audit.test.mjs`.

## 2.8.1
- **Orders as frequent as in the world**: without a genre, *Instant generate* drew the six word orders all alike, so object-subject-verb came out as often as subject-object-verb. It now follows the counts of WALS 81: SOV 48%, SVO 41%, VSO 8%, VOS 2%, OVS 1%, OSV 0.3%. The rare orders can still be chosen in the form; the genres keep their own.
- Consequence for existing seeds: none. No language changes, only what the button draws.
- Tests: `audit.test.mjs`.

## 2.8.0
- **Three genres**: *Beast-folk* (agglutinating, verb first, ergative: r, h and velars over three vowels; scents, tracks, pack, hunt, seasons, change of shape), *Alien* (agglutinating, object before subject, many cases: a soft-bodied people without lips, so no p, b, m, f, v or w; body, shared mind, first contact) and *Wasteland* (a worn fusional language that has lost its cases, with short closed words and many loans; water, scrap, barter, road, the world before). Each has its sounds, vocabulary weights, about thirty sentences, names, numerals, calendar, script, loans and description.
- **216 new words**, 72 for each genre (`tools/lexicon/17-beastfolk-alien-wasteland.txt`), reserved to it like those of 2.7.0. *Radiation* now belongs to *Spacefarers* and *Wasteland* together. `tools/derivation/build.mjs` no longer derives a reserved word from one of another genre.
- **Punctuation**: sentences in the language had none. They now have the final mark of their English, a comma at each pause, and quotation marks and a colon around words quoted: on every tab, in the description and in all the exported files. The marks are only written: words, codes and scripts do not contain them, and JSON files saved before open as they did.
- **Questions sound like questions**: the voice now rises in every question, also where a particle, a suffix, the word order or *who* and *what* already mark it. Until 2.7.1 it rose only where nothing else did, so in most languages a question was read as a statement.
- **Two voices in dialogues**: each speaker has a voice of their own, a man, a woman or a child, whatever voice is chosen in the menu; tone, speed and pitch are still those of the menu.
- **Three new dialogues** (*A voice in the night*, *The child on the road*, *At the door*). Every language has one more dialogue at the end of its texts, one of these or of the two older ones, chosen from those its words can already say.
- A sound a genre never uses (weight 0) is no longer in its consonant clusters. No earlier genre has such a consonant.
- Fixed: in the exported grammar the figurative expressions had lost their meaning.
- Consequence for existing seeds: a fifth text. Words, endings, sample sentences and the other texts stay the same. The dictionary has a new fingerprint, so a language code made before gives the usual warning. A dictionary of your own that already has one of the new words (*fur*, *claw*, *human*…) with the same part of speech has to give one of the two a gloss.
- Tests: `speech.test.mjs`, `discourse.test.mjs`, `reserved-words.test.mjs`, `genres.test.mjs`.

## 2.7.1
- **Controls in the colours of the page**: checkboxes, sliders, open lists, selected text and the outline of the keyboard focus were in the blue of the browser. They now follow the theme, light or dark, and the green of the vocabulary manager. The sliders of the *Voice* menu look like the one of *Mean syllables*.
- The open list of a select takes the colours only in browsers that let a page draw it (`appearance: base-select`, Chromium); elsewhere the list keeps the colours of the system. So do the suggestions under the word fields of the composer, in every browser.
- Consequence for existing seeds: none. No language changes.
- Tests: `theme.test.mjs`.

## 2.7.0
- **Two genres**: *Court tongue* (empires, nobility, high elves: fusional, verb-final, no articles; rank, protocol, succession, alliances, intrigue) and *Spacefarers* (crews, stations, colonies: isolating, short words, very few sibilants; air, hull, course, signals, colonies). Each has its sounds, vocabulary weights, about thirty sentences, names, numerals, calendar, script, loans and description.
- **144 new words**, 72 for each genre (`tools/lexicon/16-court-spacefarers.txt`). They are **reserved**: the new field `genres` of the dictionary names the only genres that choose the word by themselves. The other languages can have it on request, and the button says that it is a word of another genre. The vocabulary manager shows the field and can change it.
- Court names have titles of their own (*emperor, empress, prince, duke*…).
- `tools/derivation/build.mjs` gives again the pairs of `data/derivations.json`: run as it was, it would have added 22 pairs with taboo words. A word every language may have is never derived from a reserved one.
- English of the composer: *ladies-in-waiting*, and *debris* and *regalia* without a plural ending.
- Consequence for existing seeds: none. The dictionary has a new fingerprint, so a language code made before gives the usual warning.
- Tests: `reserved-words.test.mjs`, `genres.test.mjs`.

## 2.6.0
- **Tones**: the *Voice* menu has a new choice, *Tone*: plain (the usual one), angry, afraid, sad, solemn. It holds for every ▶ button and is kept in the browser with the voice. Each tone changes pitch, melody, speed, loudness, brightness and pauses (`src/speech/voices.js`, `src/speech/manner.js`).
- In every tone the questions that only the voice marks still rise.
- **Long words are no longer hurried**: the small variations could make one word much faster than those next to it. A word of four syllables or more now never goes faster than the speed chosen, in every tone. Sentences with many long words take a little longer.
- Tests: the check of the sounds said by the voice took *r* at the end of a syllable for a retroflex.
- Consequence for existing seeds: none. No language changes.
- Tests: `speech.test.mjs`.

## 2.5.0
- **Listening**: ▶ buttons next to the words of the lexicon and the dictionary, the names, the sample sentences, the lines of the texts (and *Listen to all* for a whole text) and the sentences of the composer. The voice is eSpeak NG, in the browser: loaded at the first click (1.5 MB), nothing is sent anywhere.
- **All the 59 sounds** of the program: they are in the tables of different languages of eSpeak NG, and `tools/speech/build.mjs` puts them together. What is said is the transcription of the page, with its stress.
- **Pauses** (`src/speech/pauses.js`): the grammar marks where it joins two clauses, so the voice stops there: before *but*, around a clause with *if*, before a quotation, after *hello*.
- **Tone**: the voice rises only in the yes/no questions that nothing else marks; elsewhere it falls.
- **Voice** menu in the header: woman (the usual one), man or child, speed and pitch, kept in the browser. Small variations of pitch, speed and length, the same every time for the same sentence, make the voice less mechanical.
- First code from outside in the program: eSpeak NG has the licence of Tutlayin, GPL version 3 or later (see *Credits* in the README). There are still no packages to install.
- Consequence for existing seeds: none. No language changes.
- Tests: `speech.test.mjs`.

## 2.4.0
- **Save a language and open it again** (`src/save.js`): *Save language (JSON)* writes the whole language, and *Open a saved language (JSON)*, next to the language code, brings it back with the words made on request, the sentences of the composer, the writing system chosen and the edits to the dictionary it was made with. The dictionary and the sentences of the reader are not touched: sentences are added, never deleted.
- The language is made again from its options, then compared with the words and sentences in the file; the page says whether they are the same or how many differ, which can happen with another version of the program. JSON files of earlier versions can be opened too, without the dictionary edits and the choice of the script, which they do not hold.
- **A complete grammar** in place of the language sheet, as **PDF**, **EPUB**, **Markdown** and **HTML**: description, sounds with a word for each letter, writing system, the whole grammar guide with its examples, tables, numerals, calendar, every sentence with pronunciation and glosses, five examples of each kind of sentence of the composer, *My sentences*, stories, figurative expressions, history, names, word formation, glossary by topic, and the dictionary in both directions.
- **PDF**: the browser makes it from a page ready for printing (*Save as PDF*). A4 by default, A5 and US Letter on request; text at 11.5 points, nothing under 10; the script stays sharp at any size.
- **EPUB 3**, with the contents for older readers too. **Markdown** is now a ZIP: the text and the drawings of the script as SVG files.
- **JSON**: also the stories, the examples by kind, the grammar guide, the glossary by topic and the dictionary in both directions.
- Consequence for existing seeds: none. No language changes.
- Tests: `save.test.mjs`, `book.test.mjs`.

## 2.3.0
- **Words made on request** (`src/lexicon/on-request.js`): a language has some 1000 to 1500 of the 7500 words of the dictionary, and the composer could only say that the others were missing. Now a button under the sentence makes the word typed; one button for each sense, with a note where the era, the biome or the genre had left the word out.
- **Made like the others**: a root of the mother language that goes through the sound changes, or a derived word or a compound built with the language's own affixes; bases that are missing are made too (*baker* brings *bake*). Gender, inflection class, roots, patterns and broken plurals follow the rules of the language. Never a loan.
- **Always the same**: the form depends on the language and the word only, not on the words made before it. Two sister languages start from the same word of the mother.
- **Compose tab**: new box *Words made on request*, with a search in the dictionary, the list of the words with their mother form and structure, and *Remove*. A saved sentence that lacks words in the current language has a button that makes them.
- The words are marked in the Lexicon tab, the dictionary, *Copy lexicon* and all the exports that have the lexicon (new section in the sheet, column `made_on_request` in the CSV, `madeOnRequest` in the JSON), and the converter of the Writing tab knows them. Names, script, grammar and description are made from the original lexicon and do not change.
- The list is kept in the browser for each language; the language code does not carry it.
- *Often* and *sometimes*, which the composer had a place for, can be made in the languages that lack them.
- Consequence for existing seeds: none. No language changes.
- Tests: `on-request.test.mjs`.

## 2.2.0
- **Must**: a new choice in the composer, next to *not* and *can*, in main and subordinate clauses with a tense (*we must run away*). It goes together with *can* (*must be able to*), a tense, an aspect and *not*.
- **Necessity as an auxiliary** (`src/syntax/auxiliaries.js`): *must* was already a word of every language, but no sentence used it. In 15% of the agglutinative and 50% of the fusional languages, the shares of *can*, it is now a verb with tense and person (*must-1PL flee*); in the others, and in all the isolating ones, it stays a word that does not inflect.
- ***Must not* forbids**: the order from the outside is future, necessity, negation, ability, aspect. That something is not necessary is said with *need*: *we do not need to run away*.
- **Everyday words**: *need*, which most languages lacked, is now in every language, with an object or with *to…*. *Must* is on the same list, should a choice of the lexicon ever leave it out.
- English: *must* in the present, *had to, will have to* elsewhere, *was not allowed to* for what was forbidden.
- Guide: new topic *Saying “I must”*, in every language; card among the tables, facts in the Description and in the *Texts* tab, new section in the exports. The composer example *Why did the woman leave the village?* is now *Why must the woman leave the village?*
- Templates: flag `/must` on a verb. No sentence of the list uses it.
- Fix: where *can* is an auxiliary, the composer offered it among the verbs, and it made sentences with *can* as the main verb.
- Consequence for existing seeds: words, endings, sentences and stories do not change. Most languages gain *need*, and *must* becomes a verb in the lexicon where it is an auxiliary.
- Tests: `necessity.test.mjs`.

## 2.1.0
- **Composer, clearer to use**: a full explanation at the top of the tab (it can be folded), a line on what each kind of sentence asks for, and a better line on what goes with the verb.
- **Examples** (`src/compose/examples.js`): five for each of the twelve kinds of sentence, from *the man sees the dog* to *the hunter who saw the wolf will hide under the old tree*, said in the language. *Use* puts one in the form, *Show how* opens the tutorial on it.
- **Tutorial**: a dialog, 85% opaque, that builds the examples of the kind of sentence chosen one choice at a time, with *Previous* and *Next* (or the arrow keys). Each step says what to do, shows that part of the form with the control marked, and the sentence so far. The sentence in the form is not touched.
- **Fields for a word**: a click selects the word in the field, so typing replaces it and Delete shows the whole list.
- Fix: every choice made the whole form again, so a list just opened could close and letters just typed could be lost. Now only what changes is replaced.
- Fix: the English of a question with quoted speech had no question mark (*Why does the king say: “The enemy is afraid”?*).
- Consequence for existing seeds: none. No language changes.
- Tests: `composer.test.mjs`.

## 2.0.0
- **Sentence composer**: new tab *Compose* (`src/compose/`, `src/ui/composer.js`). A form asks what is to be said (kind of sentence, subject, verb, object, tense, a phrase of place or means, an adverb, one subordinate clause) and the language says it, with its own order, endings and constructions: possession, copula, serial verbs, comparison, questions, relative clauses and all the others are the ones of its sample sentences. The sentence is shown with its gloss and its English. Only words of the language can be used; the meaning is not judged.
- Twelve kinds of sentence: statement, yes/no question, *who, what* (as subject or object), *where, when, why, how*, command, wish. Five kinds of subordinate clause: *that…*, *to…* after verbs such as *want*, relative clause, *because / if / when / while / although*, and a clause with the same subject (converb, or *and*).
- **My sentences**: saved in the browser as structures, so another language says them again. They are in the HTML, Markdown and JSON exports.
- **Government of the verbs** (`src/syntax/government.js`): for each of the 998 verbs whether it has an object and which preposition it asks for (*look at, listen to, talk with, think about*), the same in every language. The dictionary is untouched. A verb added by the user may have an object.
- **Quantifiers** (`src/syntax/quantifiers.js`): *all, many, few, some* and *every* do not inflect and stand on the side of the numerals; the noun is plural except after *every*. Only *all* goes together with an article, a demonstrative or a possessor. No classifier. They appear in the composer only, not in the sample sentences.
- Guide: new topic *Quantifiers*; card among the tables, facts in the Description and in the *Texts* tab, new section in the exports.
- Versioning: the rule for MAJOR is new (above). Codes of 1.x are still loaded, with the usual warning about the version.
- Consequence for existing seeds: none. Words, endings, sentences and stories are those of 1.58.0.
- Tests: `composer.test.mjs`.

## 1.58.0
- **Phrases of place and means before the verb** (`src/syntax/adjuncts.js`): until now they stood last in every language, *man sleeps house in*. In 85% of the languages where the object precedes the verb they now stand before the object, or before the verb if there is none: *house in bread eats*. The recipient, adverbs and what a thing is compared with go with them. *Again* still closes the clause, and so does *exceed the river*. The others, and all the languages where the verb precedes the object, keep the old order.
- Fix: with a locative case *in the house*, *under the house* and *behind the house* had one form. Now only *in*, *on* and *at* are said by the case alone; any other place keeps its adposition, with the noun in the locative.
- Fix: *who* and *what* were always in the base case. As object they are now in the accusative (*what do you see?*) and the subject of a transitive verb in an ergative language is in the ergative (*who sees you?*). Where the verb shows its object also with nouns, it shows *what* too.
- **Everyday words** (`src/morphology/missing-words.js`): *quickly, silently, always, never* and the reflexives the language needs (*himself, itself, themselves*…) are now in every language. Those the choice of the lexicon left out are made after every other word and ending.
- Guide: new topic *Phrases of place and means*; card among the tables, facts in the Description and in the *Texts* tab, new section in the exports.
- Consequence for existing seeds: words and endings keep their shape, and every language gains some words. Sentences, stories and idioms change where these phrases now precede the verb; elsewhere only *who* and *what* as said above, *We dance under the moon*, *I fly over the mountain* and the idiom *a fox among friends*.
- Tests: `adjuncts.test.mjs`.

## 1.57.0
- **Serial verbs** (`src/syntax/serial.js`): two verbs in one clause with nothing that joins them, in 90% of the isolating, 45% of the agglutinative and 15% of the fusional languages. Three uses, a draw for each and at least one: **direction** (*we walk go the temple*), **recipient** (*I write a letter give you*), **instrument** (*the man take a knife cut the bread*). Both verbs have tense and person; negation, ability, question and the like are said once.
- **Chains of clauses** (`src/syntax/chaining.js`), in agglutinative languages with a converb (75% of those where the verb follows the object, 20% of the others): in the stories up to three neighbouring lines become one sentence, in which only the last verb has tense. In 60% of these languages the subject may change and the verb says so (**switch reference**): the converb if the next clause has the same subject, a new suffix after the person if it has another.
- **Correlative clauses** (`src/syntax/relative.js`), in 20% of the languages where the verb follows the object and 5% of the others, instead of the relative clause next to the noun: *which man the dog sees, that is here*. The relative *that* is then not in the language.
- **Logophoric pronoun** (`src/syntax/logophor.js`), a new word in 12 / 8 / 3% of the languages, never where speech is only quoted: in *he said that he came* the second *he* is that word, since the two are the same person.
- Fix: a converb of an irregular verb had the stem of the past in the stories, although it has no tense.
- Guide: new topics *Relative clauses* (in every language), *Serial verbs*, *Chains of clauses*, *Logophoric pronoun*, glosses DS and LOG; cards among the tables, facts in the Description and in the *Texts* tab, new sections in the exports.
- Consequence for existing seeds: words and endings keep their shape. Sentences and stories change only where the language has one of the four systems, or an irregular converb. *The man cut the bread with a knife* is no longer skipped in languages without an applicative that have serial verbs for instruments. No sentence was added.
- Tests: `complex-sentences.test.mjs`.

## 1.56.0
- **Further past tenses** (`src/morphology/pasts.js`): until now every inflecting language had one past. One system for each language, drawn from the seed (agglutinative / fusional, per cent): **one past** (70 / 85), **recent and remote** (22 / 15), **today, recent and remote** (8 / 0). The recent past reaches back to yesterday and has the endings of the old one; stories and *The mountain was young* are in the remote past. The past of today is only in the tables and the guide. Isolating languages still do not mark tense.
- **Auxiliary verbs** (`src/syntax/auxiliaries.js`), a draw for each function (agglutinative / fusional, per cent): **perfect** (20 / 60) with *have* or *be*, **progressive** (25 / 50) with *be* or *stay*, **future** (10 / 25) with *go* or a verb of its own, **ability** (15 / 50) with *can*, **negation** (8 / 3) with a negative verb. The auxiliary takes tense and person, the main verb is a bare stem: *have-I eat*. It stands before the main verb where the verb precedes the object, after it otherwise; of several auxiliaries only the outermost is finite.
- With inversion the auxiliary alone comes before the subject: *can-you you help me?* Where *can* is a word that does not inflect it still moves together with the verb. A negative verb is enough where the present leaves out *be*: *I not-I hungry*.
- **New words**, only where they are used: a negative verb and an auxiliary for the future. *Can* is a verb where it is an auxiliary. The particle, suffix or ending an auxiliary replaces is no longer in the language.
- Fix: a verb that depends on *want* had tense and person in *I want to eat* but not in *I want to [sleep|eat|drink]*. It is now a bare stem in both.
- Guide: new topic *Auxiliary verbs*, a text of its own for tense with several pasts and for aspect, negation and ability where only one of them is a suffix, glosses REM and HOD; new card and more columns among the tables, facts in the Description and in the *Texts* tab, new parts of the section *Verbs* in the exports.
- Templates: `tense=remote`.
- Consequence for existing seeds: words and endings keep their shape. *I want to* with a verb changes in every inflecting language; the other sentences change only where the language has an auxiliary or a remote past. No sentence was added.
- Tests: `auxiliaries.test.mjs`.

## 1.55.1
- Fix: an object had no accusative, and in ergative languages its subject no ergative, after a verb the dictionary does not call transitive (*I strike the iron, the bride sings a lament, the enemy enters the hive*). A noun or a pronoun next to the verb is now its object, whatever the dictionary says of the verb; adverbs, adjectives, *be* and *exist* are left out, as before.
- Copyright and license at the foot of both pages; the files exported do not carry them, since the languages belong to whoever generates them.
- README: the chapters of WALS used for comparison are all credited, with their authors.
- Consequence for existing seeds: words and endings are unchanged. In languages with cases some sentences of the genres change, and the lines of the stories with *watch*.
- Tests: `syntax.test.mjs`, `theme.test.mjs`.

## 1.55.0
- **The object on the verb** (`src/morphology/verb-person.js`): until now a verb showed only its subject. In 60% of the agglutinative languages and 20% of the fusional ones it shows the person of the object too, *help-I-you*. One system for each language, drawn from the seed:
  - **only for pronouns** (60% of them): the affix takes the place of the object pronoun and is not used with a noun;
  - **always** (40%): also with a noun, *see-I-it the dog*.
- The third person singular of the object always has a form, or *I see him* would be *I see*. A pronoun that is topic or focus is still said, and so are *you and the dog*.
- **Person prefixes**: in agglutinative languages the subject stands before the stem in 40% of those where the verb precedes the object and in 25% of the others, with the same forms as before; the tense stays a suffix. The object stands on the side of the subject (70%) or on the other one; on the same side the subject comes first in 60% of the languages. In fusional languages the object follows the portmanteau ending.
- **Reflexive and reciprocal suffixes**, in 60% of the agglutinative languages and 25% of the fusional ones: one suffix for *myself* and *each other* (50%), two suffixes (35%), or a suffix for *myself* only (15%). The suffix stands with the voice suffixes, or at the end of a fusional verb. The verb is then intransitive: in ergative languages its subject is absolutive.
- Irregular stems and vowel harmony work after a prefix too: a prefix can change the first sound of the stem, and the suffixes harmonise with the stem, never with the prefix.
- Guide: new topics *The object on the verb* and *Reflexive and reciprocal*, texts of their own for verbs with prefixes, gloss RECP; new cards among the tables, facts in the Description and in the *Texts* tab, new parts of the section *Verbs* in the exports.
- Fix: on a narrow screen the gender and the number ran into each other in the table *Nominal categories*.
- Consequence for existing seeds: words and the endings of earlier versions keep their shape. For the first time existing verb forms change: in the agglutinative languages with a subject prefix, in every sentence with an inflected verb. In the others only sentences with an object or a reflexive change. No sentence was added.
- Tests: `verb-person.test.mjs`.

## 1.54.0
- **Yes/no questions** (`src/syntax/questions.js`): until now every language had a question particle. One system for each language, drawn from the seed, with shares that depend on the morphological type (isolating / agglutinative / fusional, per cent):
  - **particle** (80 / 45 / 60), **verb suffix** (0 / 32 / 0), **suffix and particle** (0 / 5 / 0), **intonation only** (20 / 18 / 25), **inversion** of verb and subject (0 / 0 / 15; only with SVO order and a copula that is never left out, otherwise the particle).
- The particle stands at the start, at the end or after the first phrase of the sentence: 45 / 40 / 15 where the verb precedes the object, 8 / 80 / 12 where it follows it. Until now it was always initial in the former and final in the latter.
- The suffix closes the verb and brings back a copula that the present leaves out. With inversion the subject pronoun is said.
- Question words take the particle only in languages that use it in yes/no questions too; where nothing uses it, it is not in the lexicon.
- **Comparison** (`src/syntax/comparison.js`), one system for each language, same order of shares: **locational** (20 / 60 / 45), *longer from the river*, with the ablative or the word *from*; ***than*** (5 / 15 / 45); ***exceed*** (55 / 0 / 0), *the road long exceed the river*; **two clauses** (20 / 25 / 10), *the road is long, the river is short*.
- **New word *exceed***, in the languages that compare with it. *Than* is only in the lexicon of the languages that use it. With *exceed* and with two clauses there is no comparative suffix and no comparative from another root.
- Fix: in isolating and fusional languages an adjective with a comparative of its own also took the word *more* (*more better*).
- Fix: an initial question particle stood before a greeting (*Q hello you hungry*); it now opens the clause after it.
- Fix: the Grammar guide spoke of a word for *than* also in languages that use the ablative.
- Guide: the topics *Questions* and *Comparison* have a text for each system and pairs of statement and question; new cards among the tables, facts in the Description and in the *Texts* tab, new sections in the exports.
- Consequence for existing seeds: words and endings are unchanged, apart from the entries and endings added or left out as said above; only yes/no questions, comparisons and content questions with the particle change. No sentence was added.
- Tests: `questions.test.mjs`, `comparison.test.mjs`.

## 1.53.0
- **Reduplication** (`src/morphology/reduplication.js`): an adjective is repeated for *very* (*big-big*), a verb for *again and again* (*call-call*). One system for each language, drawn from the seed, with shares that depend on the morphological type (isolating / agglutinative / fusional, per cent):
  - **both** (45 / 35 / 15), **only adjectives** (20 / 10 / 15), **only verbs** (15 / 20 / 10), **none** (20 / 35 / 60).
- **Full or partial**: full reduplication repeats the whole stem (*tamu, tamutamu*), or its first two syllables if it has more than three; partial reduplication repeats the first consonant and vowel (*tatamu*), or everything up to the first consonant if the stem begins with a vowel (*api, apapi*). Partial is found only in languages that repeat both adjectives and verbs, for one of the two (60% of them); the other is then full. Isolating languages have full reduplication only, written as two words.
- The copy is made on the stem of today, irregular or not, and the endings are said once. Where the consonants would clash it takes the linking vowel of the endings.
- **New word *very***, before the adjective, in the languages that do not repeat adjectives. Where verbs are not repeated the word *again* closes the clause; it is added to the languages that did not have it (all those with a genre).
- **Sentences**: two universal sentences and one in each genre now say *very* or *again and again*; no sentence was added. New marks in the sources: `very` and `/iter`.
- New topic *Reduplication* in the Grammar guide with a text for each system, glosses INTS and ITER, `~` between copy and stem; new card among the tables, facts in the Description and in the *Texts* tab, new section in the exports.
- Consequence for existing seeds: words and endings are unchanged; *very* and *again* are added entries, and only the sentences listed above change.
- Tests: `reduplication.test.mjs`.

## 1.52.0
- **Plural in isolating languages** (`src/syntax/plural.js`), which had none until now. One system for each language, drawn from the seed:
  - **plural word** (60%): *PL dog* or *dog PL*, a root of its own (50%), the word for *they* (35%; never without a copula) or for *all* (15%); in 80% of the languages before the noun if the verb precedes the object, after it otherwise;
  - **reduplication** (15%): the noun is said twice, *dog dog*;
  - **none** (25%).
- With obligatory classifiers the shares are 30 / 0 / 70, and the plural word goes only with nouns for people, gods and spirits. A counted noun is never marked.
- **Sentences**: three universal sentences and one or two in each genre now have a plural (*The runes burn*); no sentence was added. Three genre sentences that were plural only in English (*The raiders come from the mountain, I exhume the bones, We trade horses*) are now plural in the language too. A language without plural shows the plain noun.
- Fix: the object took the number of a plural subject (*the workers carry the nectar* had a plural *nectar*); it could not be seen, since the only sentence with a plural subject had a plural object. Only a predicate agrees with the subject.
- Fix: in languages with endings but without plural a noun or an adjective in the plural lost its endings of gender and case.
- *Number* topic of the Grammar guide for isolating languages, with a text for each system; new card *Plural* among the tables, facts in the Description and in the *Texts* tab, new section *Plural* in the exports.
- Consequence for existing seeds: words and endings are unchanged; the plural word is an added entry. In isolating languages the sentences and the two idioms with a plural (*the road of the ships, a fox among friends*) change or appear; in the others only the sentences that were made plural.
- Tests: `plural.test.mjs`.

## 1.51.1
- Fix: the six idioms with *of* (*a heart of stone, the tongue of a snake, a hand of iron, the eye of the day, the road of the ships, the tooth of war*) never appeared in any language: their genitive was written in a form the realiser cannot read, and they were left out without notice.
- Consequence for existing seeds: languages that had drawn one of them now show it, so that every language has its twelve idioms; nothing else changes.
- Tests: `semantics.test.mjs`.

## 1.51.0
- **Inalienable possession** (`src/syntax/alienability.js`): in 45% of the isolating languages and 55% of the agglutinative ones *my hand* and *my mother* are not built like *my dog*. The seed decides; fusional languages make no distinction.
  - **Which nouns**: kinship terms and body parts (60% of those languages), only kinship terms (25%), only body parts (15%). The lists are closed: *friend, name, soul, clan, blood* are alienable.
  - **Isolating**: possessor and inalienable noun stand side by side, *I hand*, *man hand*; the others keep *my dog*, *dog of man*.
  - **Agglutinative**: the possessor suffixes are only on inalienable nouns, *hand-my*, also when the possessor is a noun, *man hand-his*, which then has no genitive; the others take the word *my* or the genitive.
- Where the alternatives of one sentence belong to different classes (*my [friend|mother]*) each alternative is a whole phrase. No sentence was added.
- The *Possession* topic of the Grammar guide is now there for isolating languages too, with a text for each construction; new card *Saying “my”* among the tables, facts in the Description, new section *Possessors* in the exports.
- Consequence for existing seeds: words and endings are unchanged. In the languages with the distinction the sentences, texts and idioms with a possessor change.
- Tests: `alienability.test.mjs`.

## 1.50.0
- **Copula** (`src/syntax/copula.js`): how a language says *you are my friend, I am hungry, the water is here*. One system for each language, drawn from the seed, with shares that depend on the morphological type (isolating / agglutinative / fusional, per cent):
  - **always** (25 / 50 / 60): the verb *be* in every sentence, the only system until now;
  - **with nouns only** (35 / 0 / 0): *you are my friend*, but *I hungry*; places keep *be*;
  - **missing in the present** (0 / 50 / 40): *I hungry*, but *I was hungry*;
  - **never** (40 / 0 / 0): no copula at all; *be* is then not in the lexicon.
- In the last two systems a place is said with *exist* in every tense (*the water exists here*, 70%) or like a noun (*the water here*, 30%).
- Without the copula a subject pronoun is always expressed, and *not* stands alone. In agglutinative languages the copula comes back in the present where a suffix needs a verb: negation, *because I am hungry*.
- Sentences, connected texts and idioms follow the system. The sources of the sentences do not change: they still say `be:v`. Where the alternatives of one sentence take different verbs (*she is [here|good]*) the alternatives are whole clauses.
- New topic *Saying “I am”* in the Grammar guide with a text for each system, new card among the tables, facts in the Description, new section in the exports.
- Consequence for existing seeds: every other word and ending is unchanged. About half of the languages change the sentences with *be*; 40% of the isolating ones lose the word.
- Tests: `copula.test.mjs`.

## 1.49.0
- **Predicative possession** (`src/syntax/possession.js`): how a language says *I have a dog*. One strategy for each language, drawn from the seed, with shares that depend on the morphological type (isolating / agglutinative / fusional, per cent):
  - **have** (30 / 20 / 40): the transitive verb, the only strategy until now;
  - **dative** (5 / 15 / 25): *to me exists a dog*;
  - **locative** (5 / 15 / 15): *at me exists a dog*;
  - **genitive** (0 / 20 / 5): *my dog exists*;
  - **comitative** (25 / 20 / 15): *I exist with a dog*;
  - **topic** (35 / 10 / 0): *I, a dog exists*, with the topic marker where the language has one.
- All but the first use the verb *exist*; *have* is then not in the lexicon. The possessor and the thing possessed stand where the language puts the subject and the object of *have*; a topic comes first.
- Sentences, connected texts and idioms follow the strategy. The sources of the sentences do not change: they still say `have:v`.
- New topic *Saying “I have”* in the Grammar guide with a text for each strategy, new card among the tables, facts in the Description, new section in the exports. The topic marker has its gloss, TOP, in the guide.
- Fix: a subject with a numeral (*five men are here*) left the verb in the singular where the noun was in the plural or in the dual.
- Consequence for existing seeds: every other word and ending is unchanged. About 70% of the languages lose *have* and change the sentences that contained it; languages with verb agreement change the verb after a counted subject.
- Tests: `possession.test.mjs`.

## 1.48.0
- **Demonstratives** (`src/morphology/demonstratives.js`), drawn from the seed; a language has at most one dimension besides the distance from the speaker:
  - **one term** (5%): *that* is no longer in the lexicon, and the second of two things compared is *this there*;
  - **two terms** (50%): *this, that*;
  - **three terms** (30%): the third is near the hearer in half of the languages, very far in the other half;
  - **two terms and height** (7%): *that* joined with *up* or *down*; plain *that* is for the same level;
  - **two terms and visibility** (8%): a word of its own for what is out of sight.
- **A demonstrative that stands alone** (*this is good*) takes the case endings. Where demonstratives agree it is neuter (masculine without a neuter), and the adjective of the predicate agrees with it.
- The further terms are alternatives in one universal sentence, *Do not [touch|eat|take] [this|that near you]* (`THIS_ALL` in `tools/sentences/`).
- New card *Demonstratives* among the tables, a text for each system in the Grammar guide, facts in the Description, new section in the exports, more columns in the table of the determiners.
- Fix: languages with one demonstrative used *that* in comparisons.
- Fix: a predicate with several adjectives (*[he|she] is [here|good]*) did not agree with each of the alternatives of the subject.
- The structure column of the CSV also shows how compound pronouns and demonstratives are made.
- Consequence for existing seeds: every other word and ending is unchanged. The number of terms is drawn anew, so that languages with one term may now have more and the other way round; the sentences with *this* and *that* change where there are case endings or agreement.
- Tests: `demonstratives.test.mjs`.

## 1.47.0
- **Personal pronouns** (`src/morphology/pronouns.js`), drawn from the seed:
  - **inclusive and exclusive *we*** in 30% of the languages. Verb endings, possessor suffixes and the word *our* make the same distinction, since most languages drop the subject pronoun. The inclusive is a word of its own; in half of the isolating languages that have it, a compound of *you* and *I*.
  - **dual** (*we two, you two, they two*) in every language with a dual number: the plural pronoun with the dual marker in agglutinative languages, words of their own in fusional ones. 20% of the isolating languages join the plural pronoun and the numeral *two*.
  - **feminine *you*** in 10% of the languages with genders.
  - **one word for *he, she, it*** in 50% of the languages without genders, one for *he, she* and another for *it* in 25%. Possessives and reflexives follow. In the connected texts a noun is repeated where the pronoun would be ambiguous.
- Every sentence with *we* is marked as inclusive or exclusive (`WE_IN` and `WE` in `tools/sentences/`); languages that make the distinction show it next to the translation, *Tomorrow we travel. (you included)*. *We help each other* is in the dual where there is one.
- New topic *Personal pronouns* in the Grammar guide, new card among the tables, facts in the Description, new section in the exports.
- The *Possession* topic of the guide shows the suffixes of all three persons also in languages with a dual.
- Consequence for existing seeds: every other word and ending is unchanged. *She, it, her, its* and the reflexives take the form of *he, his, himself* in about three quarters of the languages without genders; sentences with *we* change in the languages with two words for it.
- Tests: `pronouns.test.mjs`.

## 1.46.0
- **Agreement of determiners** (`src/morphology/determiners.js`), drawn from the seed. The definite article agrees with the noun in about 85% of fusional and 15% of agglutinative languages, the indefinite one together with it in fusional languages only; demonstratives always when an article agrees, otherwise in 60% and 40%; in fusional languages the numeral *one*, or *one* and *two*, follow the demonstratives. Nothing agrees in isolating languages.
- Determiners take the endings of the adjectives. In fusional languages, where the adjective has no ending in the singular of the base case, they have endings of their own for every gender but the first, so that *the woman* and *the man* have different articles.
- **Definite article after the noun**, in 25% of the languages with a definite article (40% if the adjective follows the noun): a suffix on the noun after number and case, or a separate word after the noun phrase. The indefinite article stays before the noun.
- Alternatives of different gender (`the [wolf|dog]`) have an article each when its form differs.
- New topic *Articles, demonstratives and numerals* in the Grammar guide, new card *Determiners* among the tables, facts in the Description, new section in the exports; an article that is a suffix is marked in the lexicon.
- Consequence for existing seeds: words and the other endings are unchanged; noun phrases with an article, a demonstrative or a low numeral change in part of the languages, mostly fusional ones and those with a definite article (draconic, infernal, arcane and sacred among the genres).
- Tests: `determiners.test.mjs`.

## 1.45.1
Five errors found while comparing the generator with GramBank (`docs/grambank.md`); no new feature.
- Fix: **word order**. 66 sentence templates and three lines of the dialogues imposed the English order, so that commands had the verb before the object in OV languages and *Tomorrow we travel* and the questions had a fixed order everywhere. Every sentence now follows the basic order of the language, and `seq` no longer exists in the format of the templates. In SVO languages that front the question word, questions have no inversion (*where the water is?*).
- Fix: **pronouns in fusional languages with genders** had no case ending. *He, she, it* and their reflexives take the ending of their gender, the other pronouns that of the first gender. The object forms *me* and *you* are unchanged: they already contain the case.
- Fix: **semantic gender**. A field needed 3% of the nouns to belong to a gender, which left out plants and most of the others almost always. It now needs five nouns; each small gender still starts with a large field.
- Fix: **tense in isolating languages** is not marked, but the Description and the guide spoke of tense particles. The texts now say that it is left to context, also for reported speech.
- Fix: the **partitive article** never had a form of its own and gave the same language as *Definite + indefinite*: the option is removed. Codes that contain it are read as *Definite + indefinite*.
- Consequence for existing seeds: words and endings are unchanged. Commands and questions change in many languages, object pronouns in fusional languages with genders, and the gender of part of the nouns (hence agreement and the endings that depend on it) in languages with a semantic gender system.
- Tests: `fixes-1-45-1.test.mjs`; `schema.test.mjs` runs on Windows too (script paths made with `fileURLToPath()`).

## 1.45.0
- **Root-and-pattern morphology** for the Semitic consonant model and the genres that use it (draconic, undead): until now the model was only a syllable structure. Verbs, adjectives and most nouns are built on a root of three consonants; agent, action, result, place and diminutive are patterns of the same root; part of the nouns have a broken plural. New topic in the Grammar guide, tables in the Word formation tab, roots and plurals in the lexicon and in the exports (two new columns at the end of the CSV).
- The Semitic model allows two consonants inside a word, one closing a syllable and one opening the next (*maktab*), also without clusters chosen; before, it excluded them.
- Fix: English plurals in the examples of the guide (*feet*, not *foots*).
- Consequence for existing seeds: languages with the Semitic model are entirely different from 1.44.0, mother language included; all the others are unchanged.
- Tests: `rootpattern.test.mjs`.

## 1.44.0
- **Phonotactics of the daughter language**, read off her own words instead of taken from the mother's settings: used for linking vowels, numbers, compound names and the adaptation of loanwords, and shown in the Phonology card, the Description and the exports (clusters at the beginning, inside and at the end of a word, final consonants).
- **Vowel harmony** in the suffixes of some agglutinative languages (`src/morphology/harmony.js`): palatal (*-lar / -ler*, *-na / -næ*) or height harmony. Shown with both forms of each suffix in the tables, in a new topic of the Grammar guide, in the Description and in the exports.
- **Sound changes**: new rule *sk → ʃ*; palatalisation takes *sk* together with *k* (no more *sʃip* from *skip*); syncope only between single consonants (no more *rumnzu*); no final clusters that rise in sonority; the reduction of three consonants no longer touches the beginning of a word (*stras* stays) and keeps stop + liquid.
- Fix: languages with open syllables whose genre excludes clusters received syncope, against the README, and with it clusters.
- The loss of final vowels, which the checks always rejected, is now possible (it appears mostly in languages with many closed syllables, such as the orcish ones).
- Invented names (persons, clans, markers of the naming customs) go through the sound changes of the language.
- Consequence for existing seeds: the words of almost every language are different from 1.43.0; the mother's forms of the words are unchanged.
- Tests: `harmony.test.mjs`, `daughter-phonotactics.test.mjs`.

## 1.43.0
- **The page no longer freezes while a language is generated.** The generator runs in a web worker (`src/ui/session.js`, `worker.js`, `client.js`); where module workers are not available it runs in the page, as before.
- **Tabs are made when they are opened**, not at every generation: about 600 page elements after *Generate* instead of about 32,000.
- **Generation is about three times faster.** The search for the sound changes keeps the result of each rule on each word and does not repeat the rules that two attempts have in common; a language and its sister share the search; the index of the lexicon is made once.
- Buttons are disabled while a language is being made; of several requests only the last one is shown.
- No language changes: the same code gives the same language as 1.42.0 (compared on 76 languages), apart from the warning about the version.
- Tests: `session.test.mjs`; the tests that only count systems, calendars or affixes over many seeds no longer generate whole languages.

## 1.42.0
- **Grammatical gender with a system** (`src/morphology/gender.js`). Until now the gender of a noun was arbitrary and *woman* could be masculine. Every language with genders now has a semantic system (meaning decides; some semantic fields belong to a gender by custom) or a formal one (meaning for people and sexed animals; for the others the ending of the stem in the mother language, the head of a compound, the ending of a loanword, and about 7% of exceptions). The seed chooses. Sister languages agree on the gender of inherited words.
- The gender is shown in the Lexicon and Dictionary tabs, in the language sheet, in a new last column of the CSV and in the JSON; new card *Gender assignment* in the Grammar tab; the guide explains the system of the language, with *man*, *woman* and a thing of each gender as examples; the Description names the system.
- Fix: a predicate adjective took the masculine after *she* and *it*, and after subjects given as alternatives (`The [stone|boulder] is heavy`); it now agrees, with one form for each alternative when their genders differ.
- Fix: paradigm tables of the guide, calendar tables and the header no longer run off a narrow screen.
- Consequence for existing seeds: words and endings are unchanged; the gender of the nouns, hence the agreement of adjectives and the endings of nouns in fusional languages, is different.
- Tests: `gender.test.mjs`.

## 1.41.1
- Fix: **the same language code could give different languages in different browsers.** Four lists were shuffled with a random comparator in `sort()`, whose result depends on the sorting algorithm of the browser; they now use a seeded Fisher-Yates shuffle (`shuffle` in `src/core/rng.js`). Alphabetical ordering inside the engine uses a fixed locale instead of the browser's language.
- Fix: **grammatical gender hardly depended on the seed.** With two genders only two distributions existed over all seeds, one the mirror of the other, because the lowest bit of the hash is a parity. The choice now goes through the generator (`hashIndex`). The same defect affected the inflection class of exceptional words and of rare stem endings. Gender is still arbitrary (*woman* can be masculine).
- Fix: the **Expanded letters** boxes, described in the README but missing from the page, are back under the cluster boxes. They show the genre's choice; nothing checked means no expanded letters. A language code that contains expanded letters no longer loses them when it is loaded.
- Fix: the **language code** carries a fingerprint of the vocabulary; loading it with a different dictionary (words edited in the vocabulary manager) gives a warning. Older codes still load.
- Fix: the note under the filters said that they never exclude words; era and biome do.
- Fix: the tables of the History tab and the rows of the Lexicon tab no longer run off a narrow screen.
- Fix: `tools/try.mjs` and `tools/genres-probe.mjs` read the current format of the sentence file and use the derivations.
- README: corrected the number of universal sentences and the limits of the History section.
- Consequence for existing seeds: languages with genders and languages whose shuffled lists changed differ from 1.41.0; sister languages differ most.
- Tests: `determinism.test.mjs`; vocabulary fingerprint in `language-code.test.mjs`.

## 1.41.0
- **Insults, vulgar and taboo words.** New dictionary domain `taboo` (305 entries, source `tools/lexicon/15-taboo.txt`) in four kinds: insults (persons and qualities), rude acts, oaths and interjections (`fuck off`, `shut up`, `damn!`), vulgar words for body and sex, and taboo words (anatomy, bodily functions, menstruation, adultery, incest, euphemisms such as `pass away`, words about names of the dead, blasphemy, forbidden things). Insults concern behaviour, character, animals and sexual morality; there are no ethnic, religious, disability or sexual-orientation slurs.
- Every language receives the groups ending in `_basic` (64 words) and a share of the others drawn from the seed: 35% by default, more for orcish, thieves, war, infernal and giant languages, less for sacred, fey, machine and hive ones. They are added after the ordinary vocabulary and do not count against its limit, so the other words are not displaced.
- Lexicon tab: new section "Insults, vulgar and taboo words", split into insults, rude words and oaths, vulgar words, taboo words. The grammar does not model register: these are ordinary words (README).
- Consequence for existing seeds: the new words are appended, so the mother's forms (proto forms) of the other words are unchanged; but the sound changes are chosen on the whole lexicon and the loanwords are drawn afterwards, so in the three seeds compared 6–12% of the final forms differ from 1.40.1 and the lexicon is 100–200 entries larger.
- Dictionary: 7,539 entries. Test: `taboo.test.mjs`.

## 1.40.1
- Fix: the export buttons (Language sheet, Markdown, CSV, JSON) touched the panel above them; they now have a 16 px margin above.

## 1.40.0
- **Language code.** A single line of text (`TUT1.<version>.<D|S>.<payload>.<check>`) that carries the seed, every option of the Generator tab (culture, biome, era, sounds, clusters, grammar, genre, numerals) and the program version. It appears under the seed of every generated language (field plus "Copy code"); the "Language code" box in the Generator tab loads it, fills the form and generates the language again. A code made with another version loads with a warning that the language may differ; a damaged or truncated code is refused (check digits). The Seed field is unchanged. The JSON export includes the code.
- **Sister language.** The "Generate sister language" button (under the language name) generates the other language that descends from the same mother, with the same seed and options, as a complete language: lexicon, affixes, numerals, calendar, names, sentences, texts, grammar guide, description, exports and its own language code (branch `S`). It has its own sound changes (it repeats two of the first language's changes and avoids about half of the others), its own loanwords and its own contacts: the donor languages of the first language are kept (same names and sound systems), the contact strength and the favoured fields are drawn again, and one donor of its own may be added. About half of the words that both languages took from the same donor are borrowed in the same source form and adapted to each language's own sounds and dates (as Italian *caffè* and French *café*); other words are borrowed from different donors or in different fields (*sinistra* / *gauche*). "Show the first language" goes back.
- History tab: the comparison with the sister uses the real names of the two languages; the Description uses the real name of the sister and of the mother (`Proto-…`).
- The first language is unchanged by this release (same lexicon for the same seed and options); the only difference is in the examples of the sister shown in its History tab, because the sister now repeats two changes and avoids about half of the others (before: it avoided all but two).
- Limits: the sister shares the sentence templates, the stories, the writing system and the grammatical model of the first language (same options); invented personal names are drawn from the mother's phonology and are not run through the sound changes.
- Tests: `language-code.test.mjs`, `sister.test.mjs`.

## 1.39.0
- **Grammar guide, part 3: clauses and sentences.** Word order, noun phrase, questions, prohibition, subordinate clauses, comparison, reported speech, information structure, demonstratives and reflexives, each with glossed sentences taken from the realised universal sentences (first alternative of each frame), the strategies of the language and a *How it works* box. Function words are glossed by code (DEF, INDF, PROH, Q, COMP, REL, CMPR…).
- The Leipzig abbreviation list closes the Grammar tab and lists only the abbreviations used on the page.
- README: sections Interface, Description and Grammar guide.

## 1.38.0
- **Grammar guide, part 2: verbs.** Verb structure, tense, person and number agreement, aspect, negation and ability, mood and prohibition, voice and valency, evidentiality (when the language has it). Agglutinative verbs show the suffix chain one suffix at a time; fusional verbs show the portmanteau ending as one block; isolating languages show sentences. English translations are built by rule from a short list of regular verbs.

## 1.37.0
- **Grammar guide, part 1: nouns and noun phrases** (`src/grammar/`): morphological type, number, gender, case, possession, alignment (S/A/P comparison), the additive clitic and adjectives. Each topic has an explanation (`texts.js`, editable), a line on the language itself, glossed examples and a *How it works* box with a word-for-word calque.
- **Glossing layer** (`gloss.js`, Leipzig Glossing Rules): `glossWord()` inflects with the real engine and glosses every part; a test fails if `inflect()` produces a kind of part without a gloss or if the segments do not rebuild the word.
- **Additive clitic “also”** (like Finnish *-kin*, Latin *-que*): `affixes.additive` in every language (suffix; a separate particle in isolating languages) and the feature `additive` of `inflect()`, always the last element of the word. It is drawn after all other affixes, so earlier endings keep their shape for a given seed. The sentence realiser does not use it yet.
- Tests: `tests/grammar-guide.test.mjs`.

## 1.36.0
- **Description tab**: an encyclopedia-style entry generated from the language itself: infobox (native name, region, ethnicity, speakers, family, early form, sister language, writing system, word order, alignment, status, private-use language code), lead, and sections on classification and history, geographic distribution and status, phonology, writing system, grammar (nouns, verbs, syntax), vocabulary and a sample text with translation. Speaker numbers, region, status and the language code are invented from the seed within what genre, era, culture and biome allow; the rest is derived from the existing History, Writing, phonology, syntax and lexicon data. Prose is deterministic (templates with 2-3 variants), with no language model involved.
- **MediaWiki export** of the entry (`.wiki.txt`), with options: links to new wiki pages for region, people and mother/sister language; links from linguistic terms to Wikipedia (external links); infobox as a self-contained table or as `{{Infobox language}}`. Section links are always generated. Markdown export of the entry; the entry is also the first section of the HTML/Markdown language sheet and a `description` object in the JSON export.
- New core word `language` in the vocabulary (7234 entries).
- Tests: `tests/description.test.mjs`.

## 1.35.0
- **Seven tabs instead of nine**: *Generator* (inputs, Generate, export bar and a short lead paragraph that links to the Description), *Description*, *Grammar* (tables with an index; Numerals and Calendar are sections of it), *Lexicon* (sub-tabs: Generated lexicon, Dictionary, Names, Semantic structure, Word formation), *Texts* (sample sentences and connected texts), *Writing*, *History*. The ids of the output containers are unchanged.
- The underline of the active tab is now clear of the decorative band.
- **Light/Dark toggle**: both segments have a fixed width and weight; selecting one no longer resizes the row below.
- **Header**: *Import vocabulary* removed (it only stored rows that nothing used) and *Export vocabulary* removed (the per-language exports cover it). *Copy to Clipboard* is now *Copy lexicon*. The IPA checkbox is labelled *Show IPA* and has a tooltip.
- Tests: `tests/theme.test.mjs` updated (7 tabs, two header buttons).

## 1.34.0
- **Text planner** (`src/discourse/planner.js`): a language now gets texts that are written from its seed instead of picked from a fixed list. Three schemas: a *meeting* (dialogue: greeting, "Who are you?", "What do you want?" or "Where do you go?", answers), a *quest* (a person lives somewhere, wants something, goes to a place, meets someone who is kind or hostile, and gets the thing or flees) and an *event* (something comes, the hero is afraid because of it, feeds it or sees it go away). The lines are frames with generated English, compiled by the same code as the hand-written stories, so articles and pronouns, subordination (`want` + infinitive, `think that`, `because`), the tense sequence of step 5 and every other choice of the language apply.
- **Verb frames** (`src/discourse/verbs.js`): 135 verbs with their frame (intransitive, transitive, ditransitive, motion to a goal with its adposition, clause-taking, control) and the classes of participant each role accepts (human, animal, place, building, dwelling, object, food, drink, plant, natural force), plus English past forms. A cast of 89 nouns with class, pronoun, mass/count and trade (the verb a hunter or a farmer does), and adjectives by class. A test checks every line of 60 planned stories against these restrictions ("the stone ate the wolf" cannot happen).
- **Mass nouns** (bread, water, gold…) have no indefinite article in the English of a text.
- A language has four texts: the three planned and one hand-written. Their words become required words of the language, as before.
- Tests: `tests/planner.test.mjs`.
- Limits: one story per schema per language; the planner uses only the past tense and, in dialogues, the present; it does not yet use voice, evidentiality or polite forms; the hand-written story keeps the constructions of steps 4 and 5.

## 1.33.0
- **Interface**: new sand palette (light: #F4EFE3 / #493326 / #A15D35; dark: #211B18 / #F0E5D2 / #D99568) as CSS variables. Two values were adjusted for contrast: the light secondary text is #75634F (the proposed #806D5B gave 4.3:1) and a separate `--accent-text` (#8C5028 in light mode) is used for small text in the accent colour; buttons use light text on the dark accent in light mode and dark text on the light accent in dark mode. Every text/background pair used is checked at 4.5:1 or more by a test.
- **Theme selector**: a two-segment control (Light Mode | Dark Mode) in the interface font replaces the drop-down; the "System" choice is gone (a value saved by an earlier version is resolved once).
- **Icons**: line icons (inline SVG, `src/ui/icons.js`) on the nine tabs and the four header buttons; none on the panel titles.
- **Header**: the Tifinagh name sits in a cartouche; a thin geometric band (zigzag and dots, drawn with a mask in the accent colour) closes the tab bar; panels have rounder corners and a soft shadow.
- The vocabulary manager page (`vocabulary.html`) keeps its own style.
- Tests: `tests/theme.test.mjs`.

## 1.32.0
- **Local constructions** (`src/syntax/local.js`), each drawn from the seed of the language:
  - *Prohibitive* ("do not go"): the ordinary negation (5/11), a separate prohibitive word (3/11) or, in agglutinative languages, a verb suffix that replaces the negation in the imperative (3/11).
  - *Question words* (who, what, where, when, why): fronted (55% of verb-initial languages, 12% of the others) or left in place, in the slot of the missing argument; 30% of languages also add the question particle.
  - *Evidentiality*: none (50%), two values (witnessed, reported; 30%) or three (plus inferred; 20%), as a particle after the verb or, in agglutinative languages, a verb suffix (60%). A sentence with a value the language lacks is unavailable.
  - *Tense sequence*: backshift or absolute. In an absolute language a clause reported under a past verb keeps the speaker's tense; the English of the sentence follows (`enNoShift`).
  - *Politeness*: the plural of the second person (30%), a politeness particle before or after the clause (50%), both or neither; a polite sentence is unavailable in a language with neither.
- **Template keys**: `evid` (direct, reported, inferred), `polite`, `shifted` (on a reported clause whose past is a backshift), `enNoShift`.
- **Verb chain**: stem – voice – ability – negation (or prohibitive) – aspect – tense – agreement – evidential – subordinator.
- **Dictionary**: five particles (`prohibitive marker`, `polite marker`, `witnessed marker`, `reported marker`, `inferred marker`). 7233 entries.
- **Sample sentences**: ten new (107 universal); `tools/sentences/extra-universal-local.json`. "She said that she was hungry" now follows the tense sequence of the language.
- Shown in the Samples tab and in the language sheet. Tests: `tests/local.test.mjs`.
- Limits: the question word keeps the base case when left in place; no story uses these constructions yet (the text planner comes later).
- **README**: title now includes the Tifinagh name.

## 1.31.0
- **Subordination and reported speech** (`src/syntax/subordination.js`): every language draws from its seed how it builds subordinate clauses. Complement clauses: with a complementizer ("that") or juxtaposed, before or after the main verb. Adverbial clauses (because, if, when, whenever, although, though, while): a conjunction word or, in agglutinative languages, a verb suffix (one each for reason, condition, time, concession, simultaneity); conjunctions without a suffix (e.g. "unless") keep their word. Converb (agglutinative only, 70%): a non-finite verb suffix with no tense or agreement; otherwise the clauses are joined with "and". Reported speech: indirect only, direct only, or both (4/4/2); direct speech may carry a quotative particle (never in indirect-only languages).
- **Control complements** ("I want to eat"): the complement has no subject and its verb agrees with the subject of the main verb.
- **Frames**: `conv` (converb clause), `quote` (`prefer`, `indirect`, `direct`), `comp.control`; templates carry `enDirect`, the English used when the language reports the sentence as direct speech.
- **Verb chain**: stem – voice – ability – negation – aspect – tense – agreement – subordinator. Choices are shown in the Samples tab and the language sheet.
- **Dictionary**: one particle (`quotative marker`). 7228 entries.
- **Sample sentences**: eight sentences on subordination (97 universal sentences); `tools/sentences/build.mjs` appends `extra-universal-subordination.json`.
- **Texts**: *The farmer and the fox* (complement, control, concessive, converb, reported speech).
- Tests: `tests/subordination.test.mjs`.

## 1.30.0
- **Voice and valency** (`src/syntax/valency.js`): every language draws, from its seed, which of four operations it has and how it marks them. Passive (patient becomes subject, agent in a "by" phrase or dropped), antipassive (ergative languages only: patient demoted, agent in the intransitive subject case), causative (new subject; the old subject becomes the object of an intransitive verb, or a dative phrase if the verb has an object) and applicative (an oblique becomes the object, the old object becomes a dative phrase). Each is absent, a verb suffix right after the stem (agglutinative languages, 80% of their operations) or a particle before the verb (all other languages). Chances: passive 85%, antipassive 70% (ergative only), causative 90%, applicative 50%; at least one operation is always present. The suffix chain is now stem – voice – ability – negation – aspect – tense – agreement. The choices are shown in the Samples tab and the language sheet.
- **Case and agreement follow the new valency**: the patient of a passive and the agent of an antipassive take the intransitive subject case (absolutive or nominative); the causer of a clause with an object is ergative in ergative languages; the causee of an intransitive verb is a core object.
- **Frames**: `voice` (`active`, `passive`, `antipassive`, `causative`, `applicative`) and the new role `causer` (`toTemplate`). Templates carry `V.voice`; the sentence source accepts the flags `/passive`, `/antipassive`, `/causative`, `/applicative`. The realiser reports a sentence as unavailable when the language lacks the voice.
- **Dictionary**: four particles (`passive marker`, `antipassive marker`, `causative marker`, `applicative marker`). 7227 entries.
- **Sample sentences**: ten sentences on voice and valency (89 universal sentences).
- **Texts**: *The woman and the bread* (applicative, passive, causative); a line has an `alt` version in the active voice that a language without the construction uses, so the text stays complete.
- **Fix**: fourteen universal sentences (coordination, possession, relative clauses, embedded question, reflexive, negative indefinite) existed only in `data/sentence-templates.json`, so rebuilding the file from `tools/sentences` removed them; they are now kept in `tools/sentences/extra-universal.json` and the build reproduces the earlier file exactly. The voice sentences are in `tools/sentences/00b-universal-voice.txt`.
- Tests: `tests/valency.test.mjs`.

## 1.29.0
- **Name**: the program is now called **Tutlayin** (Constructed Language Workshop). The header shows the name in Tifinagh (ⵜⵓⵜⵍⴰⵢⵉⵏ) as a graphic only; the Noto Sans Tifinagh font is requested from Google Fonts, with system fallbacks. The file formats are labelled "Tutlayin language" and "Tutlayin vocabulary".
- **Direction of writing**: the direction is now chosen from the age of the language and the kind of script, with a Direction selector in the Writing tab (automatic, left to right, right to left, boustrophedon). Only the horizontal directions are counted. Right-to-left probability: 8.5% for modern or future languages (13 of about 153 living scripts), 21% with no information (37 of 175 scripts in Unicode, dead ones included), 40% for ancient ones (an estimate); abjads have higher odds, syllabaries and abugidas lower. Boustrophedon (alternate lines, mirrored letters): 0.5% to 3% growing with age. Previously only abjads could be right to left (60%).
- **Saving the script**: the HTML export now contains the whole Writing tab (signs, ligatures, numerals, reading rules, examples and sample sentences in the script), the Markdown export says where to find it, and the JSON export has the SVG of every sign, of the numerals and of eight sample sentences, with direction, boustrophedon and the odds used. The exports follow the writing system, direction and numerals chosen in the Writing tab.
- **Write a text**: a box in the Writing tab that writes what the user types in the script: words in the transcription of the language, numbers as digits (with the numerals of the language), English words found in the dictionary (a word of the language takes precedence over an English word); a report lists what cannot be written.
- **Cistercian numerals**: the standard system (lines only) and the early system (dots for 5 and 6, a triangle for 9, 3 and 4 swapped with 7 and 8; the early shapes are a reconstruction from a description), vertical or horizontal stave, groups of four digits for numbers of 10000 and more. They are used automatically by a few decimal languages (about 5%, more often sacred, arcane and old ones) and are always available from the Numerals selector of the Writing tab.
- **Light and dark theme**: selector at the top right (dark by default, light, or follow the system); the choice is kept in the browser.
- Tests: `tests/writing-direction.test.mjs`, `tests/cistercian.test.mjs`.

## 1.28.0
- **Reference and information structure** (`src/discourse/info.js`): every language now draws, from its seed, how it points at things and what it does with topic and focus. Demonstratives: one or two distance terms, before or after the noun, replacing the article. Reflexive: one word per person and number, or one word for all persons. Topic: unmarked, fronted, or fronted with a marker. Focus: unmarked, fronted, or followed by a marker. Particles are more likely in head-final languages. The choices are listed in the language sheet and in the Samples tab (`syntax.information`).
- **Realiser**: new template keys `dem` (`proximal`/`distal`), `refl` (reflexive object that copies the subject's person, number and pronoun class) and `info: { topic, focus }` (part names S, O, A, B). New dictionary words `topic marker` and `focus marker` (particles).
- **Texts**: a character that comes back after a gap takes a demonstrative ("that dog"); a character in the foreground is the possessor of "his dog" (possessive pronoun, or a genitive phrase if the character is not in the foreground); a reflexive line ("he washed himself"); a topic line and a dialogue with contrastive focus. Two new texts: *The man and his dog*, *Who saw whom*.
- **Derivations**: nine missing relations between participial adjectives and their verbs (broken < break, hidden < hide, woven < weave, lost < lose, bound < bind, dead < die, shot < shoot, fallen < fall, wounded < wound), so the pairs share a root in every language and in the history of the language. 1321 rules.
- Tests: `tests/information.test.mjs`.

## 1.27.0
- **Frames** (`src/syntax/frame.js`): sentences can now be described by roles (agent, experiencer, theme, patient, attribute, recipient, oblique, adjunct) instead of subject/object slots. `toTemplate` maps them to the template the realiser already understands (subject = agent ?? experiencer ?? theme; object = patient ?? attribute ?? theme when there is an agent; recipient = a "to" phrase), so case, agreement and word order still come from `clauseTokens`. `templateToFrame` is the reverse, for migrating hand-written templates. Voice other than active is refused until it is implemented.
- **Discourse state** (`src/discourse/state.js`): the tracking of characters (first mention, foreground, rivals of the same kind, topic) moved out of the texts into a reusable object.
- The five texts are now written as frames and compile to exactly the same templates as before (regression fixture `tests/fixtures/stories-templates.json`).
- Tests: `tests/frame.test.mjs` (all 489 templates survive template → frame → template; frames realise like their templates in accusative, ergative and case languages; discourse state).
- No change visible in the generated languages.

## 1.26.0
- **Semantic structure** (`src/semantics/colex.js`). Meanings are no longer one root each: about 6–10 pairs per language share a word (hand/arm, foot/leg, tree/wood, moon/month, man/husband, …) from a catalogue with the mechanism of the extension (part and whole, metonymy, metaphor, generalisation, role shift). The extended sense takes the root of the original one before derivation, so derived words follow. Colour terms follow Berlin–Kay stages (3 to 9 basic terms, optional "grue"); kinship is descriptive, sibling-like or classificatory. Forms of such entries are no longer unique: `entry.colex` / `entry.colexHeads` mark them, the Lexicon tab has a "Semantic structure" card.
- **Figurative expressions** (`src/semantics/idioms.js`): about a dozen idioms and kennings per language ("a long hand" = thief, "to hold one's tongue", "the road of the ships" = sea), realised with the language's own grammar.
- **Connected texts** (`src/discourse/texts.js`): three short texts per language (always one dialogue), with referring expressions decided by the discourse (a hunter → the hunter → he; pro-drop languages drop the pronoun), shown below the sample sentences.
- **History of the language** (`src/history/story.js`): a dated narrative of sound changes, contacts with donor languages and the words they left, the split from the sister, and the present state.
- **Sister language:** a new table of loanwords this language took and its sister did not (the sister keeps the inherited word).
- **Numeral glyphs:** in tally systems the five is now a large closed sign (cross, box, triangle, T) and the units are separate strokes, so 1, 5 and 6 are clearly different.
- Tests: `tests/semantics.test.mjs`, `tests/discourse.test.mjs`; uniqueness tests now exclude polysemous entries.

## 1.25.0
- **New graphics engine for scripts and numerals** (`src/graphics/`), replacing the random-walk glyph generator. Linguistic layers (spelling, inventories, cells, reading, ligature selection) are unchanged.
- **Tradition.** Each script has a writing technology (stone, clay, brush, broad pen, uniform line, chosen by genre), straight/curvilinear/geometric forms, proportions, slant, stroke width, terminals and a ductus (stroke order and direction). Strokes are drawn as outlines with width profiles that depend on the technology.
- **Glyph families.** Alphabet and abjad letters are built from a small radical library: one radical per class of consonant (labial, coronal, sibilant, dorsal, nasal, liquid, glide), members told apart by modifiers (bar, tick, dot…), ascender/descender stems by family, vowels with their own radicals, accented letters = base letter + diacritic.
- **Abugida:** vowels as signs placed by quality (above, below, after) or as strokes grown out of the consonant; optional headline; virama; conjunct = reduced first consonant; independent vowels on a carrier.
- **Abjad:** non-joining hand or cursive hand with a baseline, isolated/initial/medial/final forms, entry/exit strokes, letter classes that never join; vowel points. The Writing tab shows the joining forms.
- **Syllabary:** either the vowel is the orientation of the consonant shape, or syllables are blocks (consonant part + vowel part).
- **Words are drawn as one SVG** (right to left for abjads) instead of one box per cell.
- **Numeral glyphs** are separate from the numeral system (bases, words, math unchanged): derived from the script, autonomous, tally-based (strokes grouped by fives, zero a separate sign) or imported-and-adapted; no dot-and-bar notation. Digits are checked for distinctness and weight and redrawn if needed.
- Checks: signs must be distinguishable (several attempts per script), tests in `tests/graphics.test.mjs`.
- Limits: outlines are generated SVG, not a font; scripts do not derive from one another historically; alphabets are not cursive; visual quality is not guaranteed for every seed.

## 1.24.0
- **Inflection classes.** Fusional languages have 2-4 noun/adjective classes and 2-3 verb classes; agglutinative ones 1-2 (a second class overrides some endings). A word's class follows the last sound of its stem in the mother language, as with Latin theme vowels, with about 8% of words in a class their form does not predict. Class overlays are generated after the base tables, so the base endings of a seed are unchanged.
- **Stem alternations from the sound changes.** Mother stem and mother ending are joined and the sound changes run over the whole word (umlaut, lenition, syncope across the boundary…). Only a changed stem counts (the ending stays as the table says) and only for 45% of the affected words (the rest are levelled by analogy). The Morphology tab lists examples with the rules that caused them.
- **Suppletion.** Frequent verbs (be, go, come, have, give) may have another stem for the past or future, and good/bad for the comparative.
- **Sentence frames beyond the simple clause (15 new, 79 in all):** coordination of nouns and clauses (and, but), genitive (case ending or "of", before the head in head-final languages), relative clauses (gap on subject or object, before the noun in head-final languages and closed by the relativiser, after it otherwise), embedded questions, reflexive and reciprocal pronouns, negative indefinites. Negation, questions, imperative, optative, complement and adverbial clauses and comparatives already existed.
- Limits: no passive or other voice, no relative clauses on obliques, no verb forms specific to subordinate clauses; classes and alternations are not shown for isolating languages.

## 1.23.1
- **IPA stress corrected.** Stress was always on the first syllable, which natural languages rarely do. Each language now has a fixed stress system, drawn from its seed with weights favouring the right edge of the word: last-but-one syllable (34%), Latin rule (penult if heavy, else antepenult; 26%), Spanish-like (penult, or last in words ending in a consonant other than n/s; 18%), last syllable (15%), first syllable (7%). Words of five or more syllables (four or more when stress is not initial) also get secondary stress ˌ every second syllable before the main one. The system is shown in the Phonology card. Stress remains a fixed convention per language: it is not derived from the sound changes or from lexical exceptions.

## 1.23.0
- **Writing tab: ligatures.** Alphabets may fuse their commonest pairs of adjacent letters (consonant+consonant or vowel+vowel, up to six, only if frequent enough; about a quarter of alphabets have none); abugidas write the commonest consonant clusters as conjuncts (up to fourteen; the vowel sign goes on the whole sign). Abjads and syllabaries have none (a syllabary sign already is a syllable). Curvy and mixed alphabets and abjads may be written joined along a baseline (cursive). Round-trip checks still pass for every word.
- **Writing tab: numerals.** Positional digits following the language's counting base: generated glyphs with a zero for decimal and octal; dots and bars with a shell for zero for quinary, duodecimal and vigesimal; tally strokes and a "many" sign for restricted systems. Always written left to right. A digit table and examples (script, value, spoken form, IPA) are shown.
- **IPA** (`src/ipa.js`): header toggle "Show IPA" adds a transcription (syllabified, stress by the language's stress system (see 1.23.1)) to the lexicon, dictionary, sample sentences and Writing examples; the Phonology card has an IPA chart; CSV exports have an `ipa` column and the sheet export an IPA row. The stress placement is a fixed convention, not derived from the language.
## 1.22.0
- **Writing tab** (`src/writing/`): a native script for the language, in four kinds, chosen by culture or by the user: alphabet, abjad (consonants and two vowel letters, pointed text with vowel marks, right to left in some languages), abugida (inherent vowel, vowel signs, virama, independent vowels) and syllabary (consonant component + vowel component, consonant-over-bar for a consonant without vowel). No logographic systems. Glyphs are generated procedurally in four styles (angular, curvy, mixed, geometric) and drawn as SVG; all other tabs keep the Latin transcription. The tab shows signs, reading rules, examples and sample sentences in the script.
- Spelling keeps older sounds: up to two rules of the language's own history become spelling conventions (k before i/e read as ʃ, p t k read b d g between vowels, n read m before p/b…); a rule is kept only if it concerns at least 3% of the words and at most 4% are exceptions. Exceptions carry a mark meaning "read as written". Every word is checked to read back as it was written (an abjad's ordinary text is ambiguous by nature: the share of homographs is reported).
- **Loanwords** (`src/history/loans.js`): after the split from the mother, the daughter takes words from one to three other languages (each with a sound system of its own and a role: ruling neighbour, trading partner, liturgical language, neighbouring people). How much a language borrows depends on its genre (2% for hive, 3% orcish, 18% merchant, before a random factor of 0.6–1.5) and each donor favours some fields of vocabulary, with random weights. Loans are adapted to the daughter's sounds and undergo only the sound changes that come after their date; derived words keep their native root (as *bellico* beside *guerra*). History tab: donors, loan table and the native word each loan replaces; the lexicon shows "loan from …".
- **Sister language**: the same mother with other changes (at most two shared with the daughter). History tab: family tree and, for about fourteen words, a graph of the derivation of the daughter's form and of the sister's, with every intermediate form and the change that produced it. The sister is not generated in full.
- Expanded-letter options are no longer exposed. Genres that use marked letters keep doing so internally; the Phonology card lists only the letters that occur in the words.

## 1.21.0
- The language the generator returns is now the **daughter**. The language built from the settings (the mother) goes through up to 12 ordered, dated sound changes (usually 6-11, fewer for very small inventories), applied to the dictionary, the derivational and inflectional affixes, the numeral system and the classifiers; the lexicon, the numerals, names, calendar and sample sentences are then built from the daughter's forms. Every entry keeps its mother form (`protoForm`).
- Validation of the daughter: no rule makes a word identical to another word (the word keeps its older shape); every word keeps a vowel, at most three consonants and two vowels in a row; numerals are recomposed from the daughter's roots; a word that would coincide with a numeral, a root or an affix is repaired; the daughter keeps the character of the mother (the share of words ending in a vowel falls by at most 10 points, the mean length by at most 13%); languages with single consonants only (no clusters) get no rule that creates clusters (syncope, simplification).
- The History tab is now the mother's: rule table (date, change, words affected, example), sounds gained and lost, examples daughter against mother, related words whose roots have diverged (alternations), affixes and the full word list with etymologies. The language sheet and the JSON carry the same account.
- Structures shown for derived words are in the mother's forms. Inflected forms are made of changed stems and affixes; no rule is applied to them afterwards.
- A daughter may use sounds the mother lacked (v, s, ʃ, ŋ…); the History tab lists them. Genre sound statistics (open syllables for sea-folk, etc.) describe the mother.

## 1.20.1
- Fix: a browser that still held a full dictionary copy written by a version before 1.9.0 migrated it as an overlay in which every entry missing from that old copy counted as a deliberate deletion (here 4,062 of 7,222). The generator then worked with a 3,160-entry dictionary, and a war tongue got 3 specialised sentences instead of 39 (words such as *soldier* and *charge* were missing). The migration now keeps only entries the user added; an overlay that removes more than 20% of the file is ignored and discarded at load, with a warning under the Generate button.

## 1.20.0
- Joining of morphemes (`derivationPhonology`): each language decides what happens when two vowels meet at a derivational or compound boundary (kept, first vowel dropped, or a glide inserted) and whether compounds take a linking vowel (about a third of languages). Shown in the *Word formation* card. Own random stream: no other form changes.
- History tab (prototype): the generated language is the proto-language, and one daughter language is derived by 8-12 ordered, dated sound changes chosen from a library of 16 (i-umlaut, palatalization, intervocalic voicing or spirantization, rhotacism, h-loss, w → v, nasal assimilation, syncope, vowel merger, apocope, final raising, final devoicing, final s-loss, cluster simplification, depalatalization). Rules apply only if they fit the inventory, change between 1.5% and 85% of the words and do not break the syllable structure of a word (otherwise that word keeps its form); rule sets that merge more than 3% of the words into homophones are discarded. The tab shows the rule table (date, change, words affected, example), the derivational affixes and a cognate table (daughter, proto, English, rules applied, etymology of derived words). Included in the language sheet and in the JSON.

## 1.19.0
- Word families (`tools/derivation/families.txt`): about 500 regular relations written by hand, from which `tools/derivation/families.mjs` creates 375 new dictionary entries (7,222 in all) and `tools/derivation/build.mjs` writes the pairs: relational adjectives and shelters of animals (*dog → canine, kennel, puppy*; *horse → equine, stable, foal*), trades (*bake → baker, bakery*), states and offices (*king → kingship, kingdom*), qualities and their verbs (*wide → width, widen*), privatives, reversals, and about 120 new compounds (*river + bank*, *fire + place*, *black + smith*). New entries inherit domain, era, culture and biome from their base. Derivation pairs: 812 → 1,312. `tools/lexicon/12b-family-parts.txt` adds the plain words that compounds need (hill, bank, bed, side, top…).
- Selection: the words added for derivation may now be up to 40% of the limit (before 25%), so about 25-29% of a lexicon is derived or compound (before about 12%). The lexicon grows to about 840 entries (genres about 1,200).
- Isolating languages write the two words of a compound apart, as they do their numerals; the others make one word.
- The Generated Lexicon tab is arranged by topic (human body, family, qualities, actions, animals, nature… 27 topics, collapsible, Open all / Close all); alphabetical lookup stays in the Dictionary tab.

## 1.18.1
- Fix: the *Word formation* card and the calendar tables used about half of the width of their panel; their tables now fill the card like the lexicon.

## 1.18.0
- Lexical derivation. About 810 pairs found in the English dictionary (`data/derivations.json`, made by `tools/derivation/build.mjs`): 290 derivations by suffix or prefix (*bake → baker*, *dark → darkness*, *fear → fearless*, *loyal → disloyal*, *turn → return*) and 520 compounds of two dictionary nouns (*night watch*, *fire giant*, *holy water*). Spelling coincidences (*flow → flower*, *count → counter*) are removed in `tools/derivation/exceptions.txt`, which can be edited.
- Each language has its own derivational morphemes (15 types: agent, action, result, quality, abstract, place, diminutive, feminine, adjective, privative, adverb, causative, negative, repetitive, excess). Some types share one affix (action/result, quality/abstract), about 15% of languages are prefixing, and negative, repetitive and excess prefixes are common in the others. Derivation has its own random stream: the roots of all other words, and the inflectional affixes, keep their forms for a given seed.
- A derived word or compound is built from the final forms of its bases (compounds follow the language's modifier/head order); when a form would equal another word it keeps an independent root. The lexicon selection adds the bases of a derived word and the derivatives of a word it already has, up to a quarter more entries than before (600 → at most 750; genre lexicons 900 → at most 1,125), only where the filters allow them.
- The Generated Lexicon tab opens with a *Word formation* card (affix table with examples, compounds) and shows the structure of each derived word; the Dictionary, the language sheet, the CSV (new `structure` column) and the JSON include it.

## 1.17.1
- Fix: in the Numerals tab the *Meaning* column no longer wraps; the numbers table widens to fit it and scrolls sideways inside its card if a number is very long.

## 1.17.0
- Numerals tab: *Numeral system* and *Variant* selectors (same options as in Generation, kept in step). Changing them regenerates the same language (same seed) with the new counting system.
- Each genre now has a default counting system, used when the choice is *Automatic* (dwarves and fey vigesimal; giants, orcs and nomads quinary; machines octal; merchants, sacred, arcane and infernal duodecimal; the others decimal). Without a genre the system is still drawn from the seed. Eras do not set a system.
- New *Meaning* column after *Ordinal* in the numbers table, in the converter, in the language sheet and in the JSON: the arithmetic behind the number with the multiplication sign, e.g. `(4 × 20) + 10`, `2.5 × 20`, `(2 × 10) − 1`.

## 1.16.2
- Fix: the *Expanded letters* box was a cell of the parameter grid (half width). It now sits inside the cluster grid and has exactly the width of the Onset and Coda boxes at every window size.

## 1.16.1
- Fix: the *Expanded letters* box now has the same border colour, legend style and width as the cluster boxes, and its labels wrap instead of overflowing.

## 1.16.0
- Calendar and time-measurement system (`src/calendar/`), with a new *Calendar* tab: logic table (each choice with the rule behind it), seasons, months, week, division of the day, short durations and time-keeping instruments, all named with the language's own words and numerals, plus a table of every time word of the dictionary by category.
- Rigidity grows with technology: nature-bound (no writing or clocks) → observed cycles and simple devices → fixed rules, canonical hours or bells → equal units and clocks. The era chosen by the user (else the genre's) sets it; no fixed 30-day months, epagomenal days, numbered hours or clocks before writing and calculation, while modern and later eras get numbered months, equal hours and decimal or 24 x 60 time.
- Further rules: intensive farming never uses a pure lunar year; herders get two pastures and moon phases; markets between villages give a short week named after them; the biome sets 2-3 (tropical), 4 (temperate) or 6-8 (polar) seasons; lunar calendars start the day at sunset; a restricted numeral system describes months and hours instead of numbering them.
- Day divisions: descriptive phases, unequal temporal hours (12 + 12), twelve animal double hours, night watches, ship watches with bells, canonical hours, five prayer times, equal hours, decimal time. Short durations: body actions, instruments or fractions of the hour.
- About 55 new time words in the dictionary (`tools/lexicon/12-time.txt`), filtered by the era like all other entries. The calendar is in the language sheet and the JSON export.

## 1.15.0
- Names: every word of every name now starts with a capital letter (epithet words, compound parts, markers). Letters with no capital form of their own are left as they are; esh, ezh, eng and similar symbols use their Unicode capitals (Ʃ, Ʒ, Ŋ).
- 30 selectable naming customs for personal names (Names tab, *Naming custom*), besides the genre default: single name, given + clan, given + epithet, title + given, Roman tria nomina, Greek (genitive + deme), Slavic patronymic, Icelandic, Gaelic Mac-/O-, Fitz-, Welsh "ap" chains, Scandinavian, Arabic nasab with nisba, Spanish double surname, East Asian family-first, North and South Indian, Sikh, Balinese birth order, Akan day names, Yoruba/Igbo circumstance names, teknonymy, Amazonian public and secret names, Native American nature name + clan, Ethiopian three-name chain, Mongolian clan and apotropaic names, Burmese day letters, Minangkabau matrilineal clan, necronymy, Inuit atiq.
- Markers ("son", "clan", day names, clan lists) are words of the language: taken from its lexicon when it has the word, otherwise made up once and kept fixed whatever the salt.

## 1.14.0
- Numeral system: each language gets a counting system drawn from the genre and the seed: decimal (about 70%), vigesimal, mixed decimal-vigesimal (French cut or Danish-type halves), quinary, restricted (1-2, 1-3 or 1-5, then "many"), and rare duodecimal and octal. Optional subtractive forms (19 = 20 − 1), units-before-tens order, and obligatory numeral classifiers (plural marking is then switched off).
- Gap-free (Greenberg) composition up to 999,999,999: every number has a form built from the roots; numeral entries of the lexicon follow the system and a restricted system drops what it cannot count. The numeral usually stands on the same side of the noun as the adjective (about 80%).
- New *Numerals* tab: system description, number converter with the parts of each number, table of cardinals and ordinals, classifier table. Four new controls in the Generation tab (system, variant, classifiers, position). Numerals are included in the export sheet and JSON.
- Four counting sentences in the universal set; restricted languages skip only those they cannot count (`notApplicableSamples`).

## 1.13.0
- Expanded letters: 11 groups of marked vowels and consonants (æ œ å ů ı ø; umlaut, acute, grave and circumflex vowels; þ ð ß ł; dot below, cedilla and tilde consonants). A language draws two or three letters of each chosen group (at most 4 extra vowels and 4 extra consonants), only those whose base letter it has. The letters are separate phonemes in roots, affixes and names.
- Ten genres use them by default (dwarven, sacred, orcish, giants, fey, draconic, infernal, arcane, undead, nomads); a new *Expanded letters* control in the Generation tab lets the user pick groups for any language.
- Word validity checks no longer assume a fixed list of vowels.

## 1.12.1
- Fix: the era and biome chosen by the user (or set by a genre) are now respected instead of only preferred. An entry is excluded when all its eras are later than the latest era chosen (no *plasma rifle* in a medieval war tongue; earlier and timeless words stay), and specialised words tied to biomes that were not chosen are left out. Sentences that need an excluded word are skipped instead of forcing it into the lexicon. Culture stays a preference.

## 1.12.0
- Proper-name generator (`src/names.js`) and a new *Names* tab: personal names, family/clan names, place names and epithets, built from the language's phonology (with the genre's sound bias) and, for meanings, from its own lexicon. Each of the 18 genres has its own naming custom and flavour words. The language sheet and the JSON export include a sample.

## 1.11.0
- Sentence grammar: yes/no questions with a question particle (final in head-final languages, initial otherwise), optative wishes (`May you live.`), subordinate clauses (complement and adverbial: `that`, `because`, `if`, `when`), comparatives (`longer than`) and verbal aspect (progressive, perfect).
- Agglutinative verbs gain optative, progressive and perfect suffixes; adjectives gain a comparative suffix. They are generated after the older affixes, so affixes of existing seeds do not change. Isolating and fusional languages use marker words (*may*, *more*, *than* and new progressive/perfect/question markers).
- 14 new universal frames (61 in total) and five new dictionary entries (question particle, progressive marker, perfect marker, *more*, *that* as complementizer; 6,695 entries). The sentence format gains `q=yn`, `mood=optative`, `cmp`, `/prog`, `/perf`, `comp=` and `adv=`.

## 1.10.0
- Language export: language sheet (standalone HTML, printable), Markdown, lexicon CSV and full-language JSON, from a button bar in the result panel (`src/export.js`).

## 1.9.0
- The vocabulary manager keeps only its differences from `data/vocabulary.json` (localStorage overlay) instead of a full copy; the generator uses the same edits; the old copy is migrated on first load.
- "Save to data/vocabulary.json" writes the merged dictionary back to the file (File System Access API, with a download fallback); "Download vocabulary.json" stays available.

## 1.8.0
- Choosing a genre also selects culture, biome and era in the Semantic profile, but only where the genre has a clear identity (marine: maritime + ocean; giant: alpine + prehistoric; machine: technocratic + futuristic; draconic: none). Selectors changed by hand are kept unless the genre names that dimension. Randomisation leaves the profile to the genre.

## 1.7.0
- Generation tab reorganised: three columns of equal height (genre + semantic profile + actions | phonology | morphosyntax); results in two balanced columns; tables no longer overflow their panels; the tab bar scrolls on narrow screens.
- Region selector removed (real-world regions made little sense for invented languages, only 51 entries used them, and "arctic" duplicated the biomes). The field stays in the dictionary data and in the vocabulary manager.
- Tags selector removed from the generator window (the engine still uses tags, for the genres). The Fantasy and Science fiction presets now fill culture and era instead of a tag.

## 1.6.0
- Universal sentences consolidated into 47 frames with alternatives (`My [hand|foot|head] hurts`, `I [hear|see|smell] you`, `Where is the [water|food|road]?`…): more example words and combinations per sentence without a longer list.
- New universal frames: question words (`[Where|When|Why] do you go?`), `[Look|Listen|Wait]!`, `Give me [water|food].`
- Sample sentences accept alternatives in every slot, including verbs and question words.

## 1.5.0
- Sample Sentences tab in two columns: Universal Sentences (by topic) and Specialised Sentences (by topic, per genre).
- Sentence sets rebuilt: universal sentences based on semantic primes and basic human needs, 20–39 specialised sentences for each of the 18 genres.
- Sentence sources in `tools/sentences/*.txt`, compiled and checked against the dictionary by `node tools/sentences/build.mjs`.
- A language always contains the dictionary senses its sentences need. README rewritten in English.

## 1.4.0
- 18 language genres (war, orcish, giant, marine, fey, draconic, dwarven, infernal, arcane, machine, hive, women's secret tongue, artisan, thieves, nomad, sacred, undead, merchant): structure defaults, sound bias and semantic weights.
- Dictionary expanded from 2,634 to about 6,600 entries (war, maritime, craft, magic, faith and more), built from `tools/lexicon/*.txt`.

## 1.3.0
- Consonant-cluster menus: separate onset and coda sets and a maximum cluster length.

## 1.2.0
- Agglutinative languages now really agglutinate: suffix chains on verbs (ability, negation, tense, agreement) and nouns (number, possessor, case), linking vowels, fusional verb endings, pro-drop. This fixed the defect that agglutinative languages only looked agglutinative.

## 1.1.0
- Project restructured into ES modules with a single schema (vocabulary schema 2), vocabulary audit and consolidation, vocabulary manager, automated tests.

## 1.0.0
- First version: single-page generator with phonology, basic morphology, lexicon, 50 fixed sample sentences.
