# Stone Temple Cards Game

Gioco di carte digitale per la palestra **Stone Temple Tao**, giocabile dal telefono con 39 personaggi della palestra (tra cui il Maestro Liming Yue e il Gatto Dorato) e 2 Leggende del Taijiquan stile Chen.

- **Contro il computer**, con tre livelli di difficoltà: facile, normale e difficile.
- **Torneo**: 5 incontri contro squadre sempre più forti, fino al Tempio dei Maestri.
- **In 2 giocatori sullo stesso telefono**, passandoselo a ogni turno.
- **Online su due telefoni**: chi crea la partita riceve un codice di 5 caratteri, l'altro lo inserisce. La partita passa per Supabase Realtime (lo stesso server di account e classifica), senza account, su qualsiasi rete.
- **Tutorial** guidato dal Maestro Samuele per la prima partita.
- **Carte da sbloccare**: si parte con 10 carte, ogni vittoria ne sblocca una (o tutte subito dalle impostazioni).
- **Classifica** di giocatori e carte, salvata sul telefono (comprese le partite online).
- **Account e classifica generale**: all'apertura si entra con email e password (o si gioca senza account), con «Password dimenticata?» per riceverne una nuova via email e «Cambia password» dal profilo; livelli con punti esperienza a ogni sfida, classifica di tutti i giocatori e carte sbloccate salvate online, da ritrovare su un altro telefono.
- **Suoni e musica** sintetizzati nel browser, **vibrazione** sui colpi forti, **partita salvata** in automatico e **installabile come app**, anche offline.
- **Collezione** con tutte le carte originali e i valori usati in gioco.
- **Sfide in 3D**: a ogni azione parte una scena con gli stessi personaggi, le stesse arene e lo stesso Kung Fu di Stone Temple Smash. Ogni persona ha il viso, i capelli e la divisa della sua carta; ogni mossa ha il suo gesto, il nome cinese e il suo effetto, e il bersaglio reagisce al risultato vero: danni, schivata, immunità, stordimento, confusione, K.O. Vale contro il computer, in due, online, nella Modalità Storia e nei replay.
- **Ingressi, coppie, fusioni e armi**: ognuno entra in campo a modo suo e fa il saluto; le tecniche di coppia uniscono il Qi in una sfera; la fusione ha il suo ballo; chi ha un'arma la impugna davvero.
- **Aura** in base al grado (Maestri e Leggende restano accesi), anello a terra col colore della squadra, dorato o iridescente per le carte speciali.
- **Velocità di gioco** regolabile in ogni momento (lenta, normale, veloce): pensata anche per chi ha bisogno di più tempo per leggere.
- **Modalità Storia**: un viaggio a piedi in stile gioco di ruolo portatile, con città, percorsi, grotte e palestre (vedi sotto).
- **Promemoria di accesso**: chi gioca senza account vede in home (e a fine partita) un invito ad accedere o registrarsi, che serve per le statistiche di gioco e per entrare in classifica. "Più tardi" lo nasconde fino alla prossima visita.
- **Chat della palestra**: dalla home, "💬 Chat della palestra", tutti i giocatori con l'account si scrivono (fino a 300 caratteri, un messaggio ogni 3 secondi). Il pulsante 😀 accanto al messaggio apre le emoji: toccandone una si aggiunge dove c'è il cursore. Notifiche in app: quando arriva un messaggio compare un avviso in alto (toccandolo si apre la chat) e il pulsante della home mostra quanti messaggi non hai letto. Si cancellano i propri messaggi e si silenzia chi disturba (solo sul proprio telefono). Si attiva con `supabase/aggiornamento-5.sql` (vedi sotto).
- **Il grido di Liming Yue**: la sua mossa *Onomotopia Disastrosa* si grida al microfono. Il gioco ascolta e riconosce «Shuaaa!», «Iiii!» o «Paaa!» dalla forma del suono (fruscio iniziale, vocale i o a), senza servizi su internet (`voce.js`). Chi non può o non vuole usare il microfono gioca a orecchio: il Maestro grida con la sua voce vera e bisogna riconoscere quale grido è. Il computer riesce 6 volte su 10.
- **Novità**: dopo ogni aggiornamento, alla prima apertura compare un avviso con le novità (resta finché non si tocca "Ho capito"); tutte le novità si rileggono dal menu, in "📰 Novità". Chi gioca per la prima volta non lo vede. Le novità stanno in `novita.js`: a ogni aggiornamento si aggiunge una voce in cima alla lista.

## Stone Temple Smash

Dal menu iniziale, "👊 Stone Temple Smash": picchiaduro 2.5D di Kung Fu con tutte le 41 carte pubbliche, da 2 a 4 lottatori e quattro arene (tempio, palestra di Lancenigo, Chenjiagou, parco inglese). Ogni colpo alza la percentuale, chi esce dal ring perde una vita (tre a testa). Contro il computer o in due sullo stesso computer (tastiera e joystick); sul telefono in orizzontale con levetta e pulsanti.

- **Online**: uno contro uno su due dispositivi, con il codice partita. `rete.js` fa girare la stessa partita sui due lati e scambia solo i comandi; quando un comando arriva tardi torna indietro e corregge.
- **Mosse a tema**: `temi.js` ha il copione di ogni mossa speciale (cosa compare addosso, cosa vola, cosa resta sul bersaglio), `oggetti.js` gli oggetti 3D fatti dal codice. Una carta nuova ha bisogno di una riga per mossa in `TEMI`: `node tools/test-temi.mjs` dice se ne manca una.
- **Colpi normali**: ogni comando pesca da un mazzo (`COMANDI` in `regole.js`), le raffiche di leggero da `SERIE`. In un mazzo i colpi arrivano tutti allo stesso fotogramma: cambia la figura, non il tempo.
- **Leve**: `LEVE` e `PRESA` in `regole.js` (tempi, danni, dove sta l'avversario), le pose dei due corpi e le mani in `pose.js` (`SUBITE`, `MANI`), inquadrature e filo d'oro in `leve.js`.
- **Allenamento e Scala dei Maestri**: la logica sta in `smash/percorsi.js` (lezioni, maestro che si fa colpire, avversari e difficoltà dei gradini), senza grafica, e la controlla `tools/test-smash.mjs`. La Scala si salva sul telefono con le altre preferenze di Smash (`stt_smash`).
- **Pulsanti**: grandi e per mancini, classi `grandi` e `mancino` in `smash/smash.css`; si scelgono in "Mosse e comandi".
- **Segnala un problema**: `segnala.js` si carica per primo e tiene gli ultimi 5 errori sul telefono (`stt_errori`). Non manda niente da solo: prepara il testo, lo manda la persona.
- **Schermo in verticale**: l'app installata resta in verticale (`manifest.webmanifest`) e molti tengono bloccata la rotazione, quindi Smash non aspetta che lo schermo giri: finché è in verticale si disegna coricato (classe `coricato` in `smash/smash.css`). Nello stile di Smash si usano `--vw`, `--vh` e `--bordo-*` al posto di `vw`, `vh` ed `env(safe-area-inset-*)`, e i tocchi passano da `punto()` in `comandi.js`.
- **Telefoni**: caricano i personaggi di `smash/modelli/leggeri/`, con circa un quarto dei triangoli. Chi rifà un personaggio li rifà tutti e due: `node tools/smash-scolpisci.mjs nome` e `node tools/smash-scolpisci.mjs --leggeri nome`. `motore/quality.js` abbassa la qualità se il telefono non ce la fa; `node tools/test-qualita.mjs` controlla entrambe le cose.
- **Leve nelle sfide con le carte**: `levaPronta` e `LEVA` in `engine.js` (una prova per turno, solo a mani nude, danni +25%), il cerchio in `tempoLeva` di `ui.js`, la scena in `scenaLeva` di `smash/sfida.js`. L'esito viaggia con la mossa (`leva: true | false`), quindi online e replay restano uguali per tutti.
- **Attacco normale delle sfide**: le figure stile Chen stanno in `FIGURE_CHEN` (`regole.js`), quelle con le armi in `FIGURE_ARMI` (`armi.js`).
- I file stanno in `smash/` e si scaricano solo quando servono (ogni personaggio pesa circa 2 MB, poi resta sul telefono). `regole.js` ha mosse, fisica e computer (senza grafica), `schede.js` i lottatori presi dalle altre carte, `gioco.js` il ciclo di gioco e le schermate, `sfida.js` le scene delle sfide con le carte, `arena.js` e `arene/` i luoghi, `pose.js` le animazioni, `entrate.js` gli ingressi, `armi.js` le armi, `lottatore.js` il personaggio, `leve.js` le riprese delle leve, `comandi.js` tastiera, joystick e tocco, `motore/` luci e materiali.
- `node tools/test-smash.mjs [parte del nome]` controlla le regole; `node tools/smash-tara.mjs 0` misura l'equilibrio tra tutti i lottatori, con un numero più alto ritrova i pesi in `TARATURA`.
- I personaggi nascono dalle carte: misure e colori in `tools/smash-persone.json`, poi `python tools/smash-volti.py` e `node tools/smash-scolpisci.mjs` rifanno `smash/modelli/`. Tutto sul computer, nessuna foto esce.
- Per lavorarci: `node tools/server-prova.mjs 8772` e `tools/smash-gioco.html`, `tools/smash-sfida.html`, `tools/smash-arena.html`, `tools/smash-prova.html`.

## Modalità Storia

Dal menu iniziale, "📖 Modalità Storia". Si crea il proprio personaggio (nome, capelli, colori di pelle, divisa, pantaloni e cintura; si cambia poi dalla Tessera) e si parte da casa, a Lancenigo.

- **Il mondo**: Lancenigo, Percorso 1, Ponte della Priula, la Grotta del Montello (buia), Percorso 2, Treviso con l'aeroporto, l'Inghilterra (sotto la pioggia) con la Grotta dei Sussurri, Chenjiagou e il Tempio Ancestrale. Ci si muove a caselle con la croce direzionale (o le frecce/WASD), A parla ed esamina (Z, spazio, invio), B annulla e, tenuto premuto, fa correre (X), MENU apre carte, tessera e salvataggio (M o Esc). Le sporgenze si saltano solo verso il basso; di sera e di notte i luoghi all'aperto cambiano luce.
- **La trama**: il Maestro Samuele dà il primo compagno (Grazia, Alessandro o Annastella) e due allieve; il rivale Tommaso si ripresenta tre volte. Quattro sigilli: Federica (Palestrina delle medie), il Maestro Liming Yue (Inghilterra), Chen Delang (Piazza del Taiji), e infine Samuele alla Stone Temple Tao, dopo aver incontrato le Leggende nel Tempio Ancestrale.
- **Musiche**: ogni tipo di incontro ha il suo tema chiptune originale, con intro a scala discendente: spiriti selvatici, allenatori, rivale, capopalestra, Leggende e sfida finale; la fanfara accompagna premi e livelli dopo una vittoria. Il tema parte già quando un allenatore ti vede. Fuori dalla storia: allenatore contro il computer, rivale in 2 e online, capopalestra all'ultimo incontro del torneo; nei menu resta la musica del tempio.
- **Le sfide** si giocano con il motore e lo schermo di sempre. Gli allenatori ti sfidano quando ti vedono; chi perde paga il 10% delle monete e torna all'ultima città.
- **Difficoltà**: facile, normale o difficile. Si sceglie all'inizio del viaggio e si cambia quando si vuole dal menu (vale dalla sfida dopo, Arena compresa). Normale lascia gli avversari come nella mappa; facile e difficile spostano di un gradino l'IA dell'avversario e gli danno il 10% di PV in meno o l'8% in più (e metà di tanto sull'ATK): tabella `DIFF` in `storia.js`.
- **Spiriti selvatici**: nell'erba alta (e nelle grotte) saltano fuori gli spiriti delle carte. Si combatte o si scappa; chi vince può usare una **pergamena** per reclutarli (riesce più spesso con gli Allievi, meno con Istruttori e Maestri).
- **Livelli delle carte**: ogni carta in squadra guadagna esperienza (anche perdendo, un terzo); ogni livello dà +4% a PV, ATK e DEF, fino al livello 10 (15, 20 e 25 con l'evoluzione). **Potenziare** una carta (dal menu Carte) usa una copia doppia e qualche moneta: +1 livello subito.
- **Evolvere** (dal menu Carte): una carta al livello massimo evolve con una copia doppia, i **Frammenti del Qi** e qualche moneta (★: 3 frammenti e 1000 ₵, ★★: 6 e 3000, ★★★: 10 e 8000), con la scena della trasformazione. Ogni stadio alza il livello massimo di 5 e dà più PV, ATK e DEF, ma costa 1 Punto Dojo in più: nel dettaglio della carta si sceglie con quale forma combattere. I frammenti si vincono all'Arena del Tempio: 1 per campione (2 dal piano 15, 3 dal 30) e 1 con la sfida del giorno.
- **Comprare, vendere, scambiare**: in bottega pergamene e bustine (Allievi, Istruttori, Maestri: più sigilli hai, più alto il livello della carta che esce) e si vendono le copie doppie. Alcuni abitanti propongono scambi di carte.
- **Squadra**: 4 carte e 10 Punti Dojo come nel gioco normale; le carte trovate nella storia si sbloccano anche nel resto del gioco. Le carte segrete restano fuori dalla storia.
- **Arena del Tempio** (Lancenigo, a destra della Stone Temple Tao): una torre di sfide senza fine, aperta dal primo sigillo. Al piano N una squadra a caso di livello 1 + N/2 (anche oltre il 10), sempre la stessa per lo stesso viaggio e piano; il computer passa da facile a normale (dal piano 6) e difficile (dal 16); la palestra cambia a ogni piano. Ogni 5 piani un campione (Tommaso, Federica, Liming Yue, Chen Delang, Samuele, le Leggende, poi da capo più forti): vale 3 pergamene e una carta (Istruttore, Maestro dal piano 15, Leggenda dal 30). Ogni 10 piani un traguardo: chi perde riparte dall'ultimo, senza perdere monete. La **sfida del giorno** ha una regola diversa ogni giorno, uguale per tutti (solo Allievi, tre Maestri nella Piazza del Taiji, squadra da 7 Punti Dojo...), avversari di un livello sopra la tua squadra e un premio in più una volta al giorno. Il record sta nella Tessera.
- **La Grotta dei Sussurri** (sidestory in Inghilterra): dopo aver battuto il Maestro Liming Yue, lui confessa che lo spirito della sua carta è scappato e grida nella grotta del parco (il bobby all'ingresso ora ti lascia passare). Dentro si sentono le sue grida vere, registrate («Shuaaa», «Iiii», «Paaa», «Taaan», «Zsss»…), con le scritte che indicano da dove arrivano; con le cuffie si sente anche da che parte (audio stereo). Per raggiungerlo si risponde alle sue tre grida colpendo le lanterne di pietra nello stesso ordine (diverso per ogni viaggio). Lo spirito ti fa gridare con lui al microfono e poi ti sfida, con il remix delle sue grida come musica: vincendo, la carta di Liming Yue si unisce a te. Le mutande ritrovate nella grotta si riportano al Maestro in cambio di monete. Liming Yue si trova solo qui (non esce dalle vittorie a caso né dalle bustine); Gatto Dorato e Giulia Gagno si incontrano nella grotta e sul Percorso 2; Margherita Carli sul Percorso 1, Ruben Rossi a Ponte della Priula, Simone Squizzato nella Grotta del Montello, Roberto Morini nel parco inglese; Arian Ghadimi sul Percorso 1, Raffaele Gatto a Ponte della Priula, Luca Vellardi nella Grotta del Montello, Margian Ghadimi e Sonia Pompeiano sul Percorso 2, il Maestro John Higginson (raro) nel parco inglese.
- Il viaggio si salva da solo (a ogni porta, sfida e acquisto) sul telefono. Mappe e trama stanno in `mondo.js` (anche l'Arena), il motore del mondo in `storia.js`; `node tools/test-storia.js` controlla che le mappe siano percorribili e che le squadre dell'Arena siano valide.

### Aggiornamento automatico su tutti i telefoni

Il numero di versione sta in `index.html` (`<meta name="versione">` e `?v=` sugli script), in `versione.json` e nel nome della cache di `sw.js`; `node tools/nuova-versione.js` li alza tutti insieme (`push.bat` lo fa da solo quando ci sono modifiche). Ogni telefono con il gioco aperto controlla `versione.json` all'avvio, ogni 5 minuti e quando l'app torna in primo piano: se la versione è cambiata mostra "Nuovo aggiornamento: il gioco si riavvia…" e si ricarica da solo con i file nuovi. Non lo fa mai a metà di una sfida online, di una sfida della Modalità Storia o di una scena 3D: aspetta la fine (le altre partite si salvano e si riprendono). Le app aperte con una versione precedente alla 30 le ricarica una volta il service worker.

## Come aprirlo

Il gioco è una pagina web statica (`index.html` + `engine.js` + `ui.js` + cartella `img/`) e non ha bisogno di installazioni.

- **Dal computer**: scarica la cartella e apri `index.html` nel browser.
- **Online con GitHub Pages**: https://contesamuele999-dev.github.io/Stonegame/ (dalla repo pubblica `Stonegame`, branch `main`, cartella `/ (root)`; Pages si attiva da Settings → Pages).

### Animazioni

Dalle impostazioni si accendono o spengono le **animazioni 3D**. Nelle scene la squadra di chi tiene il telefono è sempre in primo piano e quella avversaria sullo sfondo, chiunque attacchi (in 2 sullo stesso telefono vale per chi ha il turno, online per ciascun telefono). La **velocità di gioco** (🐢 lenta, ▶ normale, 🐇 veloce) si sceglie dalle impostazioni e con i tre tasti sempre visibili in alto a destra durante la partita (e in basso a destra durante le scene 3D): rallenta o accelera le scene, le mosse del computer e le scritte. Toccando lo schermo durante una scena la si fa scorrere velocemente. Se il telefono non supporta la grafica 3D (WebGL) il gioco usa automaticamente le animazioni semplici.

### Account (Supabase)

Account, livelli, classifica generale e collezione stanno su Supabase (`cloud.js`, senza librerie). Il database si crea una volta incollando `supabase/schema.sql` nell'editor SQL del progetto. La chiave "anon" nel codice è pubblica per natura: i dati sono protetti dalle regole del database (ognuno modifica solo il proprio nome; i punti si assegnano solo con la funzione `registra_partita`, al massimo una partita al minuto).

Nelle impostazioni di Supabase:
- *Authentication → URL Configuration*: Site URL `https://contesamuele999-dev.github.io/Stonegame/` (serve per i link nelle email: conferma dell'account e nuova password).
- *Authentication → Sign In / Providers → Email*: con "Confirm email" attivo chi si registra deve prima aprire il link nell'email; spento, entra subito.
- Il servizio email incluso in Supabase manda pochi messaggi l'ora: con tanti giocatori conviene collegare un servizio email proprio (*Authentication → SMTP*).

Missioni, medaglie e classifica della settimana si attivano incollando anche `supabase/aggiornamento-2.sql` (una volta, dopo `schema.sql`). Finché non c'è, il gioco funziona lo stesso, ma chi ha l'account non può riscuotere le missioni, le medaglie restano solo sul telefono e la classifica mostra solo quella di sempre.

La Modalità Storia si salva sul telefono a ogni passo, a ogni porta e quando l'app va in secondo piano. Per chi ha l'account si salva anche online incollando `supabase/aggiornamento-3.sql` (una volta, dopo `schema.sql`): così il viaggio si ritrova anche se il telefono cancella i dati del sito (succede su iPhone dopo qualche giorno senza aprirlo, nei browser dentro le app e in navigazione privata) o si cambia telefono. Finché non c'è, la storia resta solo sul telefono.

Le sfide della Modalità Storia e dell'Arena del Tempio valgono punti dell'account incollando `supabase/aggiornamento-4.sql` (una volta, dopo `schema.sql`): la storia vale come il computer al livello dell'avversario, l'Arena come il torneo (40 punti a vittoria). Finché non c'è, per chi ha l'account queste sfide non danno punti (senza account i punti sul telefono arrivano lo stesso).

La chat della palestra si attiva incollando `supabase/aggiornamento-5.sql` (una volta, dopo `schema.sql`): crea la tabella dei messaggi, visibile solo a chi ha l'account, e la funzione `scrivi_chat` che firma ogni messaggio con il nome del giocatore, controlla la lunghezza e frena le raffiche. Si tengono gli ultimi 1000 messaggi. Il gioco chiede i messaggi nuovi ogni 4 secondi con la chat aperta, ogni 20 altrimenti, e mai con l'app in secondo piano. Finché lo script non c'è, la chat dice che non è ancora attiva.

### Progressi

- **Livelli**: si guadagnano punti a ogni sfida (contro il computer, torneo, tutorial, online, Modalità Storia e Arena; non in 2 sullo stesso telefono). Con l'account i punti stanno online, senza account restano sul telefono.
- **Premi di livello**: le palestre di Lancenigo e Ponte della Priula ci sono da subito; quella di Liming Yue si sblocca al livello 4 e la piazza di Chenjiagou all'8. "Sblocca tutte le carte" nelle impostazioni sblocca anche queste. Le armi invece si ricevono in partita.
- **Carte speciali**: una carta diventa **dorata** dopo 5 vittorie con lei in squadra e **olografica** dopo 15 (bordo e riflessi nella collezione, in partita e sotto i piedi nelle scene 3D).
- **Evoluzione** (stile Super Saiyan): tre stadi oltre la carta base, ★ Risveglio, ★★ Fiamma del Drago e ★★★ Ascesa del Tempio. Si sbloccano con 25, 50 e 100 vittorie con la carta in squadra, oppure evolvendola nella Modalità Storia (vale poi in tutto il gioco). Ogni stadio dà +16%, +28% e +42% a PV, ATK e DEF, alza l'aura di un gradino nell'arena 3D (al terzo stadio l'aura azzurra dell'Ascesa) e costa 1 Punto Dojo in più: la forma si sceglie toccando la stella sulla carta quando si fa la squadra. Il bonus è stato provato con migliaia di partite simulate (`node tools/evoluzione.js`): una squadra con una carta evoluta, a parità di Punti Dojo, vince circa il 52-53%. Online e nei replay la forma viaggia con la squadra.
- **Missioni**: 3 al giorno (30 punti) e 2 a settimana (120 punti), uguali per tutti; il premio si riscuote dalla schermata Missioni. Con l'account lo assegna il database, una volta sola per missione.
- **Medaglie**: 18 traguardi (prima vittoria, imbattuto, rimonta, doppio K.O., tutte le palestre, impugnare tutte le armi...), una nascosta.
- **Classifica della settimana**: nella schermata dell'account, i punti fatti da lunedì; accanto resta quella di sempre.

## Regolamento

**La squadra.** Ogni giocatore sceglie **4 carte** spendendo al massimo **10 Punti Dojo** (il costo è il numero dorato sulla carta). Le prime 3 vanno in campo; la quarta resta in riserva ed entra da sola quando una tua carta va K.O.

**Il turno.** Nel tuo turno **ogni carta in campo agisce una volta**, nell'ordine che preferisci. Per ciascuna scegli l'**Attacco** base oppure una delle sue **mosse speciali**. Ogni mossa speciale ha una ricarica (i turni da aspettare prima di riusarla), e alcune si usano una sola volta per partita. Chi inizia (a sorte) al primo turno agisce con 2 carte sole e solo con attacchi base: così la partenza è equa.

**I danni.** Danni = ATK × 50 ÷ (50 + DEF del bersaglio), con una piccola variazione casuale (±10%). DEF 50 dimezza il colpo, DEF 100 lo riduce a un terzo.

**Gli effetti.**
- *Stordimento / Paralisi*: la carta salta la sua azione. Finito lo stordimento, per un turno non può essere stordita di nuovo (niente stordimenti a catena).
- *Confusione*: a ogni azione offensiva c'è il 35% di probabilità di colpirsi per sbaglio.
- *Tecniche bloccate*: solo attacco base.
- Gli effetti durano i turni indicati. Uno stesso effetto non si somma: si rinnova.
- Il grado conta: diverse mosse fanno effetto doppio sugli **Istruttori** o sui **Maestri**, come scritto sulle carte.

**Cambio.** Dal secondo turno una carta in campo può tornare in riserva al posto della sua azione: entra la riserva, che agisce dal turno dopo. Serve a salvare una carta quasi K.O.

**Combo.** Se una tua carta colpisce un avversario già colpito in questo turno da un'altra tua carta, il colpo fa +15% di danni: conviene concentrarsi su un bersaglio.

**Qi di squadra.** Ogni squadra ha una barra di Qi che si carica perdendo PV (0,3 punti per PV perso). Piena, nel tuo turno si libera il 🔥 *Colpo del Tempio*: tutta la tua squadra in campo recupera 20 PV e ogni avversario in campo subisce 25 danni che ignorano la difesa. Non usa l'azione di una carta. Aiuta chi sta perdendo a rimontare.

**Tecniche di coppia.** Ogni Allievo ha un elemento: 🔥 Fuoco (Lorenzo Pattaro, Caterina, Alessandro, Remigio, Giulia, Arian), 🌪️ Vento (Vittorio, Celeste, Christian, Margherita, Raffaele, Margian), ⛰️ Montagna (Viola, Adriano, Simone, Annastella, Luca), 🌳 Foresta (Nicole, Annalisa, Ruben, Grazia, Gatto Dorato, Sonia). Due Allievi in campo che non hanno ancora agito uniscono le azioni in una tecnica decisa dalla coppia di elementi, con gli ATK sommati. Costa l'azione di entrambi e la squadra aspetta 4 turni prima di farne un'altra. Le tecniche sono 10 e stanno nella tabella `DUO` di `engine.js`.

**Fusione.** Una volta per partita due carte qualsiasi in campo che non hanno ancora agito si fondono per sempre, unendo gli indici: PV sommati, la più forte tra ATK e DEF più una parte dell'altra (50% e 30%), tutte le mosse (non le passive della seconda carta). Il nome è metà di ciascuno (Lorenzo + Nicole = Loreole). Costa l'azione di entrambe, il posto libero lo prende la riserva, e se la fusione va K.O. si perdono entrambe. Nell'arena 3D i due fanno il balletto e la telecamera stringe sugli indici che si toccano; la carta fusa ha mezza faccia per parte.

**Fatica.** Dal round 8 ogni colpo fa il 10% di danni in più, e così ogni round che passa (+20% al 9, +30% al 10...): le sfide non si trascinano.

Sulle carte in campo i simboli in basso a sinistra mostrano le mosse speciali: ✦ pronta, il numero sono i turni di ricarica, – già usata. Nell'anteprima dei danni "K.O.?" vuol dire che il colpo può mandare K.O. con un buon tiro.

**Sinergie.** Alcune combinazioni di gradi danno un bonus alla squadra:
- *Linea dei Maestri* (almeno 2 Maestri): i Maestri hanno +15 PV.
- *Istruttori affiatati* (almeno 2 Istruttori): gli Istruttori hanno +8 ATK.
- *Forza degli allievi* (almeno 3 Allievi): gli Allievi hanno +8 DEF.
- *Scuola completa* (almeno un Maestro, un Istruttore e un Allievo): tutte le carte +10 PV.

**Eventi in palestra.** Ogni 3 round capita qualcosa che vale per tutte le carte in campo, di entrambe le squadre, per un round: Lezione extra (+15 PV), Aria condizionata rotta (ATK −15%), Il Maestro osserva (+10 ATK a Maestri e Istruttori), Musica a palla (+10 ATK), Pulizie del tatami (via gli effetti negativi), Riscaldamento (+15 DEF). Si possono spegnere dalle impostazioni.

**Gradi.** Il grado è quello stampato sulla carta: Maestri (Andrea, Chen Delang, Chicca Fossa, Elia Moretton, John Higginson, Katya, Liming Yue, Mario Antoldi), Istruttori (Samuele Contessa, Niccolò Cividini, Strahinja Crnic, Federica Siciliano, Lorenzo Signorello), Allievi (tutte le carte senza grado stampato). Le **Leggende** Chen Wangting (Fondatore Supremo) e Chen Zhenglei (Gran Maestro) costano 6 Punti Dojo, contano come Maestri e si sbloccano vincendo il torneo.

**Palestre (carte terreno).** Ogni sfida si combatte in una palestra, scelta prima della partita o a sorte; il suo effetto vale per entrambe le squadre e nell'arena 3D cambiano fondale e pavimento.
- *Stone Temple Tao* (Lancenigo, sede principale): tutte le carte +15 PV e gli eventi in palestra capitano ogni 2 round invece di 3.
- *Palestrina delle medie* (Ponte della Priula): gli Allievi hanno +10 ATK e +10 DEF.
- *Palestra del Maestro Liming Yue* (Inghilterra): le mosse speciali si ricaricano un turno prima.
- *Piazza del Taiji* (Chenjiagou, Cina): Maestri e Leggende hanno +10 ATK e +10 DEF.

**Armi (potenziamenti).** Le armi dello stile Chen non si scelgono prima: si ricevono in partita. Ogni volta che una tua carta va K.O. ricevi un'arma a caso (dal seme della partita, come le carte effetto). Nel tuo turno la tocchi e scegli a quale tua carta in campo darla: una sola arma per carta, non costa l'azione. Il computer fa lo stesso. Nell'arena 3D il lottatore la tiene in mano.
- *Spada* (Jian): +15 ATK.
- *Doppia spada* (Shuang Jian): l'attacco base colpisce due volte, ognuna al 65%.
- *Sciabola* (Dao): l'attacco base fa +8 danni.
- *Doppia sciabola* (Shuang Dao): l'attacco base colpisce anche un secondo avversario a caso, al 50%.
- *Lancia* (Qiang): tutti i suoi colpi ignorano 15 punti di DEF.
- *Alabarda* (Chunqiu Dadao): +25 ATK ma −10 DEF.
- *Bastone al sopracciglio* (Qimei Gun): +15 DEF e l'attacco base stordisce per 1 turno nel 20% dei casi.
- *Asta lunga* (Da Gan): +25 DEF.

Armi e palestre sono state bilanciate come le carte con migliaia di partite simulate: le armi si equivalgono (chi le usa vince fra il 46 e il 49%: sotto il 50% perché le riceve chi sta perdendo carte). Dato che l'arma arriva a chi perde una carta, aiuta a rimontare: chi perde la prima carta vince il 38% delle sfide, contro il 33% senza armi.

**Carte effetto.** All'inizio ognuno pesca 2 carte effetto da un mazzo di 8 (la pesca dipende dal seme della partita: è identica sui due telefoni online e nei replay). Dal secondo turno se ne può giocare una per turno, senza usare l'azione di una carta; ognuna vale una volta sola. Il computer le usa anche lui. Si possono spegnere dalle impostazioni.
- 💧 *Pausa acqua*: una tua carta recupera 30 PV.
- 🍵 *Tè del Maestro*: toglie tutti gli effetti negativi a una tua carta.
- 📣 *Grido di battaglia*: tutta la tua squadra in campo +15 ATK fino al tuo prossimo turno.
- 🛡️ *Guardia alta*: tutta la tua squadra in campo +20 DEF fino al tuo prossimo turno.
- 🧘 *Concentrazione*: le mosse speciali di una tua carta tornano subito pronte.
- 🫧 *Tatami scivoloso*: un avversario resta stordito per 1 turno.
- 🔄 *Cambio in panchina*: una tua carta in campo torna in riserva e la riserva entra al suo posto.
- 💥 *Kiai*: 20 danni a un avversario, che ignorano la difesa.

**Torneo dal vivo.** Per le serate in palestra: chi organizza sceglie 4 o 8 giocatori e scrive i nomi, l'app li mescola e prepara il tabellone (quarti, semifinali, finale). Ogni incontro si gioca sul telefono di chi organizza ("Gioca qui", in 2 sullo stesso telefono) oppure altrove, segnando chi ha vinto; un risultato si può correggere finché il turno dopo non è giocato. Alla fine, la schermata del campione.

**Replay.** A fine partita "📤 Condividi" crea un link (WhatsApp, email…) con dentro, compressi, il setup della sfida e tutte le mosse: chi lo apre rivede l'intera sfida in 3D. "▶ Rivedi" la riguarda subito. Le sfide con carte segrete si rivedono solo se le si è sbloccate.

**Consiglio.** Nel proprio turno (non online) il pulsante 💡 mostra la mossa che sceglierebbe il computer; "Fai così" la esegue.

**Vittoria.** Vince chi manda K.O. tutte le carte avversarie, riserva compresa.

**Segreti.** Quando Chen usa la *Spallata del Prodigio*, a volte parte la musica dei Prodigy e i danni raddoppiano.

## Cosa è cambiato rispetto alle carte stampate

I **nomi delle mosse non sono stati toccati**. Sono cambiati i punti e, dove serviva, gli effetti, per tre motivi:

1. **Rendere giocabili gli effetti.** Alcune mosse avevano bisogno di una regola precisa. *Rimprovero Costruttivo* di Andrea e *Organizzazione Confusionaria* di Strahinja avevano lo stesso testo: ora hanno effetti diversi. *Sparizione Ultragenitoriale* ora scambia Vittorio con la riserva. *Chioma Rinata* trasforma Celeste in un'altra carta in campo.
2. **Aggiungere i PV** (punti vita), che sulle carte non c'erano.
3. **Bilanciare.** Ho fatto giocare il computer contro sé stesso per migliaia di partite con squadre casuali e ho corretto i valori finché ogni carta vinceva più o meno quanto le altre, tenendo conto del suo costo.

**Regola dei gradi.** Un Allievo non ha mai PV, ATK o DEF più alti di quelli di un Istruttore, di un Maestro o di una Leggenda: oggi il tetto è 140 PV, 65 ATK e 55 DEF. I PV di Istruttori, Maestri e Leggende li calcola `hpFor` in `engine.js`, molto sopra gli Allievi (da 175 a 300): si parte da 180 (Istruttori, costo 3), 235 (Maestri, costo 4) e 300 (Leggende, costo 6), ogni 2 punti di ATK+DEF sopra la media del grado tolgono 1 PV e ogni Punto Dojo di costo in più ne aggiunge 30. Mario Antoldi (185), Chicca Fossa (190, sotto Samuele), Andrea (205) e Chen Wangting (300) hanno PV fissi (`hpFix`). Le Leggende hanno PV, ATK e DEF più alti di qualunque altra carta; Chen Zhenglei non supera mai Chen Wangting e Andrea non sta mai sotto Samuele. Sotto le Leggende, le carte con ATK+DEF più alti sono Elia, Andrea, Chen Delang, Samuele e Strahinja. Gli Allievi si bilanciano con il costo e con le mosse. `tools/test-combattimento.js` lo controlla, carte segrete comprese.

Valori in gioco (a sinistra della freccia il valore stampato sulla carta):

| Carta | Grado | Costo | PV | ATK | DEF |
|---|---|---|---|---|---|
| Chen Wangting | Fondatore Supremo | 6 | 300 | ∞ → **95** | ∞ → **90** |
| Chen Zhenglei | Gran Maestro | 6 | 295 | 1000 → **95** | 1000 → **80** |
| Andrea | Maestro | 4 | 205 | 120 → **90** | 95 → **75** |
| Chen Delang | Maestro | 4 | 235 | 100 → **80** | 100 → **70** |
| Elia Moretton | Maestro | 4 | 230 | 105 → **85** | 95 → **75** |
| John Higginson | Maestro | 4 | 240 | 95 → **75** | 90 → **70** |
| Samuele Contessa | Istruttore | 4 | 200 | 100 → **90** | 90 → **70** |
| Liming Yue | Maestro | 4 | 240 | 100 → **75** | 100 → **70** |
| Chicca Fossa | Maestro | 3 | 190 | 70 → **65** | 60 |
| Mario Antoldi | Maestro | 3 | 185 | 67 | 45 → **55** |
| Katya | Maestro | 3 | 215 | 60 → **65** | 80 → **70** |
| Federica Siciliano | Istruttore | 3 | 190 | 50 → **65** | 50 → **55** |
| Lorenzo Signorello | Istruttore | 3 | 175 | 100 → **80** | 90 → **65** |
| Niccolò Cividini | Istruttore | 3 | 180 | 70 | 65 |
| Strahinja Crnic | Istruttore | 3 | 175 | 80 | 50 → **70** |
| Silvia Bonsembiante | Allievo | 2 | 140 | 60 → **65** | 50 → **55** |
| Sara Pompeo | Allievo | 2 | 140 | 50 → **57** | 60 → **55** |
| Lorenzo Pattaro | Allievo | 2 | 140 | 90 → **65** | 80 → **55** |
| Roberto Morini | Istruttore | 3 | 190 | 60 → **65** | 50 → **55** |
| Adriano Rossetto | Allievo | 2 | 140 | 30 → **50** | 90 → **55** |
| Alessandro Rizzo | Allievo | 2 | 140 | 60 → **65** | 30 → **35** |
| Annastella Bettiol | Allievo | 2 | 140 | 40 → **60** | 50 |
| Celeste Brugnera | Allievo | 2 | 140 | 30 → **60** | 30 → **55** |
| Gatto Dorato | Allievo | 2 | 125 | 10 → **45** | 0 → **35** |
| Giulia Gagno | Allievo | 2 | 140 | 30 → **60** | 10 → **45** |
| Christian Checchin | Allievo | 2 | 115 | 40 → **50** | 50 |
| Grazia Lecci | Allievo | 2 | 120 | 40 → **55** | 45 |
| Remigio Spinazzè | Allievo | 2 | 140 | 70 → **65** | 70 → **55** |
| Ruben Rossi | Allievo | 2 | 140 | 30 → **55** | 40 → **50** |
| Simone Squizzato | Allievo | 2 | 140 | 55 → **60** | 45 → **55** |
| Margherita Carli | Allievo | 2 | 135 | 20 → **50** | 40 → **50** |
| Arian Ghadimi | Allievo | 2 | 140 | 30 → **60** | 20 → **55** |
| Margian Ghadimi | Allievo | 2 | 140 | 35 → **60** | 30 → **50** |
| Luca Vellardi | Allievo | 2 | 140 | 40 → **55** | 45 → **55** |
| Raffaele Gatto | Allievo | 2 | 130 | 50 → **55** | 40 → **45** |
| Sonia Pompeiano | Allievo | 2 | 140 | 40 → **50** | 30 → **45** |
| Viola Donadi | Allievo | 2 | 125 | 40 → **50** | 50 |
| Vittorio Buosi | Allievo | 2 | 100 | 50 → **40** | 30 → **35** |
| Annalisa Brino | Allievo | 1 | 140 | 20 → **35** | 50 |
| Caterina Fighera | Allievo | 1 | 125 | 35 → **45** | 35 |
| Nicole Fava | Allievo | 1 | 130 | 30 | 35 |

### Le mosse in gioco

**Adriano Rossetto**
- *Vibrazione Ineluttabile* (passiva): Passiva: nessun effetto negativo può essergli applicato. Quando attacca, la protezione svanisce per un turno.
- *Ballo Dirompente* (ricarica 3): Interrompe tutti gli effetti (positivi e negativi) di tutte le altre carte in campo, poi colpisce un avversario a caso.

**Alessandro Rizzo**
- *Sudorazione Esplosiva* (ricarica 2): Attacca e applica bruciore anale al tocco: 12 danni per 3 turni (ignorano la difesa).
- *Piedi Lanosi* (ricarica 4): Aumenta la difesa del 300% per 2 turni.

**Andrea**
- *Calma Sovrastante* (ricarica 4): Annulla stordimento e ogni malus su tutta la sua squadra. Gli alleati non possono essere storditi per 2 turni.
- *Rimprovero Costruttivo* (ricarica 3): Assorbe la DEF dell'avversario (fino a 25): il bersaglio perde quei punti DEF e Andrea li somma al suo ATK per il turno successivo.

**Annalisa Brino**
- *Saluto Caritatevole* (ricarica 3): Abbassa di 15 i punti difesa di tutti gli avversari per 2 turni.
- *Ribaltamento Psicosomatico* (ricarica 4): Inverte i punti ATK e DEF dell'avversario per 2 turni.

**Annastella Bettiol**
- *Che Voglia di Vivere* (ricarica 2): Toglie 40 punti DEF a qualsiasi carta in campo (anche a sé stessa) per 2 turni.
- *Spaccaossa* (ricarica 3): Colpisce e toglie 30 punti ATK alla carta bersagliata per 2 turni.

**Arian Ghadimi**
- *Apprendimento Istantaneo* (una volta per partita): Capisce subito il punto debole dell'avversario: +5 ATK e +5 DEF subito e a ogni suo turno, fino a +30.
- *Entusiasmo Costante* (ricarica 3): Tutta la squadra in campo +10 ATK per 3 turni.

**Caterina Fighera**
- *Incazzatura Interstellare* (ricarica 3): Per 2 turni moltiplica ×2 tutti i danni che infligge… ma anche quelli che subisce.
- *Intenditrice Seriale* (una volta per partita): Una volta per partita: mette subito in tavola la carta di riserva (la squadra avrà 4 carte in campo).

**Celeste Brugnera**
- *Chioma Rinata* (una volta per partita): Una volta per partita: cambia aspetto trasformandosi in un'altra carta in campo (ne copia ATK, DEF, grado e mosse; mantiene i suoi PV e ne recupera 40).
- *Presenza Eterea* (passiva): Passiva: schiva automaticamente il primo attacco subito, poi si ricarica per 4 turni.

**Chen Delang**
- *Spallata del Prodigio* (ricarica 2): Attacco che apre un varco: ignora invulnerabilità, schivate e contrattacchi. 1 su 3: parte la musica dei Prodigy e i danni raddoppiano!
- *Addestramento Anticinese* (ricarica 3): Raddoppia i punti attacco per il prossimo attacco (entro il turno successivo).

**Chen Wangting**
- *Creazione Marziale* (ricarica 3): Fino al suo prossimo turno restituisce ogni attacco con il doppio dei danni, senza subirne. Non ferma gli attacchi che ignorano le difese.
- *Discendenza Impetuosa* (una volta per partita): Una volta per partita: converte in suo discepolo un avversario con metà dei PV o meno (non una Leggenda), che passa nella sua squadra.

**Chen Zhenglei**
- *Ciuffata Cosmica* (una volta per partita): Una volta per partita: ogni avversario in campo perde metà dei PV che gli restano (ignora qualsiasi difesa).
- *Forma Universale* (ricarica 6): Raddoppia ATK e DEF di tutta la sua squadra in campo per 1 turno.

**Chicca Fossa**
- *Blocco Telematico* (ricarica 4): Rallenta l'avversario (ATK −25% per 2 turni) e lo colpisce con la sua difesa dimezzata.
- *Ventaglio Perforante* (ricarica 2): Finge di avere caldo e attacca con il ventaglio: +5 danni extra.

**Christian Checchin**
- *Apprendimento Fulmineo* (ricarica 4): Copia e usa subito una mossa speciale di un avversario in campo.
- *T-shirt Magistrali* (ricarica 3): Paralizza per 1 turno un avversario che non ha mai affrontato (mai colpito né subito colpi da lui) e lo colpisce.

**Elia Moretton**
- *Perfezionismo Compulsivo* (ricarica 4): Fa notare gli errori di tecnica: l'avversario perde il 30% del suo ATK per 2 turni.
- *Disallineamento Temporale* (una volta per partita): Una volta per partita: dimentica gli attacchi subiti. Recupera 30 PV, annulla i malus e ottiene +10 ATK permanenti; da ora il suo ATK non può più essere ridotto.

**Federica Siciliano**
- *Dominio dell'Infante* (ricarica 3): Evoca bambini non-morti che attaccano tutti gli avversari da ogni direzione: impossibile schivare, ma l'attacco è dimezzato.
- *Siculazione Distorta* (ricarica 4): Stordisce il nemico con frasi incomprensibili (1 turno) e attacca con +15 danni.

**Gatto Dorato**
- *Zampata Perpetua* (ricarica 3): Graffia e lascia un graffio che non guarisce più: l'avversario perde 1 PV al turno, poi 2, poi 3… per sempre (fino a 10 a turno). Nemmeno il tè lo toglie.
- *Presenza Ammazzatempo* (una volta per partita): Si mette in posa e saluta con la zampa: gli avversari perdono un turno (stordimento di 1 turno a tutti).

**Giulia Gagno**
- *Squartatrice di Anime* (ricarica 3): Colpisce e squarta l'anima: per 3 turni l'avversario perde altri PV che ignorano la difesa, tanti più quanto è basso il suo grado (Allievo 15, Istruttore 10, Maestro e Leggenda 6 a turno).
- *Pucciosità Illusoria* (ricarica 2): Fa la faccina tenera: l'avversario abbassa la guardia (DEF −20 per 2 turni) e lei si carica (+10 ATK per 3 turni).

**Grazia Lecci**
- *Peluche Ipercoccoloso* (ricarica 4): L'avversario si innamora del peluche: lo colpisce con la sua DEF dimezzata e lo stordisce per 1 turno.
- *Pubblicità Fotogenica* (ricarica 1): Si mostra innocua per poi sferrare l'attacco con 10 punti extra.

**John Higginson**
- *Panza Ruspante* (ricarica 4): Assorbe gli attacchi dei prossimi 2 turni: danni subiti dimezzati.
- *Killing Taiji* (ricarica 3): Spiega la sua filosofia: se l'avversario ci crede e ascolta (gli Allievi sempre, gli altri una volta su due) lo colpisce con 30 ATK in più.

**Katya**
- *Firma Urgente* (ricarica 3): Blocca le tecniche avversarie: per 1 turno nessun avversario può usare mosse speciali.
- *Annotazione Omnidirezionale* (ricarica 2): Colpisce con precisione qualsiasi avversario (+10 danni): ignora schivate e invulnerabilità. Si può usare anche se Katya è stordita.

**Liming Yue**
- *Onomotopia Disastrosa* (ricarica 3): Grida «Shuaaa!», «Iiii!» o «Paaa!» al microfono: per la sorpresa stordisce l'avversario per 1 turno e lo colpisce con 10 danni in più. Ogni tanto (15%) il Maestro chiede «Tin!», il grido raro: se riesce arriva anche la *Caduta della Pineale* (ATK +20 per 2 turni). Se il grido non riesce, colpisce e basta.
- *Vestiario Smemorato* (ricarica 3): Ruba le mutande a tutti gli avversari, che dalla vergogna abbassano la guardia: DEF −15 per 3 turni.

**Lorenzo Pattaro**
- *Berserker dell'Ingiustizia* (ricarica 3): Ottiene +20 ATK per 2 turni.
- *Risposta Scazzata* (ricarica 5): Stordisce per 1 turno TUTTE le altre carte in campo, anche le sue (Istruttori e Maestri per 2 turni).

**Lorenzo Signorello**
- *Sussurro Eterno* (ricarica 4): Parla a ogni manifestazione dell'esistenza ed evoca eserciti: tutti gli avversari subiscono un attacco al 45% della sua forza.
- *Demassazione Fecale* (ricarica 3): Riduce la sua massa per diventare velocissimo: +10 ATK e +10 DEF per 2 turni e schiva il prossimo attacco.

**Luca Vellardi**
- *Ascensione Divina* (ricarica 3): Potenzia l'aura: +10 ATK e +10 DEF per 3 turni.
- *Viaggio Iperuranico* (ricarica 4): Impara una mossa a scelta degli avversari o della propria squadra e la usa subito; poi resta fermo 1 turno a studiare.

**Margian Ghadimi**
- *Sorriso Restaurante* (ricarica 3): Cura di 20 PV tutta la squadra in campo.
- *Accompagnamento Entusiasta* (ricarica 2): Un compagno +15 ATK fino al suo prossimo turno.

**Niccolò Cividini**
- *Terza Persona Colloquiale* (ricarica 4): Stordisce il nemico dandogli del "Lei" per 2 turni.
- *Mutandone Dirompente* (ricarica 3): Indossa la divisa da Sumo: +20 ATK e +20 DEF per 3 turni.

**Margherita Carli**
- *Parlantina Competente* (ricarica 4): Stordisce il nemico con una serie di nozioni super utili (1 turno) mentre lo colpisce.
- *Discernimento Occulto* (ricarica 3): Attacca senza che il nemico se ne accorga, con 20 ATK in più: non si può schivare.

**Mario Antoldi**
- *An-spiegazione* (ricarica 5): «Si fa con la destra, ma anche con la sinistra»: attacca con 10 danni in più e stordisce il nemico per 1 turno.
- *An-accetta dall'alto* (ricarica 5): L'accetta fusa nel braccio: danni +30%, ignora e annulla invulnerabilità, schivate, contrattacchi e danni ridotti.

**Nicole Fava**
- *Cameraman Improvvisato* (ricarica 4): Cattura l'istante perfetto: prende fino a 15 punti DEF dell'avversario e li aggiunge ai suoi per 2 turni; il suo prossimo attacco fa il 25% in più.
- *Gentilezza Ultrapremurosa* (ricarica 5): Il tocco magico della cura: +5 ATK e +5 DEF a ogni membro della squadra in campo per 2 turni, e 10 PV di cura.

**Sara Pompeo**
- *Social Attack* (ricarica 6): Mette l'avversario sotto i riflettori di Instagram: per l'imbarazzo non può agire per 2 turni.
- *Foto-proiezione* (ricarica 3): Trova la posa perfetta: +20 ATK per la mossa del prossimo turno.

**Silvia Bonsembiante**
- *Fuga dall'Istruttore* (ricarica 7): Schiva ogni attacco dei prossimi 3 turni avversari, ma intanto non agisce; quando rientra, il primo colpo fa +5 danni.
- *Abbinata Ciana* (ricarica 5): +10 ATK per 2 turni e l'avversario resta stordito 1 turno.

**Raffaele Gatto**
- *Distrazione Kundalinica* (ricarica 2): Distrae l'avversario con foto provocanti e attacca con 10 danni in più.
- *Battuta Interrompente* (ricarica 4): Di contropiede attacca e ruba un turno al nemico (stordito per 1 turno).

**Remigio Spinazzè**
- *Potenziamento Tysoniano* (ricarica 2, al massimo 3 volte): Aumenta l'attacco di 10 punti per il resto della partita (fino a 3 volte).
- *Manutenzione Post-Apocalittica* (ricarica 4): Cura tutta la squadra in campo di 20 PV.

**Roberto Morini**
- *Accento Inclusivo* (ricarica 2): Si fa amico dell'avversario e poi gli dà una pacca sulla spalla troppo forte: attacco con il 25% di forza in più.
- *Forma con VR* (ricarica 4): Copia e usa subito una mossa speciale di un avversario in campo, ma con il 75% della forza.

**Ruben Rossi**
- *Massaggio Illusorio* (ricarica 2): Propone un massaggio tuina e attacca a sorpresa con 15 danni in più: impossibile schivarlo.
- *Istinto Meridiano* (ricarica 3): Colpisce solo gli agopunti: +10 ATK e +10 DEF per 3 turni.

**Samuele Contessa**
- *Videopatia* (ricarica 3): Chi entra nell'obiettivo subisce ansia da prestazione: ATK e DEF −50% per 2 turni.
- *Gomiti di Ferro* (ricarica 4): Invulnerabile per 1 turno e +10 ATK per ogni carta Maestro in campo (per 2 turni).

**Simone Squizzato**
- *Tuta Immanente* (ricarica 4): Il Qi accumulato in anni di pratica con la stessa tuta: +50 DEF per 2 turni.
- *Giovinezza Apparente* (ricarica 2): Sembra così giovane che gli avversari si sentono in svantaggio: tutti −20 ATK per 2 turni.

**Sonia Pompeiano**
- *Catering Abbestia* (una volta per partita): Cibo infinito: la squadra in campo recupera 3 PV a ogni turno, gli avversari in campo ne perdono 2 col cibo avvelenato, per tutta la partita.
- *Attesa Scomoda* (ricarica 4): Fissa i nemici quando pensano che se ne sia andata: tutti confusi per 2 turni.

**Strahinja Crnic**
- *Dolori Omnidirezionali* (ricarica 4): Dolori che nessuno nota: ogni avversario in campo subisce 5 danni per 3 turni (ignorano la difesa).
- *Organizzazione Confusionaria* (ricarica 4): Attacca e confonde l'avversario per 1 turno (può colpirsi per sbaglio).

**Viola Donadi**
- *Volto Marmoreo* (ricarica 3): Annulla qualsiasi effetto ricevuto e diventa immune agli effetti per 2 turni. Recupera 20 PV.
- *Canto Apocalittico* (ricarica 4): Stordisce l'avversario (1 turno) e gli fa autoinfliggere il suo stesso attacco.

**Vittorio Buosi**
- *Depressione Istantanea* (ricarica 4): Azzera i punti difesa dell'avversario per 1 turno (usabile una volta ogni 5 turni) e lo colpisce.
- *Sparizione Ultragenitoriale* (ricarica 5): In qualsiasi momento, senza usare il turno: torna in riserva (perdendo ogni effetto) e la riserva entra al suo posto. Se non c'è riserva, sparisce e non può essere bersagliato per 1 turno.

## Bilanciamento

`tools/simulate.js` fa giocare l'IA contro sé stessa con squadre casuali da 9-10 Punti Dojo e riporta, per ogni carta, la percentuale di partite vinte dalla squadra che la contiene e quanto spesso usa ogni mossa.

```
node tools/simulate.js 8000          # 8000 partite al livello "normale"
node tools/livelli.js facile normale 300   # confronto tra livelli dell'IA
```

Ultimo risultato su 8000 partite con le carte pubbliche, sinergie, eventi, carte effetto e armi come potenziamento (in `tools/ultimo-bilanciamento.txt`): le carte normali tra il **45% e il 55%** di vittorie (Liming Yue 48%, Giulia Gagno 49%, Gatto Dorato 47%), le due Leggende intorno al **72-74%** (volutamente sopra, perché vanno sbloccate), chi inizia vince il **50%** delle partite. `node tools/test-armi.js` controlla la regola delle armi.

Il boss del torneo (Andrea, Chen Delang e Katya a livello difficile, un po' potenziati) viene battuto da una squadra casuale giocata dal computer circa 1 volta su 4.

Livelli dell'IA: la *facile* vince circa 1 partita su 4 contro la *normale*; la *normale* vince circa il 41% contro la *difficile*.

### Classifica condivisa

La classifica è salvata su ogni telefono. Per una classifica unica della palestra, condivisa fra tutti i telefoni, serve un piccolo database online (per esempio Firebase, gratuito): si può aggiungere in seguito.

### Partite online

Il collegamento passa per Supabase Realtime (WebSocket, canale broadcast con presenza): niente collegamento diretto tra telefoni, quindi funziona anche tra dati mobili e wifi diversi; se la connessione cade, il telefono si ricollega da solo. Entrambi i telefoni calcolano la partita con lo stesso seme casuale e si scambiano solo le mosse, quindi restano sempre allineati.

## File

| File | Contenuto |
|---|---|
| `index.html` | pagina del gioco e grafica |
| `ui.js` | schermate, tocchi, animazioni |
| `engine.js` | carte, regole, effetti e IA (funziona anche in Node) |
| `arena3d.js` | colori e gesti delle mosse delle carte (tabelle `LOOK` e `MOVES`); apre le scene di `smash/sfida.js` |
| `audio.js` | effetti sonori, musica e vibrazione (Web Audio); suona anche le grida registrate di Liming Yue |
| `voce.js` | ascolta il microfono e riconosce «Shuaaa», «Iiii» e «Paaa» (Onomotopia Disastrosa) |
| `audio/liming/` | le grida originali del Maestro Liming Yue (tagliate dal LimingPack) e il remix `remix.mp3`, musica della sfida nella Grotta dei Sussurri |
| `net.js` | partite online tra due telefoni (Supabase Realtime) |
| `sw.js`, `manifest.webmanifest` | app installabile e funzionamento offline |
| `smash/` | personaggi, arene, scene 3D ed effetti delle mosse, e il picchiaduro |
| `vendor/three180.js` | Three.js r180 (grafica 3D), incluso così il gioco funziona anche offline |
| `img/` | carte originali ridimensionate; `img/volti/` i ritagli per le miniature, `img/arene/` le palestre |
| `tools/simulate.js` | simulatore di bilanciamento |
| `tools/livelli.js` | confronto tra i livelli di difficoltà |
| `tools/fusione.js` | quanto valgono tecniche di coppia e fusione (stessa squadra, una sola può usarle) |
| `tools/test-voce.js` | prova il riconoscimento delle grida sui suoni originali (serve ffmpeg) |
| `tools/volti.py` | ritaglio delle miniature dalle carte |
| `tools/tune.py` | piccolo aiuto per ritoccare i valori delle carte |

Per cambiare un valore basta modificare la carta in `engine.js` (per esempio `hp: 150, atk: 90, def: 75`) e rilanciare il simulatore.
