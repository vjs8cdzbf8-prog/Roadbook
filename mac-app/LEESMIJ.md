# Roadbook voor macOS

Een eigen Mac-app rond de Roadbook-webapp (https://vjs8cdzbf8-prog.github.io/Roadbook/).
Alles wat in de webapp verandert, zit meteen ook in de Mac-app.

Bouwen (eenmalig eerst `sudo xcodebuild -license accept`):

    ./build.sh
    open build/Roadbook.app

Wat de Mac-app extra doet:
- eigen venster en icoon in het Dock
- links naar Dropbox, Google en Maps openen in je gewone browser
- bestanden kiezen en slepen voor uploads
- offline bewaarde bestanden openen in Voorvertoning (ze komen in Downloads)
- ⌘R vernieuwen, ⌘+ / ⌘- groter en kleiner
