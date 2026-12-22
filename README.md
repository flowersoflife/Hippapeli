# Hippapeli

Puhelimen selaimessa toimiva GPS-hippapeli (työnimi). Tämä on ensimmäinen testi: pelaajat liittyvät samaan peliin koodilla ja näkevät toistensa sijainnin kartalla.

- `index.html` – koko sovellus yhdessä tiedostossa (Leaflet + OpenStreetMap, sijainnit MQTT:n kautta)
- Julkaistaan GitHub Pagesilla

Huom: testiversio käyttää julkista MQTT-testipalvelinta, joten sijainnit näkee kuka tahansa, joka tietää pelin koodin.

## Modet

Pelinjohtaja valitsee moden asetusten ensimmäisestä välilehdestä. Mode tuo teeman, roolien nimet, valmiit asetukset, kerättävät tavarat, minipelit ja oman voittotavan. Modet ovat `index.html`:n `THEMES`-taulussa, ja uuden saa lisäämällä siihen rivin sekä värit CSS:ään (`body[data-theme=…]`).

Neljä viimeistä pelataan kokonaan omilla säännöillä, ilman tavallisia etsijöitä ja pakenijoita. Niillä on oma `play`-olio (roolit, näkyvyys, säännöt, painikkeet, voitto). Säännöt ajaa pelinjohtajan puhelin, joten sen näytön pitää pysyä päällä.

| Mode | Voitto |
| --- | --- |
| 🎯 Perus | tavallinen hippa |
| 🧟 Zombit | selviydy loppuun tai ehdi helikopteriin, kiinni jäänyt muuttuu zombiksi |
| 💰 Ryöstö | kerää saalis ja ehdi pakoautolle |
| 👽 Avaruus | korjatkaa aluksen osat minipeleillä |
| 🎅 Joulu | eniten lahjoja, kukaan ei putoa |
| 👻 Haamut | yhteispeli: napatkaa pelin ohjaamat haamut ennen kuin kaikki jäätyvät (1+ pelaajaa) |
| 🎨 Värisota | kaksi joukkuetta maalaa karttaa juoksemalla, enemmän ruutuja voittaa (2+) |
| 🕵️ Petturi | agentit tekevät tehtäviä, salainen petturi tainnuttaa, äänestys ratkaisee (3+) |
| 💣 Pommi | heitä pommi lähellä olevalle ennen räjähdystä, viimeinen elossa voittaa (2+) |
