# Registrul de prezență și referate (Google Sheets + Apps Script)

Un script pentru ambele discipline (**API** și **ST**), câte o foaie Google pe disciplină.

1. Creați o foaie Google nouă (de ex. „IAII – API – 2026-2027”): **Extensii → Apps Script**.
2. Lipiți conținutul din `server/Code.gs` (fișier generat din `comun/config.js` + `server/nucleu.gs`; regenerare: `python3 tools/build_server.py`).
3. Rulați `configurare` (meniul **Laborator → Configurare inițială**) și alegeți `API` sau `ST`. Se creează foile *Prezență*, *L1 – referate* … *L14 – referate* și dosarul din Drive cu referatele.
4. **Implementare → Implementare nouă → Aplicație web**: Execută ca *Eu*, acces *Oricine*. Copiați adresa `/exec` în `comun/config.js`, la `endpoint` al disciplinei.
5. Repetați pașii 1–4 pentru cealaltă disciplină (altă foaie, aceeași sursă).

Meniul **Laborator**: codul de sesiune pe lucrare (proiector, valabil 2 ore), importul studenților din Classroom sau din foaia „Import studenți”.

**Coduri universale**: în sursă se păstrează doar amprenta SHA-256, câte una pe disciplină (`COD_UNIVERSAL_SHA`). Codul universal API/ST se acceptă la „Începe laboratorul” pentru orice lucrare și în orice zi, numai în foaia disciplinei respective. Pentru schimbare: `sha256("universal|" + COD)` în hexazecimal.

**Ce se înregistrează**: la început, „P” în foaia *Prezență* (coloana lucrării, cu notă și oră); la trimitere, un document Google cu referatul, un rând în *Lx – referate* (durată, citiri, integritate, verdict) și „P+R” cu legătură spre document.
