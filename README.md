![Hippapeli](assets/brand/share.jpg)

# Hippapeli

Kymmenen GPS-ulkopeliä puhelimen selaimessa. Yksi luo pelin, muut liittyvät linkillä, koodilla tai QR-koodilla. Mitään ei tarvitse asentaa, mutta pelin voi lisätä aloitusnäyttöön.

**Pelaa: https://flowersoflife.github.io/Hippapeli/**

## Modet

| Mode | Paras määrä | Tavoite | Mikä tekee siitä vaikean |
| --- | --- | --- | --- |
| 🌋 Laava | 1–10 | Ehdi saarelle ennen kuin laava nousee | Kymmenen tasoa: harhasaaria, pimeyttä, meteoreja. Vauhti kasvaa 4 km/h:sta yli 12 km/h:iin |
| 🎯 Perus | 3–20 | Pysy piilossa, kun raja sulkeutuu | Paljastukset, tutka, piippari ja tehtävät |
| 🧟 Zombit | 4–12 | Kerää tarvikkeet, valtaa radiomasto, ehdi helikopteriin | Juoksu kuuluu zombeille, purema tarttuu |
| 💰 Ryöstö | 4–12 | Vie saalis pakoautoon | Raskas reppu, etsintätähdet ja vankila |
| 👻 Haamut | 1–8 | Napatkaa haamut kolmena yönä | Neljä erilaista haamua ja Haamukuningas |
| 👽 Avaruus | 4–12 | Korjatkaa aluksen kuusi osaa | Happi loppuu, alieneilla on omat kykynsä |
| 🕵️ Petturi | 5–12 | Tehkää tehtävälistat tai löytäkää petturi | Kymmenen huonetta, 19 tehtävää, neljä sabotaasia, luukut ja kokoukset |
| 🎨 Värisota | 4–16 | Maalatkaa kartta juoksemalla | Kierretty alue täyttyy, suihkulähteet maalaavat |
| 💣 Pommi | 4–16 | Älä jää pommin kanssa | Neljä pommia, rohkeus palkitaan |
| 🎅 Joulu | 3–12 | Kerää eniten lahjoja | Värisarjat, Nuuttipukki, loppukiri tuplapistein |

Kaksi pelaajaa riittää aina, paitsi Petturiin tarvitaan kolme. Laava ja Haamut toimivat yksinkin, ja puuttuvat pelaajat voi korvata boteilla. Jokaisessa modessa on neljä vaikeustasoa ja omat säätönsä. **Kokeile** käynnistää harjoituspelin sohvalla ilman GPS:ää.

## Miten se toimii

- Sivu on tavallisia ES-moduuleja ilman käännösvaihetta. `app/main.js` valitsee näkymän, `app/game.js` pitää huolen huoneesta ja `app/host.js` ajaa säännöt.
- Säännöt laskee pelinjohtajan puhelin sekunnin välein. Jos se katoaa, seuraava puhelin jatkaa samasta kohdasta.
- `app/modes/<mode>.js` on moden säännöt ja `app/ui/hud/<mode>.js` sen pelinäkymä. Värit ja kirjasimet ovat tiedostossa `css/modes.css` ja kartan ulkoasu tiedostossa `app/map/style.js`. Jokaisen moden ?-merkin takana oleva seloste on tiedostossa `app/guide.js`.
- Viestit kulkevat kahden julkisen MQTT-palvelimen kautta salattuina. Avain lasketaan huoneen pitkästä koodista, joka on linkissä ja QR-koodissa, joten palvelin ei näe nimiä eikä sijainteja. Kuka tahansa, jolla on linkki, pääsee mukaan.
- Kaverille sanottava koodi on kaksi numeroa (10–99, `app/pin.js`). Se ei avaa peliä itse, vaan vie pelinjohtajan puhelimen luo: noin kilometrin sisällä oleva pääsee heti mukaan, muista kysytään pelinjohtajalta. Peli varaa itselleen vapaan numeron, ja numero vapautuu, kun pelistä ei ole kuulunut 10 minuuttiin.
- Kartta tulee OpenFreeMapista (OpenStreetMap). Ikonit, kirjasimet ja kirjastot ovat mukana tässä repossa, lisenssit ovat tiedostossa `lib/LICENSES.txt`.

## Kehitys

```sh
python3 -m http.server 8000          # avaa http://localhost:8000
node --test test/*.test.mjs          # säännöt, pelikoodit ja julkaisulista
node test/sim.mjs laava 20 1,4,8     # 20 peliä boteilla joka asetuksella, tulosteena tilastot
node test/fingers.mjs http://localhost:8000 # napauttaa joka moden valikot läpi selaimessa (vaatii Playwrightin)
```

## Julkaisu

Pages julkaisee `main`-haaran juuren. Aja ennen yhdistämistä `node tools/release.mjs`: se kirjoittaa version ja tiedostolistan tiedostoihin `index.html`, `sw.js` ja `version.json`. Puhelimet hakevat uuden version sen perusteella kokonaisena, joten ilman sitä pelaajat jäävät vanhaan versioon.

Kuvakkeet ja jakokuva syntyvät tiedostosta `tools/brand.html` komennolla `node tools/brand.mjs`, ja `tools/assets.mjs` kopioi ikonit ja kirjastot.
