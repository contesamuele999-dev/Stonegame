# Stone Temple Smash: design

**Intento.** Una modalità di Stonegame in cui i personaggi delle carte si affrontano in un picchiaduro 2.5D con regole alla Smash Bros, solo mosse di Kung Fu (base Taijiquan stile Chen) e grafica al livello delle arene di uDigi. Serve a far divertire la palestra picchiandosi con la propria faccia.

## Obiettivi
- **Regole:** i colpi alzano la percentuale, più è alta più si vola lontano; fuori dal ring si perde una vita; 3 vite.
- **Giocatori:** contro il computer (facile, normale, difficile) o in due sullo stesso PC. Il motore regge fino a 4 lottatori.
- **Comandi:** tasti a schermo sul telefono in orizzontale; tastiera o joystick su PC.
- **Mosse:** tutte di Kung Fu; le due mosse della carta diventano speciali.
- **Personaggi:** testa modellata sul volto della carta, capelli, corporatura e abiti propri. Forza da ATK, resistenza al volo da DEF.
- **Grafica:** luce volumetrica, materiali procedurali, stoffa che si muove, rallentatore sul colpo finale. La qualità scende da sola se il dispositivo è lento.
- **Peso:** la modalità si scarica solo quando la si apre.

## Fuori
Online, sangue, carte segrete. Le foto non passano da servizi esterni.

## Tappe
1. **Questa:** un'arena (Stone Temple Tao al tramonto), Samuele contro Chen Delang, da giocare e giudicare.
2. 8 personaggi, 3 arene, rissa fino a 4.
3. Tutti i 37 personaggi più le 2 Leggende.

## Volti
Si parte dalle carte (scelta di Samuele, 31/12/2026). Samuele ha una foto frontale; per gli altri il viso della carta è piccolo, quindi la somiglianza è limitata. Se arrivano foto migliori basta rigenerare la testa.

## Approcci valutati
- **Modelli scolpiti da codice (scelto):** corpo, abiti e testa come superfici matematiche, convertite in maglie da uno script sul PC. Ogni persona è una scheda di misure. Niente servizi esterni, file piccoli, 39 personaggi con lo stesso metodo.
- **Modelli 3D generati dall'IA** (come le creature di uDigi): più veloci, ma le foto andrebbero a servizi esterni.
- **Riusare i lottatori attuali di Stonegame:** pronti, ma testa a sfera e snodi semplici: lontani dal realismo chiesto.

Animazioni: pose per obiettivi (dove va il pugno, dove sta il piede) risolte in tempo reale, legate ai fotogrammi delle mosse. Resa grafica: catena di uDigi (luce volumetrica, occlusione, bloom, materiali cotti sulla GPU) con Three.js r180 accanto alla r128 del gioco.
