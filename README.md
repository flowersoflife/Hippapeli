# Hippapeli

Puhelimen selaimessa toimiva GPS-hippapeli (työnimi). Tämä on ensimmäinen testi: pelaajat liittyvät samaan peliin koodilla ja näkevät toistensa sijainnin kartalla.

- `index.html` – koko sovellus yhdessä tiedostossa (Leaflet + OpenStreetMap, sijainnit MQTT:n kautta)
- Julkaistaan GitHub Pagesilla

Huom: testiversio käyttää julkista MQTT-testipalvelinta, joten sijainnit näkee kuka tahansa, joka tietää pelin koodin.

## Modet

Pelinjohtaja valitsee moden asetusten ensimmäisestä välilehdestä. Mode tuo teeman, roolien nimet, valmiit asetukset, kerättävät tavarat, minipelit ja oman voittotavan. Modet ovat `index.html`:n `THEMES`-taulussa, ja uuden saa lisäämällä siihen rivin sekä värit CSS:ään (`body[data-theme=…]`).

| Mode | Voitto |
| --- | --- |
| 🎯 Perus | tavallinen hippa |
| 🧟 Zombit | selviydy loppuun tai ehdi helikopteriin, kiinni jäänyt muuttuu zombiksi |
| 💰 Ryöstö | kerää saalis ja ehdi pakoautolle |
| 👽 Avaruus | korjatkaa aluksen osat minipeleillä |
| 🎅 Joulu | eniten lahjoja, kukaan ei putoa |
