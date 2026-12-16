/* Configurarea portalului IAII: disciplinele, lucrările și adresele registrelor de prezență (câte o foaie Google pe disciplină) */
"use strict";

const PORTAL = {
  program: "Informatică aplicată în ingineria industrială",
  marca: "IAII",
  facultate: "FIMIM",
  univ: "Universitatea „Ovidius” din Constanța",
  cadru: "Asist. univ. drd. ing. Adrian-Mircea Beldugan",
  an: "2026-2027",
  ani: ["III"],                           // anii de studiu afișați pe pagina principală
  domeniuEmail: "",                       // ex. "365.univ-ovidius.ro" – gol: orice cont Google
  referat: { minConcluzii: 250, minDurataMin: 8 },

  discipline: {
    API: {
      nume: "Analiza și prelucrarea imaginilor", an: "anul III", sem: 1, cod: "MI3102", tip: "Laborator", dosar: "api",
      indrumar: "Analiza și prelucrarea imaginilor – îndrumar de laborator (A.-M. Beldugan, 2026)",
      endpoint: "https://script.google.com/macros/s/AKfycbz8w1DgIIdPnAQ4q07T8gNHnBaZoAn0-oTBQATKdjVlIO9M3CDyOvj1YOu7tposFZDW/exec", // adresa scriptului Apps Script (registrul de prezență); gol: mod demonstrativ
      lucrari: [
        "Sistemul de viziune: cameră, senzor CMOS, obiectiv, iluminare; achiziția imaginilor și influența expunerii; reprezentarea imaginii digitale",
        "Spații de culoare (RGB, HSV, Lab, niveluri de gri) și conversii; segmentarea după culoare – sortarea pieselor și verificarea culorii ambalajelor",
        "Histograma și operațiile punctuale: ajustarea contrastului, corecția gamma, egalizarea histogramei (inclusiv adaptivă, CLAHE)",
        "Filtrarea în domeniul spațial: convoluția, filtre de medie, Gauss, median, bilateral; reducerea zgomotului și influența asupra muchiilor",
        "Transformata Fourier 2D: spectrul imaginii, filtre trece-jos și trece-sus, eliminarea zgomotului periodic; inspecția texturilor",
        "Detecția muchiilor: operatorii Sobel, Prewitt, Laplacian și Canny; conectarea contururilor și aproximarea lor poligonală",
        "Segmentarea imaginilor: prag global, metoda Otsu, prag adaptiv; segmentarea pe regiuni și transformata watershed pentru obiecte în contact",
        "Morfologie matematică: eroziune, dilatare, deschidere, închidere, gradient morfologic, top-hat, hit-or-miss, schelet – detectarea defectelor de suprafață",
        "Analiza obiectelor (blob analysis): etichetarea componentelor conexe, proprietăți geometrice; numărarea și sortarea pieselor",
        "Calibrarea camerei (tabla de șah), corecția distorsiunii și măsurarea dimensională din imagini în milimetri; estimarea incertitudinii de măsurare",
        "Localizarea pieselor: transformata Hough (linii, cercuri), potrivirea după model și după trăsături (ORB) – determinarea poziției și orientării pentru un robot",
        "Citirea automată a codurilor de bare, a codurilor QR/DataMatrix și a textului (OCR); aplicație: codul de container ISO 6346 cu verificarea cifrei de control",
        "Învățarea profundă pentru inspecție: clasificarea pieselor OK/NOK și detecția defectelor cu un model preantrenat (transfer learning); precizie, sensibilitate, matrice de confuzie",
        "Evaluarea portofoliului de lucrări de laborator: referatele lucrărilor 1–13 și prezentarea unei aplicații de inspecție realizate în echipă"
      ]
    },
    ST: {
      nume: "Senzori și traductoare", an: "anul III", sem: 1, cod: "MI3103", tip: "Laborator", dosar: "st",
      indrumar: "Senzori și traductoare – îndrumar de laborator (A.-M. Beldugan, 2026)",
      endpoint: "https://script.google.com/macros/s/AKfycby9Mtp7lJC5Qy4uLCgiJWtOfV-WqH8bIoMgoAHWgBMJ9gnI-P_--mrFufXTuFNkNW-1/exec",
      lucrari: [
        "Norme de securitate a muncii. Lanțul de măsură și platforma de achiziție",
        "Caracteristicile statice ale traductoarelor și incertitudinea de măsurare",
        "Traductoare rezistive de temperatură (Pt100/Pt1000) – condiționare în punte, liniarizare",
        "Termistoare NTC și termocupluri – condiționare, compensarea joncțiunii reci",
        "Traductoare de deplasare liniară: potențiometric, capacitiv și LVDT",
        "Encodere incrementale și absolute – decodarea semnalelor A/B, măsurarea turației",
        "Traductoare tensometrice – măsurarea forței și a deformației (punte Wheatstone, celulă de sarcină)",
        "Traductoare de presiune piezorezistive – ieșire analogică și 4–20 mA",
        "Senzori inductivi și capacitivi de proximitate (industriali, PNP/NPN)",
        "Senzori optici și ultrasonici de distanță și prezență",
        "Accelerometre și IMU – măsurarea vibrațiilor",
        "Interfațarea industrială: bucla de curent 4–20 mA, conversia analog-numerică",
        "Senzori digitali și rețele de senzori: I²C, SPI, Modbus RTU, IO-Link",
        "Aplicație finală de achiziție de date. Evaluarea portofoliului de lucrări de laborator"
      ]
    }
  },
  /** descrierea din lista lucrărilor, pentru lucrările realizate */
  descrieri: { "api-l14": "laborator virtual · lanțul complet de inspecție (prefiltru, prag, morfologie, blob analysis, reguli) reglat pe o imagine și verificat pe imaginea nouă · precizie, sensibilitate, F1, eroare în mm · portofoliul lucrărilor 1–13 · referat", "st-l5": "laborator virtual · traductor potențiometric de deplasare 0…100 mm · sarcina divizorului, alimentarea reală, eroare și sensibilitate · referat", "st-l6": "laborator virtual · encoder incremental cu N individual · numărarea impulsurilor, decodare ×1/×2/×4, rezoluție unghiulară · referat", "st-l7": "laborator virtual · tensometru 350 Ω în sfert de punte · amplificator G = 500, tarare, deformație specifică și sensibilitatea barei · referat", "st-l8": "laborator virtual · traductor de presiune 4–20 mA · rezistor 250 Ω și ADS1115, conversie în bar, eroare, fir întrerupt (< 3,6 mA) · referat", "st-l9": "laborator virtual · senzori de proximitate inductivi și capacitivi · distanța de comutare, factori de corecție, histerezis, ieșiri PNP/NPN · referat", "st-l10": "laborator virtual · senzor ultrasonic · timp de zbor, viteza sunetului în funcție de temperatură, țintă dură/moale, eroare · referat", "st-l11": "laborator virtual · MPU-6050 · înclinare din accelerometru, deriva giroscopului în repaus, filtru complementar · referat", "st-l12": "laborator virtual · bucla 4–20 mA citită de ADC-ul Arduino (14 biți) și de ADS1115 (16 biți) · pas de cuantizare, erori · referat", "st-l13": "laborator virtual · DS18B20 pe 1-Wire · registru brut, rezoluție 9…12 biți, timp de conversie, rețea de senzori · referat", "st-l14": "laborator virtual · stand de monitorizare presiune 4–20 mA + temperatură Pt100 · conversii, erori față de etalon, alarmă · referat", "st-l2": "laborator virtual · etalonarea unui traductor de presiune 0…10 bar · dreapta LSQ, neliniaritate, histerezis · incertitudine tip A și B, U (k = 2) · referat", "st-l3": "laborator virtual · Pt100 în montaj ratiometric cu 4 fire și ADS1115 · liniarizare Callendar–Van Dusen · autoîncălzire, 2 fire față de 4 fire · referat", "st-l4": "laborator virtual · NTC (model β) și termocuplu K cu MAX6675 față de Pt100 etalon · β din două puncte, erori, rezoluție · referat", "st-l1": "laborator virtual · Arduino 14 biți și ADS1115 16 biți față de multimetru · pas de cuantizare, eroare, domenii PGA și saturare · zgomot (serie de 30 de citiri) · referat",  "api-l13": "laborator virtual · set propriu de piese OK/NOK · transfer learning în browser · curbe de antrenare · prag, matrice de confuzie, P, R, F1 · detecție pe bandă · referat", "api-l12": "laborator virtual · EAN-13, QR, DataMatrix proprii decodate cu ZXing · OCR pe codul de container ISO 6346 · cifre de control · JPEG și acoperire · referat", "api-l1": "laborator virtual · standul cu trei obiective · câmpul vizual citit pe riglă (lupă 1:1) · expunerea și histograma · inel, backlight, lumină rasantă · banda în mișcare · referat", "api-l2": "laborator virtual · scena color proprie · sonda B, G, R / H, S, V / Y · segmentarea în RGB și HSV · iluminare redusă la jumătate · referat", "api-l3": "laborator virtual · histograma imaginii proprii · întindere, gamma, egalizare, CLAHE · separarea piesă / fundal · egalizarea manuală 4 × 4 · referat", "api-l4": "laborator virtual · zgomot gaussian și impulsiv propriu · medie, Gauss, median, bilateral, accentuare · σ fundal, impulsuri rămase, lățimea muchiei · referat", "api-l5": "laborator virtual · FFT 2D și spectrul centrat · filtre gaussiene trece-jos/trece-sus · notch pentru zgomotul periodic · defectul unei texturi · referat", "api-l6": "laborator virtual · Sobel, Prewitt, Laplacian, Canny cu/fără netezire · gradientul calculat de mână într-un pixel · aproximarea poligonală · referat", "api-l7": "laborator virtual · prag manual, Otsu, prag adaptiv, corecția fundalului pe iluminare neuniformă · watershed pentru piese în contact · referat", "api-l8": "laborator virtual · operatorii morfologici pe o mască binară · black-hat cu disc și linie orientată · schelet, hit-or-miss, decizia OK/NOK · referat", "api-l9": "laborator virtual · etichetare 4/8, filtrare după arie, proprietăți geometrice, reguli de clasificare, numărarea pe o imagine nouă · referat", "api-l10": "laborator virtual · calibrarea Zhang cu tabla de șah, obiectivele de 8 și 16 mm · corecția distorsiunii · măsurare subpixel și incertitudine · referat", "api-l11": "laborator virtual · transformata Hough, corelația normalizată, ORB, dreptunghiul minim · coordonatele de prindere pentru robot · referat" },
  /** lucrările deja realizate în portal: cod → cale */
  realizate: { "api-l14": "api/l14/", "st-l1": "st/l1/", "st-l5": "st/l5/", "st-l6": "st/l6/", "st-l7": "st/l7/", "st-l8": "st/l8/", "st-l9": "st/l9/", "st-l10": "st/l10/", "st-l11": "st/l11/", "st-l12": "st/l12/", "st-l13": "st/l13/", "st-l14": "st/l14/",  "st-l2": "st/l2/", "st-l3": "st/l3/", "st-l4": "st/l4/",  "api-l13": "api/l13/", "api-l12": "api/l12/", "api-l1": "api/l1/", "api-l2": "api/l2/", "api-l3": "api/l3/", "api-l4": "api/l4/", "api-l5": "api/l5/", "api-l6": "api/l6/", "api-l7": "api/l7/", "api-l8": "api/l8/", "api-l9": "api/l9/", "api-l10": "api/l10/", "api-l11": "api/l11/" }
};
