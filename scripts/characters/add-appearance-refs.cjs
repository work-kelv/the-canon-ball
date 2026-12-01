// Adds the Bible passages behind each "appearance" point of the heavenly beings (Satan, Gabriel,
// Michael) to biblicalCharacters.json: for every year on the timeline, the verses Theographic tags
// with that being in that year, compressed into ranges, plus a one-line note on what happens.
//
//   node scripts/characters/add-appearance-refs.cjs <theographic-json-dir> src/data/biblicalCharacters.json
//
// Run after build-characters.cjs. The years must match the existing `appearances` exactly.
const fs = require('fs');
const path = require('path');

/** What happens at each point, in a few words (keyed by being, then year). */
const NOTES = {
  satan: {
    '-1519': 'Accuses Job before God and is allowed to test him',
    '-1061': 'In a psalm of David, an accuser standing at the right hand',
    '-1016': 'Incites David to count Israel’s fighting men',
    '-518': 'Accuses Joshua the high priest, and is rebuked by the LORD',
    26: 'Tempts Jesus in the wilderness',
    27: 'Tempts Jesus in the wilderness (Luke’s account)',
    31: 'Jesus answers the charge that he drives out demons by Satan; the parable of the sower',
    32: '“Get behind me, Satan!” to Peter; “I saw Satan fall like lightning”',
    33: 'Enters Judas, asks to sift Peter, and later fills Ananias’s heart',
    54: 'Hinders Paul from returning to Thessalonica',
    59: 'Paul on church discipline and on marriage',
    60: 'Disguises himself as an angel of light; Paul’s thorn, “a messenger of Satan”',
    62: 'Paul’s commission: to turn people from the power of Satan to God',
    65: 'Paul’s warnings to Timothy',
    96: 'The dragon thrown down from heaven, bound, and finally defeated',
  },
  gabriel: {
    '-552': 'Explains Daniel’s vision of the ram and the goat',
    '-537': 'Brings Daniel the prophecy of the seventy weeks',
    '-4': 'Announces the births of John the Baptist and of Jesus',
  },
  michael: {
    '-533': '“One of the chief princes”, who stands guard over Daniel’s people',
    66: 'Disputes with the devil over the body of Moses',
    96: 'Leads the angels against the dragon in heaven',
  },
};

const [dir, file] = process.argv.slice(2);
const load = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const P = load('people.json');
const V = load('verses.json');
const B = load('books.json');

const books = {};
B.forEach((b) => (books[b.fields.osisName] = { name: b.fields.bookName, order: b.fields.bookOrder, chapters: b.fields.chapterCount }));
const verse = {};
V.forEach((v) => {
  const [o, c, n] = v.fields.osisRef.split('.');
  verse[v.id] = { book: o, c: +c, v: +n, year: v.fields.yearNum };
});

/** [{book, c, v}] → "Job 1:6–9, 12; 2:1–4, 6–7; Jude 9" */
function compress(list) {
  list.sort((a, b) => books[a.book].order - books[b.book].order || a.c - b.c || a.v - b.v);
  const out = [];
  let prevBook = null;
  let prevChapter = null;
  for (let i = 0; i < list.length; ) {
    const s = list[i];
    let j = i;
    while (j + 1 < list.length && list[j + 1].book === s.book && list[j + 1].c === s.c && list[j + 1].v === list[j].v + 1) j++;
    const verses = j > i ? `${s.v}–${list[j].v}` : `${s.v}`;
    const single = books[s.book].chapters === 1;
    let part;
    if (s.book !== prevBook) part = `${out.length ? '; ' : ''}${books[s.book].name.replace(/^Psalms$/, 'Psalm')} ${single ? '' : s.c + ':'}${verses}`;
    else if (s.c !== prevChapter) part = `; ${s.c}:${verses}`;
    else part = `, ${verses}`;
    out.push(part);
    prevBook = s.book;
    prevChapter = s.c;
    i = j + 1;
  }
  return out.join('');
}

const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const list = data.characters || data;
for (const c of list.filter((x) => x.kind === 'spiritual')) {
  const p = P.find((x) => x.fields.personLookup === c.theographicId);
  const byYear = {};
  for (const id of p.fields.verses || []) {
    const v = verse[id];
    if (v && v.year != null) (byYear[v.year] ??= []).push(v);
  }
  const years = Object.keys(byYear).map(Number).sort((a, b) => a - b);
  if (JSON.stringify(years) !== JSON.stringify(c.appearances)) throw new Error(`${c.id}: years differ from the timeline`);
  c.appearanceRefs = years.map((y) => {
    const note = NOTES[c.id]?.[y];
    if (!note) throw new Error(`${c.id}: no note for ${y}`);
    return { year: y, refs: compress(byYear[y]), note };
  });
  console.log(c.id, c.appearanceRefs.map((a) => `${a.year}: ${a.refs}`).join(' | '));
}
fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
