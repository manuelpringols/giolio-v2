# Giolio

Esercizio di stile: il portfolio di Giovanni Autiero (grafico e illustratore) rifatto come
pagina singola, responsive, con lo stile ricavato dai suoi disegni.

Nessuno scopo, nessuna build: HTML, CSS e JavaScript puri.

## Avvio

```bash
python3 -m http.server 4400
```

Poi apri http://127.0.0.1:4400. (Serve un server locale perché la pagina legge i pixel
delle immagini per ricavarne le sagome.)

## Com'è fatto

- `index.html`: struttura e testi.
- `style.css`: sistema di stile. Carta chiara, lilla e periwinkle, viola profondo,
  rosa orchidea a righe "scanline" (come PORTFOLIO e BIO nei disegni), petali.
  Lo sfondo è quello originale: gradiente rosa-viola più la trama floreale.
- `app.js`: le interazioni.
  - **Petali**: planano sulla pagina, scappano dal puntatore e si sbriciolano al tocco.
  - **Shatter**: la copertina e il collage di biglietti diventano sagome (il bianco della
    carta viene tolto) che si assemblano all'apertura, si scostano al passaggio del mouse
    ed esplodono al click o al tocco, poi si ricompongono.
  - Petali decorativi sugli angoli dei pannelli, anche questi cliccabili.
  - Rivelazioni allo scroll, tilt 3D leggero, lightbox con tastiera e swipe.
- `img/`: opere ritagliate dalle tavole originali del portfolio.

Rispetta `prefers-reduced-motion`.
