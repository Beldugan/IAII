# IAII – laboratoare virtuale

Portal static (GitHub Pages) cu laboratoarele virtuale ale disciplinelor predate la programul de studii **Informatică aplicată în ingineria industrială** (IAII, FIMIM, Universitatea „Ovidius” din Constanța), construit pe același cadru ca portalul *Autovehicule rutiere – laboratoare*.

- `index.html` – pagina principală (an → semestru → discipline), temă luminoasă/întunecată
- `comun/` – nucleul comun: cadrul lucrărilor (simulator, determinări, teorie, verificare, referat), sesiunea și prezența, graficele, configurarea (`config.js`)
- `api/` – Analiza și prelucrarea imaginilor (MI3102); `api/l10/` – Localizarea pieselor (Hough, potrivire după model, ORB, poziția pentru robot). `viziune.js` conține algoritmii de prelucrare scriși în JavaScript (Canny, Hough, corelație normalizată, FAST/ORB, RANSAC, dreptunghiul minim)
- `st/` – Senzori și traductoare (MI3103) – lucrările sunt în construcție

Disciplinele nu sunt încă legate la registrul de prezență (`endpoint` gol în `config.js`): lucrările rulează în mod demonstrativ.

Asist. univ. drd. ing. Adrian-Mircea Beldugan
