# ulik.no

Små eksperimenter, rare ideer og verktøy. Elm eier sider, tilstand og navigasjon. JavaScript brukes ved nettlesergrensene: canvas, Three.js, lyd, tale, skjermdeling og tekstsammenligning.

## Kom i gang

Installer [Bun](https://bun.sh), og kjør:

```sh
bun install
bun run dev
```

`dev` starter Vite og `elm-watch hot`. Elm-kompilatoren følger med som utviklingsavhengighet. Elm-endringer oppdateres av elm-watch; CSS og JavaScript håndteres av Vite.

```sh
bun run check       # Elm-kompilering og JavaScript-syntaks
bun run lint        # elm-format og Biome
bun run test        # Vitest for adaptere, elm-test for Elm-logikk
bun run test:e2e    # Playwright mot produksjonsbygget
bun run build      # elm-watch make --optimize, Vite og statisk HTML
```

Installer nettleseren før første E2E-kjøring: `bunx playwright install chromium`.

## Koden

Hvert prosjekt har en mappe under `src/projects/`. Start i `Page.elm` for å lese `init`, `update`, `view` og `subscriptions`. I samme mappe ligger prosjektets CSS, eventuelle andre Elm-moduler og JavaScript som bare dette prosjektet bruker.

For eksempel finner du Fokuslyd i `src/projects/Focus/`. Elm bruker `src/elm` og `src/projects` som kildemapper, så `Main.elm` kan importere siden med `import Focus.Page as Focus`.

- `src/elm/` inneholder rutene, prosjektkatalogen og felles Elm-kode.
- `src/main.js` laster stilark og kobler Elm til JavaScript. Felles nettleserkode ligger i `src/browser/`.
- `src/app.css` og `src/styles/shell.css` styrer utseendet på tvers av prosjektene.
- Elm-testene ligger i `tests/`. JavaScript-testene ligger i egne prosjektmapper, for eksempel `tests/Focus/focus.test.js`. Nettlesertestene ligger i `e2e/`.

Alternativer og tilstander uttrykkes som union types. Records brukes til data som naturlig hører sammen, for eksempel en prosjektbeskrivelse eller et sett feltinnstillinger. Det er ingen generell side- eller effektplattform å lære først.

De felles portene i `src/elm/Ports.elm` bruker `domain` og `action` for å skille meldingene. Fokuslyd har egne typede porter i `src/projects/Focus/Ports.elm`. Navnene begynner med `focus` fordi alle portene deler navnerom i `app.ports`.

Ved navigasjon ryddes ressursene før neste side startes. Det stopper animasjoner, lyd og skjermdeling, også når en eldre asynkron forespørsel kommer tilbake sent. Three.js lastes først når robotsiden eller kulebanen åpnes.

`diff`-biblioteket beholdes for de eksisterende linje- og ordforskjellene. Elm eier input, visning, statistikk og versjonering av resultatet. WebGL og canvas-rendering ligger i JavaScript, mens kontrollene og deres tilstand ligger i Elm.

## Statisk innhold og publisering

Produksjonsbygget ligger i `build/`. `scripts/prerender.js` kjører de samme Elm-visningene i JSDOM og lager HTML for alle eksisterende ruter. Katalog, lenker, beskrivelser og illusjonenes SVG er dermed tilgjengelige uten JavaScript; interaksjon krever JavaScript. Nettleseren starter deretter den samme Elm-appen.

`APP_VERSION` vises i bunnteksten. Push til `main` publiserer fortsatt til beta. En publisert release bruker den eksisterende produksjonsflyten. Pull requests får egne Firebase-preview-kanaler, bygget uten deploy-hemmeligheter og publisert fra en separat runner. Migreringen endrer ikke disse publiseringsmålene.

## Kulebane

`/projects/kule-bane` har en ferdig tredelt bane med en fast startrampe som lar kula bygge fart før første del. Hver knapp bytter mellom sving, spiral og hopp med like endepunkter. Elm eier valg og kjøretilstand; Three.js tegner banen og animerer kula langs et deterministisk spor. Dette er en guidet animasjon, ikke en generell fysikksimulator. Endringer i bane eller kulefarge stopper turen og setter kula ved start. Kameraet kan endres underveis. Rullingen beregnes fra tilbakelagt banelengde og kulas radius; rotasjonen avhenger ikke av bildefrekvensen. Farten begrenses mykt før tette svinger. Etter mål går kula ut på en kort skinne, beholder farten og faller bort under gravitasjon før turen avsluttes.

`marble-path.test.js` verifiserer kontinuitet og hopp for alle 27 banekombinasjoner. `marble-motion.test.js` dekker rulling, bevart spinn, overgangen til fritt fall og replay. `MarbleTest.elm` dekker kontrolltilstand og avbrudd; `e2e/marble.spec.js` dekker ekte WebGL, gjentatte turer, kamerabytte, mobil, redusert bevegelse, feil og navigasjon.

Forsidebildet `static/previews/kule-bane-start.webp` er et beskåret skjermbilde av den faktiske 3D-starten, tatt av Playwright med følg-kamera. Det er lagret i kortenes 360:160-format, uten kontroller eller annen nettleser-UI.
