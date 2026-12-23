# 🎄 La Colindat în România

Joc 3D open-world de Crăciun, făcut cu **Three.js**. Te plimbi liber printr-un oraș și un sat românesc înzăpezit. Îți faci o gașcă de colindători, mergi din casă în casă, cânți colinde și strângi covrigi, mere, nuci și bani.

▶ **Joacă online:** https://teo569774-png.github.io/la-colindat-in-romania/

## Ce conține
- **Lumea:** un oraș cu blocuri comuniste, un sat cu case tradiționale (garduri de lemn, prispă, brâu), case moderne, vile, biserică, Parcul Central cu un brad uriaș, patinoar și târg de Crăciun, supermarket, patiserie, magazin de jucării, florărie, piață și benzinărie. Mai sunt străzi cu zăpadă, luminițe, mașini parcate și trafic.
- **Vremea și ziua:** ninsoare, ninsoare abundentă, ceață, cer senin, plus ciclu zi/noapte cu stele, lună și felinare care se aprind.
- **Personajul:** băiat sau fată, cu geacă, pantaloni, mănuși, căciulă, păr, ten și față la alegere. Are animații de mers, alergat, dans și colindat.
- **Camere:** First Person, Third Person și cameră liberă (tasta V).
- **NPC-uri cu AI:** copii care merg la colindat în grupuri (cu steaua), adolescenți, adulți, bunici, comercianți, oameni care dau zăpada și oameni care împodobesc bradul. Vorbesc în română și reacționează la tine.
- **Colindatul:** suni la ușă sau la interfon, alegi colindul (Florile dalbe, Steaua sus răsare, O ce veste minunată, Moș Crăciun cu plete dalbe, Bună dimineața la Moș Ajun, Plugușorul) și primești recompense. Oamenii reacționează diferit.
- **Calendarul:** începe pe 24 decembrie și are programe speciale pentru 24, 25 și 26 decembrie, 27–30, Revelion (cu artificii) și 1 ianuarie. După aceea continuă la nesfârșit. Dormi acasă ca să treci la ziua următoare.
- **Activități:** oameni de zăpadă (B), bătaie cu bulgări (click), cumpărături, împodobirea bradului, vizită la bunici, cadouri, misiuni zilnice, obiecte de colecție și evenimente random (Moș Crăciun, reduceri, concurs, ajutor la deszăpezit).
- **Interfața:** mini-hartă, hartă mare (M), inventar (I), calendar (C), bani, obiective, temperatură și oră.
- **Setări:** calitate Low/Medium/High/Ultra, rezoluție, volum pentru muzică și efecte, sensibilitate, cameră, ninsoare, voci și comenzi vocale. Merge cu tastatură, mouse și controller.
- **Sunete:** pași prin zăpadă, sonerii, vânt, muzică ambientală originală și colinde din domeniul public, toate generate în browser. NPC-urile au voci în română prin sinteza vocală a browserului.
- **Salvare:** se salvează automat (local, în browser), după somn și din meniul de pauză.
- **Multiplayer:** creezi o cameră, primești un cod de 6 caractere, prietenii intră cu codul și pot fi maximum 8 jucători. Se sincronizează pozițiile, animațiile, ora, vremea, colindele, bulgării, oamenii de zăpadă și artificiile. Conexiunea e directă între jucători (WebRTC prin PeerJS).

## Comenzi
| Tastă | Acțiune |
|---|---|
| WASD / săgeți | Mers |
| Shift | Alergat |
| Space | Săritură |
| E | Interacțiune (colindă, vorbește, cumpără, intră acasă) |
| Click stânga | Aruncă un bulgăre |
| B | Construiește un om de zăpadă |
| G | Dans |
| R | Lansează artificii (noaptea) |
| V | Schimbă camera |
| M / I / C | Hartă / Inventar / Calendar |
| Esc | Pauză |

## Structura proiectului
```
index.html        – meniuri și interfața
css/style.css     – stiluri
js/main.js        – bucla jocului, jucătorul, camera, interacțiunile, interfața
js/world.js       – generarea orașului și a satului, trafic, colecționabile
js/characters.js  – personaje 3D și animații
js/npc.js         – AI pentru NPC-uri
js/systems.js     – calendar, misiuni, vreme, salvare
js/audio.js       – sunete, muzică, colinde
js/net.js         – multiplayer
assets/           – logo
```

## Rulare locală
```
python -m http.server 8000
```
Apoi deschide http://localhost:8000

## Ce urmează
Salvarea în cloud și camerele multiplayer prin **Supabase** nu sunt configurate încă. Pentru ele e nevoie de un proiect Supabase (URL și cheia publică).
