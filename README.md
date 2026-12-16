# IAII – laboratoare virtuale

Portal static (GitHub Pages) cu laboratoarele virtuale ale disciplinelor predate la programul de studii **Informatică aplicată în ingineria industrială** (IAII, FIMIM, Universitatea „Ovidius” din Constanța), construit pe același cadru ca portalul *Autovehicule rutiere – laboratoare*.

- `index.html` – pagina principală (an → semestru → discipline), temă luminoasă/întunecată
- `comun/` – nucleul comun: cadrul lucrărilor (simulator, determinări, teorie, verificare, referat), sesiunea și prezența, graficele, configurarea (`config.js`)
- `api/` – Analiza și prelucrarea imaginilor (MI3102), numerotarea din fișa disciplinei: `l1` sistemul de viziune, `l2` spații de culoare, `l3` histograma, `l4` filtrarea spațială, `l5` transformata Fourier, `l6` muchii și contururi, `l7` segmentarea, `l8` morfologia, `l9` analiza obiectelor, `l10` calibrarea camerei, `l11` localizarea pieselor (Hough, ORB, poziția pentru robot); lucrările 12–14 sunt în construcție. `api/comun/viziune.js` conține algoritmii comuni scriși în JavaScript (Canny, Hough, corelație normalizată, FAST/ORB, RANSAC, componente conexe, dreptunghiul minim)
- `st/` – Senzori și traductoare (MI3103) – laboratoare virtuale L1–L4 publicate, L5–L14 în construcție

Disciplinele nu sunt încă legate la registrul de prezență (`endpoint` gol în `config.js`): lucrările rulează în mod demonstrativ.

Asist. univ. drd. ing. Adrian-Mircea Beldugan
