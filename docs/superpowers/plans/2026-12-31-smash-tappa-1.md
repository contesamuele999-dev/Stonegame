# Stone Temple Smash, tappa 1: piano

**Goal:** Samuele contro Chen Delang giocabile dal menu di Stonegame.
**Architecture:** regole headless a 60 Hz testate in Node; vista Three.js r180 separata che legge lo stato; modelli scolpiti da uno script e salvati in `smash/modelli/`.
**Tech Stack:** moduli ES senza build, `vendor/three180.js`, Node per script e test, Python/OpenCV per i volti.
**Spec:** `docs/superpowers/specs/2026-12-31-smash-kung-fu-design.md`
**Esecuzione:** diretta, in questa sessione.

## Vincoli
- Nessun file di `smash/` caricato prima che si apra la modalità; nessuna modifica alle regole del gioco di carte.
- `regole.js` non importa Three.js e non tocca il DOM.
- Testi in italiano. Niente sangue.

## Compiti
- [ ] **1. Regole** `smash/regole.js`, test `tools/test-smash.mjs`. Produce `creaPartita({lottatori, vite, seme})`, `passo(partita, comandi) -> eventi`, `comandiIA(partita, i, livello)`, `MOSSE`, `PALCO`.
  Test: il volo cresce con la percentuale; DEF alta vola meno; guardia para e si consuma; la Spallata del Prodigio ignora la guardia; Gomiti di Ferro regge un colpo; appiglio al bordo; vita persa fuori dal ring e fine partita; un colpo non prende due volte; IA contro IA finisce sempre e nessuno resta bloccato.
- [ ] **2. Modelli** `tools/smash-scolpisci.mjs` + `tools/smash-volti.py` -> `smash/modelli/*.bin|webp`. Produce `caricaLottatore(id) -> {gruppo, applica(posa), aggiorna(dt)}` in `smash/lottatore.js`.
- [ ] **3. Animazioni** `smash/pose.js`: `posaDi(lottatore, tempo) -> posa`. Test: ogni mossa di `MOSSE` ha la sua animazione e il colpo arriva allo startup.
- [ ] **4. Scena** `smash/motore/*` (da uDigi), `smash/arena.js`.
- [ ] **5. Gioco** `smash/comandi.js`, `smash/gioco.js`, `smash/smash.css`; voce nel menu in `ui.js`.
- [ ] **6. Prova nel browser:** partita completa contro il computer, in due, su schermo da telefono, uscita e rientro senza perdite, console pulita.

## Review Focus
- App in secondo piano a metà partita: pausa, nessun salto nel tempo.
- Joystick staccato: si continua da tastiera.
- WebGL2 assente o caricamento fallito: messaggio chiaro e ritorno al menu.
- Telefono in verticale: invito a girarlo.
- Tutti e due fuori dal ring nello stesso istante: la partita ha comunque un esito.
