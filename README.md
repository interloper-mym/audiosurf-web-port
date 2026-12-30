# Audiosurf web port

A browser port of Audiosurf (2008). It runs the original Quest3D logic graphs in a JavaScript runtime and reimplements the compiled plugins (drawing, sound, song analysis, input) with WebGL2 and Web Audio.

Port by mym, Phaaze Games.

## Play

Download `Audiosurf.html` (91 MB) and open it in a browser. It needs no server and no other files. Add your own music in the game.


## Source

The other game files (graphs, pictures, decompiled plugins) are not in the repository as separate files. To build it yourself you need your own copy of the full game.

## Build

Put this repository in a folder next to the game folder, so that `../Audiosurf full/engine` exists. You need Python 3 and Windows.

1. Export the game files:

       python tools/export_json.py "../Audiosurf full/engine" web/data

2. Convert the tutorial videos: `tools/convert_videos.ps1`
3. Start a server and open http://127.0.0.1:8932/

       python -m http.server 8932 --bind 127.0.0.1 --directory web

4. Or pack everything into one HTML file that needs no server. Use `--no-soundtrack` to leave out the songs of other companies.

       python tools/single_html.py

## Tests

`python tools/run_tests.py PART...` runs the browser tests in headless Edge. Run at most about five parts at once. Parts: `core input input~thin input~pro ride audio menu effects scenery skins tutorial`. The reference data for some parts is made from the original DLLs with the scripts in `tools/oracle/`, and is not included.

`node tools/fullscreen_check.mjs` checks the real page, with stand-ins for fullscreen and mouse capture.

## Music formats

The browser reads MP3, OGG, FLAC, WAV, M4A, AAC, OPUS and WEBM. WMA 1 and 2 are read by `web/src/wma.js`, a JavaScript version of the decoder in FFmpeg 7.1. That file and `web/src/wmadata.js` are under the GNU LGPL 2.1 or later: see `LICENSE-wma.txt`. Copy-protected songs, WMA Pro, WMA Lossless and WMA Voice are not supported.

## Not ported

Audiosurf Radio, online scoreboards and the colour post-processing option.
