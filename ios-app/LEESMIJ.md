# Roadbook voor iPhone en iPad

Dit is een echte iPhone-app rond de Roadbook-webapp. De app toont dezelfde Roadbook als op
https://vjs8cdzbf8-prog.github.io/Roadbook/. Elke aanpassing aan de webapp zit dus meteen ook in de app,
zonder dat je de app opnieuw moet installeren.

Wat de app meer kan dan het icoon op je beginscherm:

- **Timer-widget** op je beginscherm (klein en middelgroot, met een knop Start of Stop) en op je vergrendelscherm.
- **Live Activity**: zolang de timer loopt, zie je hem bovenaan je scherm (Dynamic Island) en op het vergrendelscherm, met een knop Stop.
- **Callsheets openen in Roadbook**: in Mail of Bestanden tik je op Delen › Roadbook. Roadbook vraagt dan voor welk project en welke dag.
- Downloads (pdf, foto's) openen in een voorbeeld, met de deelknop om ze te bewaren of door te sturen.
- Links naar Dropbox, Kaarten, mail en telefoon openen in de juiste app.

Start of Stop in de widget opent Roadbook heel even, want de timer draait in Roadbook zelf.

## Wat je nodig hebt

- Een Mac met **Xcode** (gratis in de App Store, versie 15 of nieuwer).
- Je iPhone met **iOS 17** of nieuwer, en een kabel.
- Een **Apple ID**. Er zijn twee mogelijkheden:
  - **Gratis**: het werkt, maar de app stopt na **7 dagen**. Dan sluit je de iPhone opnieuw aan en druk je opnieuw op ▶ (stap 6).
  - **Apple Developer Program** (ongeveer € 99 per jaar): de app blijft een jaar werken, en je kunt ze ook via TestFlight installeren, zonder kabel.

## Eenmalig: de app op je iPhone zetten

1. Open de map `ios-app` en dubbelklik op **Roadbook.xcodeproj**. Xcode gaat open.
2. Xcode › Instellingen (⌘,) › **Accounts** › **+** › Apple ID. Meld je aan.
3. Klik links bovenaan op het blauwe icoon **Roadbook**. Kies in het midden het doel (target) **Roadbook** › tab **Signing & Capabilities** › bij **Team** kies je je naam.
4. Doe hetzelfde voor het doel **RoadbookWidget**: hetzelfde team kiezen.
5. Sluit je iPhone aan met de kabel en ontgrendel hem. Kies bovenaan in Xcode (naast ▶) je iPhone in de lijst.
   - De eerste keer vraagt je iPhone of je deze computer vertrouwt: tik op **Vertrouw**.
   - Op je iPhone moet **Ontwikkelaarsmodus** aan staan: Instellingen › Privacy en beveiliging › Ontwikkelaarsmodus › aan. De iPhone herstart.
6. Druk op **▶** (of ⌘R). Xcode bouwt de app en zet ze op je iPhone.
7. Alleen met een gratis Apple ID: de eerste keer zegt je iPhone dat de ontwikkelaar niet vertrouwd is.
   Ga naar Instellingen › Algemeen › **VPN en apparaatbeheer** › je Apple ID › **Vertrouw**. Open daarna Roadbook.
8. Open Roadbook en meld je aan met je toegangscode, zoals in de webapp.

## De widget toevoegen

- **Beginscherm**: houd je vinger op een lege plek › **Wijzig** › **Voeg widget toe** › zoek **Roadbook** › kies klein of middelgroot.
- **Vergrendelscherm**: houd je vinger op het vergrendelscherm › **Pas aan** › Vergrendelscherm › tik op het vak onder de klok › **Roadbook**.
- Open Roadbook één keer nadat je de widget hebt gezet: dan weet de widget wat er loopt.
- De Live Activity verschijnt vanzelf als je de timer start. Uitzetten kan in Instellingen › Roadbook › Live Activities.

## Als Xcode een rode fout toont

- **"No profiles for 'be.pointsource.roadbook.ios' were found"** of **"is not available"**: die naam is al in gebruik.
  Verander bij beide doelen in Signing & Capabilities de **Bundle Identifier**, bijvoorbeeld:
  - Roadbook: `be.pointsource.roadbook.ios2`
  - RoadbookWidget: `be.pointsource.roadbook.ios2.widget` (moet beginnen met die van de app).
- **Fout over "App Groups"** (komt vooral voor met een gratis Apple ID): klik bij beide doelen in Signing & Capabilities
  op **App Groups** en zorg dat `group.be.pointsource.roadbook` in de lijst staat (in oudere Xcode: aanvinken). Bouw daarna opnieuw. Lukt dat niet, verwijder dan App Groups bij beide doelen (het kruisje).
  De app en de Live Activity werken dan nog altijd; enkel de widget op het beginscherm kan de timer dan niet tonen.
  Kies je een andere naam voor de groep, verander ze dan ook in `Shared/Shared.swift` (de regel met `group.be.pointsource.roadbook`).
- **"Untrusted Developer"**: zie stap 7.
- Na 7 dagen opent de app niet meer (gratis Apple ID): iPhone aansluiten en opnieuw op ▶ drukken. Je gegevens blijven bewaard.

## Bijwerken

De Roadbook zelf werkt automatisch bij (zoals de webapp). Opnieuw op ▶ drukken is enkel nodig als er iets aan deze map
`ios-app` verandert, of na 7 dagen met een gratis Apple ID.

## Wat zit waar

- `Roadbook/RoadbookApp.swift`: het begin van de app en de kleuren rond de webapp.
- `Roadbook/Browser.swift`: de webweergave, meldingen, downloads, links en gedeelde bestanden.
- `Roadbook/TimerBridge.swift`: houdt de widget en de Live Activity bij met de timer in Roadbook.
- `Shared/Shared.swift`: wat de app en de widget delen.
- `Widget/RoadbookWidget.swift`: de widget en de Live Activity.
