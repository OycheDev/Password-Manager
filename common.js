"use strict";

const CommonPw = (() => {
  const WORDS = `
123456 123456789 12345678 password qwerty123 qwerty1 111111 12345 secret 123123 1234567890 1234567 000000
qwerty abc123 password1 iloveyou 11111111 dragon monkey 123321 654321 666666 121212 112233 1q2w3e4r 1q2w3e
1qaz2wsx qazwsx zaq12wsx zaq1@wsx 1qaz@wsx zaq1xsw2 1qazxsw2 qwertyuiop asdfghjkl zxcvbnm asdfgh asdf1234
qwer1234 1234qwer q1w2e3r4 q1w2e3r4t5 1q2w3e4r5t 1q2w3e4r5t6y 1qaz2wsx3edc aa123456 a123456 123456a
123456aa abc12345 abcd1234 1234abcd password123 passw0rd p@ssw0rd p@ssword admin admin123 administrator
root toor guest welcome welcome1 letmein login master hello hello123 sunshine princess football baseball
soccer hockey basketball superman batman starwars pokemon minecraft fortnite naruto shadow michael jennifer
jordan jordan23 hunter ranger buster thomas tigger robert daniel charlie andrew ashley jessica nicole hannah
liverpool chelsea arsenal barcelona realmadrid juventus killer trustno1 whatever freedom flower lovely loveme
love iloveu iloveyou1 fuckyou fuckoff asshole cheese computer internet google samsung apple iphone nokia
7777777 777777 888888 999999 555555 444444 333333 222222 1111111 0000000 00000000 1111 0000 1234 12341234
123qwe qwe123 qweasd qweasdzxc zxcvbn 123abc abc123456 12344321 147258369 159753 159357 147258 789456123
987654321 123654 112233445566 696969 6969 101010 202020 11223344 135790 2580 0987654321 pass1234 pass
test test123 testing 123456789a qwerty12 qwerty12345 qwerty123456 qwertyu azerty azerty123 dragon123
monkey123 superman123 matrix secret123 changeme default demo user user123 senha 1234567a abcdef abcdefg
aaaaaa 1q1q1q1q q1q1q1 zzzzzz cookie banana orange chocolate summer winter spring autumn mustang ferrari
porsche mercedes harley yamaha jesus angel angels heaven blessed 1asdasd1 asdasd asd123 qwe123qwe
zaqwsx 123qweasd 123qweasdzxc qwerty123! password! admin1 admin1234 1234qwerty
haslo haslo1 haslo12 haslo123 haslo1234 hasło polska polska1 polska123 kochanie kochamcie kocham misiek
misiaczek kotek kotki skarbie skarb marcin mateusz bartek kasia kasienka agnieszka monika magda magdalena
natalia karolina paulina dominika aleksandra ania anna piotrek pawel tomek tomasz krzysiek michal kamil
lukasz damian adrian dawid kacper szymon jakub kuba filip wojtek legia lech wisla cracovia widzew slask
legiawarszawa jebacdisa kurwa dupa dupa123 cipka chuj mojehaslo tajne niewiem lolek bolek reksio kubus
pikachu sloneczko slonce kwiatek aniolek zabka myszka piesek pies mama mama123 tata tata123 mamusia tatus
rodzina warszawa krakow gdansk poznan wroclaw lodz zaq123 qazwsxedc
hallo hallo123 passwort passwort1 passwort123 schatz schatzi ficken fussball schalke schalke04 bayern
bayern1 dortmund borussia hamburg berlin muenchen deutschland mausi hase hasi hase123 sonne blume engel
geheim ichliebedich liebe qwertz qwertz123 qwertzuiop hans stefan andreas christian
йцукен йцукенг йцукенгшщз пароль пароль123 любовь привет qwertyuiop123 xxxxxx marina natasha nastya
svetlana tatiana dima sasha maxim andrey sergey privet lubov parol parol123 zenit spartak cska dinamo
nikita 1q2w3e4r5 zxcvbnm123 qweasdzxc123
`.trim().split(/\s+/);

  const SET = new Set(WORDS);
  const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b", 9: "g", "@": "a", $: "s", "!": "i", "+": "t" };
  const WALKS = [
    "qwertyuiop", "asdfghjkl", "zxcvbnm", "qwertzuiop", "azertyuiop", "1234567890", "abcdefghijklmnopqrstuvwxyz",
    "йцукенгшщзхъ", "фывапролджэ", "ячсмитьбю", "1qaz2wsx3edc4rfv", "zaq1xsw2cde3",
  ];
  const WALKS_ALL = WALKS.concat(WALKS.map((w) => [...w].reverse().join("")));
  const LETTER = "a-zа-яёąćęłńóśźżäöüß";
  const EDGE = new RegExp(`^[^${LETTER}]+|[^${LETTER}]+$`, "g");

  const deleet = (s) => s.replace(/[0134578@$!+9]/g, (c) => LEET[c]);
  const core = (s) => s.replace(EDGE, "");

  function isWalk(s) {
    if (s.length < 4) return false;
    return WALKS_ALL.some((w) => w.includes(s));
  }

  function check(pw) {
    if (!pw) return false;
    const low = pw.normalize("NFKC").toLowerCase();
    if (SET.has(low)) return true;
    if (/^(.)\1*$/.test(low)) return true;
    if (/^\d{1,8}$/.test(low)) return true;
    if (/^(.{1,3})\1+$/.test(low)) return true;
    const cands = [low, deleet(low), core(low), core(deleet(low))];
    for (const c of cands) {
      if (!c) continue;
      if (c.length >= 3 && SET.has(c) && low.length - c.length <= 5) return true;
      if (isWalk(c) && c.length >= low.length - 4) return true;
    }
    return false;
  }

  return { check, size: SET.size };
})();
