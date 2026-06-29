# Lu4 Artisan's Ledger — naudojimo gidas (LT)

Įrankis Lu4 žaidėjams: laiko visų **kraftinimo medžiagų** ir **B/A klasės ginklų,
šarvų bei brangakmenių (jewel)** rinkos kainas ir **automatiškai paskaičiuoja, ar
pigiau daiktą nusikraftinti, ar tiesiog nusipirkti** — rekursyviai per visą receptų
medį, kiekvienam komponentui parenkant pigesnį kelią.

**🔗 Atidaryk naršyklėje:** https://arvy-dev.github.io/lu4-pricelist/
(arba parsisiųsk `index.html` ir atidaryk dvigubu paspaudimu — veikia ir be interneto)

> Visi tavo pakeitimai (kainos, favoritai, turimi kiekiai, pastabos) **automatiškai
> išsisaugo tavo naršyklėje** ir lieka po perkrovimo. Saugoma tik tavo kompiuteryje —
> kitiems žmonėms tavo kainų nematyti.

---

## Greitas startas

1. Atidaryk nuorodą.
2. Pradžioje matomos tik **pagrindinės medžiagos** (rūdos, kristalai, oda, kaulai ir t.t.).
   Ginklai/šarvai atsiranda, kai ką nors **ieškai**, uždedi **filtrą** arba paspaudi
   **„Show all items"**.
3. Įvesk **pirkimo kainas** (`Buy price`) toms medžiagoms, kurias perki rinkoje.
4. Įrankis iškart parodo, ar daiktą **pigiau gaminti (⚒) ar pirkti (🛒)** ir kiek sutaupai.

---

## Pagrindinis sąrašas

- **🌞 / 🌙 tema** — viršuje perjungi šviesią/tamsią temą. Pasirinkimas įsimenamas.
- **Paieška ir filtrai** — ieškok pagal pavadinimą arba filtruok pagal **tipą**
  (Material / Weapon / Armor / Jewel), kategoriją, klasę (grade) ar būseną.
- **Buy price (pirkimo kaina)** — įvesk kainą. Galima naudoti trumpinius:
  `k` = tūkstantis, `kk` = milijonas, `kkk` = miliardas. Pvz. `3.5kk` = 3 500 000.
  Viskas perskaičiuojama tiesiogiai.
- **Effective cost (galutinė kaina)** — pigesnė iš dviejų: pirkti ar kraftinti.
  Ženkliukas rodo sprendimą: **⚒ craft** (pigiau gaminti) arba **🛒 buy** (pigiau pirkti)
  ir kiek **sutaupai (save)**.
- **Owned (turima)** — kiek šios medžiagos jau turi. Įrašyk skaičių, arba su **`+`**
  pridėk prie esamo kiekio (pvz. `+50` ant `100` → `150`).
- **🗒 pastaba** — prie kiekvieno daikto gali prisirašyti pastabą (pas ką pirkti, kur
  farminti ir pan.).
- **🧮 skaičiuoklė** — bet kuriam daiktui su kaina yra skaičiuoklės mygtukas. Atsidaro
  langelis: įvesk **bet kokį kiekį** (skaičių arba `k`/`kk`, plius greiti mygtukai
  ×10/×100/×1k/×10k) ir matysi **bendrą kainą** pagal to daikto pirkimo kainą.
  Grynas pirkimo skaičiavimas, be receptų. Uždarai per ✕, paspaudus šalia arba **Esc**.
- **▶ išskleidimas** — kraftinamus daiktus išskleidus matosi jų **receptas(-ai)**.
  Daiktai su keliais receptais (pvz. 60% ir 100% versijos) rodo abu, su **medžiagų** ir
  **sėkmės tikimybe pakoreguota (expected = medžiagos ÷ sėkmės %)** suma. Komponentus
  galima gilintis toliau paspaudus ant jų, arba **⤢ Expand all to raw materials**.

---

## ★ Favoritai ir gaminimo planuoklis

Čia įrankis tampa galingas, kai planuoji ką nors kraftinti dideliais kiekiais.

- Paspausk **★** ant bet kurio daikto — jis prisegamas prie **Favorites** lango viršuje.
- Kiekvienas favoritas turi **Craft × N** — nurodyk, kiek vienetų planuoji gaminti
  (pvz. 10 ginklų iš karto).
- Išskleidęs favoritą matai **pilną reikalingų medžiagų medį** (atėmus tai, ką jau turi)
  ir **pirkinių sąrašą (shopping list)** su bendra suma.
- **Eilutės pajuodinta kaina = kiek tau dar realiai liko išleisti** tam daiktui,
  atsižvelgiant į turimas atsargas. Daiktą, kurį gali pilnai nusikraftinti iš jau turimų
  medžiagų, rodo **✓ 0** (nepirksi — pasigaminsi iš turimo). Iš dalies turimos eilutės
  rodo tik trūkstamą dalį. Šie pajuodinti skaičiai susisumuoja į kortelės **To buy** sumą.
- Šalia kiekvienos eilutės smulkiai rodoma **buy X · craft Y** — rinkos kainos palyginimui
  (gaminti ar pirkti).
- **Owned medyje** — turimus kiekius gali įvesti bet kur medyje. Turint tarpinį daiktą
  (pvz. ašmenis), jo poreikis dingsta ir **visa šaka po juo nukerpama**.

### 📜 Receptų kaina ir nuosavybė

- Receptai svarbūs **tik ginkluotei** (Weapon, Armor, Jewel) — jie **sunaudojami po vieną
  kiekvienam kraftui**. Medžiagų receptai (pvz. Animal Bone → Coarse Bone Powder) yra
  **nuolatiniai/nemokami** — jiems kainos ir nuosavybės nėra.
- Ginklams kiekvienas recepto variantas turi redaguojamą **📜 recipe price** ir **own**
  laukelį — nurodyk, kiek receptų **jau turi** (skaičius arba `+N`). Planuoklis pirma
  sunaudoja tavo turimus receptus, ir tik **trūkumas (`kraftų − turima`)** patenka į
  pirkinių sąrašą (eilutė rodo „have N").

---

## Išsaugojimas

- Pakeitimai **automatiškai saugomi naršyklėje** (lieka po perkrovimo). Tai galioja tik
  tavo kompiuteriui ir tai naršyklei.
- **Save prices (JSON)** — parsisiunčia atnaujintą `lu4-recipes.json`, jei nori kainas
  pasidaryti **pastovias / perkeliamas** į kitą įrenginį.
- **Reset edits** — išvalo naršyklės kopiją ir grąžina pradinius duomenis.
- **Copy JSON** — nukopijuoja duomenis į iškarpinę (jei parsisiuntimas neveikia).

---

## Dažni klausimai

**Kodėl kai kurių daiktų kaina rodoma „—" arba „price missing"?**
Trūksta kažkurio komponento pirkimo kainos, todėl kraft kaina neskaičiuojama (kad
neparodytų klaidingos sumos). Įvesk trūkstamas kainas.

**Iš kur pradinės kainos?**
Iš NPC pardavimo verčių — jas pasikoreguok pagal realią žaidėjų rinką.

**Ar mano kainas matys kiti?**
Ne. Saugoma tik tavo naršyklėje. Bendrai versijai reikėtų atskirai dalintis JSON.

Duomenys iš masterwork.wiki (Lu4). Smagaus kraftinimo! ⚒
