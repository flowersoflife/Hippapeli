// What stands behind every "?": the idea of the mode, who wins and when, and each thing on the map and in the bag.
import { LEVELS, PERKS } from './modes/laava.js';
import { GHOSTS } from './modes/haamut.js';
import { SABS } from './modes/petturi.js';

// idea = what the game is about, win = [picture, who, when], kit = [heading, …[picture, name, what it does]], tips = good to know
export const GUIDE = {
  laava: {
    idea: 'Lattia on laavaa. Joka tasolla ilmestyy saari, jolle pitää ehtiä ennen kuin laava nousee.',
    win: [['trophy', 'Voitto', 'Kymmenes taso, Tulivuoren kita, on selvitetty.'], ['heart', 'Häviö', 'Laavaan jäänyt menettää sydämen. Peli päättyy, kun kaikkien sydämet ovat loppu.']],
    kit: [['Tasot', ...LEVELS.map((L, i) => [L.ic, i + 1 + '. ' + L.n, L.t])], ['Kyvyt', ...Object.values(PERKS).map(p => [p.ic, p.n, p.t])]],
    tips: ['Joka toisen tason jälkeen valitset yhden kyvyn.', 'Välietapit ovat tasot 1, 4, 7 ja 10. Pudonnut palaa niillä peliin.'],
  },
  perus: {
    idea: 'Osa on etsijöitä, muut pakenevat. Pelialue kutistuu koko ajan, joten samassa piilossa ei voi olla loppuun asti.',
    win: [['runner', 'Pakenijat', 'Yksikin on vapaana, kun aika loppuu.'], ['lens', 'Etsijät', 'Kaikki pakenijat on saatu kiinni.']],
    kit: [['Näin se toimii', ['hand', 'Kiinniotto', 'Etsijä menee viereen ja painaa Kiinni. Toinen hyväksyy sen omasta puhelimestaan.'], ['eye', 'Paljastus', 'Pakenijat näkyvät etsijöille hetken, aina tietyin välein.'], ['pin', 'Raja', 'Sulkeutuu vaiheittain. Ulkopuolella näyt etsijöille, ja liian kauan ulkona oleva putoaa.']],
      ['Napit', ['dish', 'Tutka', 'Pakenija näkee etsijät hetken. Käyttökertoja on vain muutama.'], ['bell', 'Piippari', 'Etsijä saa lähimmän pakenijan puhelimen piippaamaan.'], ['clip', 'Tehtävät', 'Jos ne ovat päällä, pakenijan on ehdittävä merkittyyn paikkaan ajoissa.']]],
    tips: ['Vaihda piiloa heti paljastuksen jälkeen.'],
  },
  zombi: {
    idea: 'Selviytyjät keräävät tarvikkeita ja kutsuvat helikopterin. Zombit kuulevat jokaisen, joka juoksee.',
    win: [['heli', 'Selviytyjät', 'Joku ehtii helikopteriin tai on elossa, kun aika loppuu.'], ['zombie', 'Zombit', 'Kaikki on purtu tai helikopteri lähtee tyhjänä.']],
    kit: [['Selviytyjille', ['can', 'Tarvikkeet', 'Kerätkää yhdessä mittari täyteen, niin radiomasto aukeaa.'], ['dish', 'Radiomasto', 'Pysykää sen luona, kunnes mittari on täynnä. Lähellä oleva zombi pysäyttää sen.'], ['petri', 'Laboratorio', 'Minipeli, josta saa rokotteen ja kaksi tarviketta.'], ['syringe', 'Rokote', 'Parantaa pureman, myös kaverin.'], ['coat', 'Naamio', 'Juoksu ei kuulu 45 sekuntiin.'], ['radio', 'Radio', 'Näet zombit 15 sekuntia.']],
      ['Zombeille', ['hand', 'Purema', 'Mene viereen ja paina Pure. Purtu ehtii vielä parantua.'], ['ear', 'Kuulo', 'Juoksevat näkyvät kartalla ääniaaltoina.'], ['brain', 'Aivot', 'Yhdellä haistat lähimmän. Kahdella ulvot, ja lähellä olevien puhelimet ulvovat takaisin.']]],
    tips: ['Kävele, niin zombit eivät kuule sinua.', 'Purtu muuttuu zombiksi, ellei hän parannu ajoissa.'],
  },
  ryosto: {
    idea: 'Rosvot täyttävät repun ja vievät saaliin pakoautoon. Poliisit yrittävät viedä heidät vankilaan ensin.',
    win: [['thief', 'Rosvot', 'Saalis on koossa ja joku ehtii sen jälkeen autoon.'], ['police', 'Poliisit', 'Kaikki rosvot ovat vankilassa, auto lähtee tyhjänä tai aika loppuu.']],
    kit: [['Rosvoille', ['money', 'Säkki', 'Menee reppuun, kun kävelet sen luo.'], ['bank', 'Kassakaappi', 'Minipeli. Saalista kolmen säkin verran, mutta hälytys soi poliiseille.'], ['van', 'Pakoauto', 'Tyhjennä reppu tähän. Auto vaihtaa välillä paikkaa.'], ['lock', 'Vankila', 'Vapaa rosvo tiirikoi oven auki minipelillä.'], ['smoke', 'Savupommi', 'Pelastaa seuraavasta pidätyksestä.'], ['masks', 'Naamari', 'Kamerat eivät näe sinua 60 sekuntiin.'], ['radio', 'Poliisiradio', 'Näet poliisit 15 sekuntia.']],
      ['Poliiseille', ['hand', 'Pidätys', 'Mene viereen ja paina Pidätä.'], ['star', 'Etsintätaso', 'Mitä enemmän tähtiä, sitä useammin rosvot näkyvät.'], ['donut', 'Munkki', 'Yhdellä koira näyttää lähimmän rosvon. Kahdella megafoni saa rosvon puhelimen soimaan.']]],
    tips: ['Poliisi ei saa vahtia vankilan ovella: silloin pidätys ei onnistu.'],
  },
  avaruus: {
    idea: 'Miehistö korjaa aluksen kuusi osaa ennen kuin aika loppuu. Alienit nappaavat astronautteja ja sabotoivat alusta.',
    win: [['astro', 'Astronautit', 'Kaikki kuusi osaa on korjattu.'], ['alien', 'Alienit', 'Aika loppuu tai koko miehistö on napattu.']],
    kit: [['Astronauteille', ['gear', 'Rikkinäiset osat', 'Jokaisella osalla on oma minipeli.'], ['atom', 'Reaktori', 'Viimeinen osa. Sen korjaamiseen tarvitaan kaksi vierekkäin.'], ['bubbles', 'Happi', 'Täytä säiliö kuplista tai aluksella. Ilman happea alienit näkevät sinut.'], ['dna', 'Kloonit', 'Napattu kävelee alukselle ja syntyy uudelleen. Kun kloonit loppuvat, napattu muuttuu alieniksi.'], ['shield', 'Suojakenttä', 'Pelastaa seuraavasta nappauksesta.'], ['scope', 'Skanneri', 'Näet alienit 15 sekuntia.']],
      ['Alieneille', ['hand', 'Nappaus', 'Mene viereen ja paina Nappaa.'], ['bolt', 'Energia', 'Kerää kartalta. Sillä aistit lähimmän astronautin tai sabotoit alusta.'], ['moon', 'Sabotaasit', 'Happivuoto, pimeys tai korjatun osan rikkominen.']]],
    tips: ['Hajaantukaa: osat ovat eri puolilla aluetta.'],
  },
  joulu: {
    idea: 'Tontut keräävät lahjoja kilpaa. Nuuttipukki jahtaa heitä ja vie ison osan lahjoista.',
    win: [['trophy', 'Voittaja', 'Se, jolla on eniten pisteitä, kun aika loppuu.']],
    kit: [['Pisteitä', ['gift', 'Lahja', '1 piste. Neljä eri väriä on sarja, josta saa 5 lisää.'], ['bow', 'Paketointi', 'Minipeli, josta saa 3 pistettä.'], ['sled', 'Pukin reki', 'Lentää yli ja pudottaa lahjoja. Kultaisesta saa 5 pistettä.']],
      ['Pukki ja reppu', ['goat', 'Nuuttipukki', 'Nappaa tontun, vie lahjoja ja vaihtaa osaa: tontusta tulee pukki.'], ['snow', 'Lumipallo', 'Jäädyttää lähellä olevan hetkeksi.'], ['glowstar', 'Suojatähti', 'Pelastaa pukilta kerran.'], ['bell', 'Kulkunen', 'Näet pukin 20 sekuntia.'], ['fog', 'Lumipyry', 'Pukki ei näe sinua 60 sekuntiin.']]],
    tips: ['Viimeiset 2 minuuttia antavat tuplapisteet.'],
  },
  haamut: {
    idea: 'Kaikki pelaavat yhdessä haamuja vastaan. Kerätkää energiaa, niin saatte hetkeksi voiman napata ne.',
    win: [['crown', 'Voitto', 'Kaikki yöt on selvitetty ja Haamukuningas on napattu.'], ['ice', 'Häviö', 'Kaikki ovat jäässä yhtä aikaa tai aika loppuu.']],
    kit: [['Kartalla', ['bolt', 'Energia', 'Kun mittari on täynnä, saatte voiman.'], ['boom', 'Voima', 'Haamut pakenevat ja ne voi napata. Peräkkäiset nappaukset tuplaavat pisteet.'], ['orb', 'Portti', 'Aukeaa, kun kaksi seisoo sen eri päissä. Antaa paljon energiaa.'], ['ice', 'Jää', 'Haamun kosketus jäädyttää. Kaveri sulattaa menemällä viereen.'], ['torch', 'Salama', 'Karkottaa lähellä olevat haamut.'], ['candle', 'Lämpö', 'Pelastaa yhdestä kosketuksesta.']],
      ['Haamut', ...GHOSTS.map(h => [h.col, h.n, h.t + '.'])]],
    tips: ['Voit pelata myös yksin: silloin jää sulaa itsestään, mutta vain muutaman kerran.'],
  },
  vari: {
    idea: 'Kaksi joukkuetta maalaa samaa karttaa. Missä liikut, siellä on joukkueesi väriä.',
    win: [['trophy', 'Voittaja', 'Joukkue, jonka väriä on kartalla enemmän, kun aika loppuu.']],
    kit: [['Maalaaminen', ['shoe', 'Jälki', 'Maa värjäytyy, kun liikut. Juoksu leventää sivellintä.'], ['spiral', 'Kierros', 'Kierrä alue omalla värillä, niin koko sisäpuoli täyttyy.'], ['fountain', 'Suihkulähde', 'Maalaa sen kohta, niin se levittää teidän väriänne.'], ['splash', 'Läiskä', 'Kun vastustaja on lähellä ja teidän värillänne, paina Läiskäytä. Hän ei voi maalata hetkeen.']],
      ['Reppuun', ['bucket', 'Ämpäri', 'Maalaa ison läntin.'], ['brush', 'Leveä suti', 'Leveämpi jälki 30 sekuntia.'], ['lock', 'Lukko', 'Värejänne ei voi peittää 25 sekuntiin.']]],
    tips: ['Viimeiset 2 minuuttia ovat loppukiri: sivellin on leveämpi.', 'Pienempi joukkue maalaa leveämmin.'],
  },
  petturi: {
    idea: 'Kartalla on tukikohta, jossa jokaisella on oma tehtävälista. Joukossa on petturi, joka tainnuttaa muut yksi kerrallaan ja sabotoi paikkoja.',
    win: [['spy', 'Agentit', 'Kaikki tehtävät on tehty tai petturi on äänestetty ulos.'], ['ninja', 'Petturi', 'Pettureita on yhtä monta kuin muita, aika loppuu tai hätätilaa ei korjata ajoissa. Alle viiden pelissä kaikki pitää tainnuttaa.']],
    kit: [['Kaikille', ['shush', 'Rooli-kortti', 'Pidä pohjassa, niin näet roolisi. Lyhyt napautus näyttää salaiset napit.'], ['clip', 'Tehtävät', 'Listasi on ylhäällä. Kävele samanväriseen huoneeseen ja paina Tehtävä. Moni jatkuu toisessa huoneessa.'], ['speaker', 'Ilmoitus', 'Löysitkö tainnutetun? Paina Ilmoita, niin kaikki kutsutaan koolle.'], ['sos', 'Hätänappi', 'Alueen keskellä. Sen luona voit kutsua kokouksen, yleensä kerran pelissä.'], ['ballot', 'Kokous', 'Kaikki kävelevät hätänapille, juttelevat ja äänestävät. Eniten ääniä saanut lähtee.'], ['ghost', 'Haamu', 'Ulos pudonnut tekee tehtävänsä loppuun, mutta ei kerro mitään.']],
      ['Huoneet', ['video', 'Valvomo', 'Kamerat näyttävät, kuka on missäkin huoneessa.'], ['hospital', 'Lääkintä', 'Elonmerkeistä näet, onko joku tainnutettu. Kehoskannauksen näkevät myös lähellä olevat, joten se todistaa sinut agentiksi.']],
      ['Sabotaasit', ...Object.values(SABS).map(a => [a.ic, a.n, a.t + '.'])],
      ['Petturille', ['ninja', 'Tainnutus', 'Mene yksinäisen agentin viereen ja paina Tainnuta.'], ['siren', 'Sabotointi', 'Toimii mistä tahansa ja houkuttelee muut korjaamaan.'], ['hole', 'Luukku', 'Osassa huoneista on luukku. Kun käytät sitä, et näy hetkeen kenenkään kartalla.']]],
    tips: ['Kartalla näkyvät vain lähellä olevat. Petturi näkee kaikki.', 'Petturillakin on tehtävälista, mutta se on pelkkää esitystä.', 'Paina mieleen, kenet näit ja missä. Kokouksessa sitä kysytään.'],
  },
  pommi: {
    idea: 'Yhdellä on pommi, joka räjähtää pian. Siitä pääsee eroon heittämällä sen lähellä olevalle.',
    win: [['trophy', 'Voittaja', 'Viimeinen, jolla on elämiä jäljellä.']],
    kit: [['Pommit', ['bomb', 'Pommi', 'Kukaan ei tiedä, milloin se räjähtää. Räjähdys vie yhden elämän.'], ['dynamite', 'Pikapommi', 'Sytytyslanka palaa kaksi kertaa nopeammin.'], ['honey', 'Liimapommi', 'Tarttuu käteen. Voit heittää sen vasta 8 sekunnin päästä.'], ['ghost', 'Piilopommi', 'Muut eivät näe, kenellä se on.']],
      ['Kartalla ja repussa', ['fist', 'Rohkeus', 'Pysy pommin lähellä, niin saat kilven.'], ['shield', 'Kilpi', 'Sinulle ei voi heittää hetkeen.'], ['sling', 'Pitkä heitto', 'Heitto kantaa 20 metriä pidemmälle.'], ['snail', 'Hidaste', 'Sytytyslankaan 10 sekuntia lisää.'], ['heart', 'Sydän', 'Yksi elämä takaisin.']]],
    tips: ['Sytytyslanka lyhenee joka kierroksella.'],
  },
};
