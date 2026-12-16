// Builds public/data/duas.json — the "Masnoon Duas" section.
// NOTHING is typed from memory: every Arabic dua is CUT OUT of the verified Sahih al-Bukhari / Sahih Muslim text
// already in hadith.json (between two literal anchors), and every Quranic dua is an ayah taken from quran.json.
// The build FAILS if an anchor cannot be found, so a wrong/misremembered text can never be published.
import fs from 'fs';
const R = (f) => JSON.parse(fs.readFileSync(new URL('../public/data/' + f, import.meta.url), 'utf8'));
const H = new Map(R('hadith.json').h.map((h) => [h.id, h])), Q = R('quran.json');

// cat: morning | sleep | home | prayer | forgive | protect | life | quran
// [id, cat, English occasion, Urdu occasion, hadith id, from-anchor, to-anchor]   (anchors are literal substrings of the hadith Arabic)
const HD = [
  ['sleep',   'sleep',   'When going to bed',            'سوتے وقت',                 'b:6324', 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا', null],
  ['wake',    'sleep',   'On waking up',                 'نیند سے جاگنے پر',          'b:6324', 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا', 'النُّشُورُ'],
  ['evening', 'morning', 'In the evening',               'شام کے وقت',               'm:2723a','أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ', 'لاَ شَرِيكَ لَهُ'],
  ['toilet',  'home',    'Before entering the toilet',   'بیت الخلاء میں داخل ہونے سے پہلے', 'b:6322', 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْخُبُثِ', 'الْخَبَائِثِ'],
  ['spouse',  'home',    'Before intimacy with one’s spouse', 'اپنی بیوی کے پاس جانے سے پہلے', 'b:6388', 'بِاسْمِ اللَّهِ، اللَّهُمَّ جَنِّبْنَا', 'مَا رَزَقْتَنَا'],
  ['adhan',   'prayer',  'After hearing the adhan',      'اذان سننے کے بعد',          'b:614',  'اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ', 'الَّذِي وَعَدْتَهُ'],
  ['ruku',    'prayer',  'In ruku‘ and sujood',          'رکوع اور سجدے میں',         'b:794',  'سُبْحَانَكَ اللَّهُمَّ رَبَّنَا وَبِحَمْدِكَ', 'اغْفِرْ لِي'],
  ['sujood',  'prayer',  'In sujood — seeking forgiveness', 'سجدے میں مغفرت کی دعا', 'm:483',  'اللَّهُمَّ اغْفِرْ لِي ذَنْبِي كُلَّهُ', 'وَسِرَّهُ'],
  ['salam',   'prayer',  'After the salam of the prayer','نماز میں سلام کے بعد',       'm:592a', 'اللَّهُمَّ أَنْتَ السَّلاَمُ', 'الْجَلاَلِ وَالإِكْرَامِ'],
  ['qabr',    'prayer',  'Seeking refuge (before the salam)', 'پناہ مانگنے کی دعا',   'b:1377', 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ', 'الدَّجَّالِ'],
  ['istikhara','life',   'Istikhara — seeking Allah’s guidance in a matter', 'استخارہ — کسی کام میں اللہ سے خیر مانگنا', 'b:6382', 'اللَّهُمَّ إِنِّي أَسْتَخِيرُكَ', 'ثُمَّ رَضِّنِي بِهِ'],
  ['worry',   'protect', 'In worry, grief and debt',     'پریشانی، غم اور قرض میں',   'b:6369', 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ', 'غَلَبَةِ الرِّجَالِ'],
  ['laziness','protect', 'Refuge from weakness, laziness and the grave', 'کمزوری، سستی اور عذابِ قبر سے پناہ', 'b:2823', 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْعَجْزِ', 'عَذَابِ الْقَبْرِ'],
  ['islah',   'life',    'For a good religion, worldly life and Hereafter', 'دین، دنیا اور آخرت کی بہتری', 'm:2720', 'اللَّهُمَّ أَصْلِحْ لِي دِينِيَ', 'رَاحَةً لِي مِنْ كُلِّ شَرٍّ'],
  ['huda',    'life',    'Asking for guidance, piety, chastity and contentment', 'ہدایت، تقویٰ، پاکدامنی اور بے نیازی', 'm:2721a','اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى', 'وَالْغِنَى'],
  ['dunya',   'life',    'The most frequent dua of the Prophet ﷺ', 'نبی ﷺ کی کثرت سے پڑھی جانے والی دعا', 'b:4522', 'اللَّهُمَّ رَبَّنَا آتِنَا فِي الدُّنْيَا', 'عَذَابَ النَّارِ'],
  ['rain',    'home',    'When seeing rain',             'بارش دیکھ کر',              'b:1032', 'صَيِّبًا نَافِعًا', null],
  ['loss',    'protect', 'When afflicted by a calamity', 'مصیبت پہنچنے پر',          'm:918b', 'إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ', 'خَيْرًا مِنْهَا'],
  ['sneeze',  'home',    'When you sneeze',              'چھینک آنے پر',              'b:6224', 'الْحَمْدُ لِلَّهِ', 'الْحَمْدُ لِلَّهِ'],
  ['sneeze2', 'home',    'Reply to someone who says “Yarhamukallah”', 'جب کوئی «یرحمک اللہ» کہے تو جواب میں', 'b:6224', 'يَهْدِيكُمُ اللَّهُ', 'بَالَكُمْ'],
];
// Quranic duas: [id, cat, English occasion, Urdu occasion, [ayah refs]]
const QD = [
  ['q-dunya',  'life',    'Good in this world and the Hereafter', 'دنیا اور آخرت کی بھلائی', ['2:201']],
  ['q-286',    'forgive', 'Forgiveness and mercy (end of Surah al-Baqarah)', 'مغفرت اور رحمت (سورۃ البقرہ کا اختتام)', ['2:286']],
  ['q-heart',  'life',    'Steadfast hearts',             'دل کی ثابت قدمی',           ['3:8']],
  ['q-adam',   'forgive', 'Repentance (dua of Adam ؑ)',   'توبہ (حضرت آدمؑ کی دعا)',    ['7:23']],
  ['q-salah',  'prayer',  'To keep up the prayer (dua of Ibrahim ؑ)', 'نماز قائم رکھنے کی دعا', ['14:40']],
  ['q-parents','home',    'For one’s parents',            'والدین کے لیے',             ['17:24']],
  ['q-musa',   'life',    'Ease and an open heart (dua of Musa ؑ)', 'سینے کی کشادگی اور آسانی (حضرت موسیٰؑ کی دعا)', ['20:25', '20:26', '20:27', '20:28']],
  ['q-ilm',    'life',    'Increase in knowledge',        'علم میں اضافہ',             ['20:114']],
  ['q-yunus',  'protect', 'In distress (dua of Yunus ؑ)', 'تکلیف میں (حضرت یونسؑ کی دعا)', ['21:87']],
  ['q-family', 'home',    'For spouse and children',      'بیوی بچوں کے لیے',          ['25:74']],
  ['q-need',   'life',    'Asking Allah for any good (dua of Musa ؑ)', 'اللہ سے خیر مانگنا (حضرت موسیٰؑ کی دعا)', ['28:24']],
];

// Anchors are matched on the consonant skeleton (no harakat, alef/ya/ta-marbuta variants unified) and mapped back to the
// ORIGINAL vowelled text, so the stored dua keeps the source's exact harakat.
const MARK = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200B-\u200F]/;
const NORM = (c) => ({ 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ی': 'ي', 'ئ': 'ي', 'ؤ': 'و', 'ة': 'ه' }[c] || c);
function skel(str) { let t = '', map = []; for (let i = 0; i < str.length; i++) { const c = str[i]; if (MARK.test(c)) continue; t += NORM(c); map.push(i); } return { t, map }; }
const find = (S, anchor, from = 0) => { const a = skel(anchor).t.replace(/\s+/g, ' '); const k = S.t.indexOf(a, from); return k < 0 ? null : { start: S.map[k], end: S.map[k + a.length - 1] + 1, k, len: a.length }; };

const out = { v: 1, cats: { morning: ['Morning & evening', 'صبح و شام'], sleep: ['Sleep', 'نیند'], home: ['Daily life', 'روزمرہ'], prayer: ['Prayer', 'نماز'], forgive: ['Forgiveness', 'مغفرت'], protect: ['Protection', 'پناہ و حفاظت'], life: ['Guidance & well-being', 'ہدایت و بھلائی'] }, items: [] };
const bad = [];
for (const [id, cat, en, ur, hid, from, to] of HD) {
  const h = H.get(hid);
  if (!h) { bad.push(`${id}: hadith ${hid} is not in the verified database`); continue; }
  const S = skel(h.ar); S.t = S.t; const A = find(S, from); if (!A) { bad.push(`${id}: start anchor not found in ${hid}`); continue; }
  const i = A.start; let j;
  if (to) { const B = find(S, to, A.k); if (!B) { bad.push(`${id}: end anchor not found in ${hid}`); continue; } j = B.end; }
  else { const k = h.ar.indexOf('»', i); if (k < 0) { bad.push(`${id}: no closing quote in ${hid}`); continue; } j = k; }
  while (j < h.ar.length && MARK.test(h.ar[j])) j++; // keep the harakat that follow the last letter
  const ar = h.ar.slice(i, j).trim();
  if (ar.length < 8 || ar.length > 700 || /حَدَّثَنَا/.test(ar)) { bad.push(`${id}: extracted text looks wrong (${ar.length})`); continue; }
  out.items.push({ id, kind: 'h', cat, en, ur, ref: hid, ar });
}
for (const [id, cat, en, ur, refs] of QD) {
  for (const r of refs) { const [s, a] = r.split(':').map(Number); const row = Q.a.find((x) => x[0] === s && x[1] === a); if (!row) bad.push(`${id}: ayah ${r} missing`); }
  out.items.push({ id, kind: 'q', cat, en, ur, ref: refs });
}
if (bad.length) { console.error('DUA BUILD FAILED:\n' + bad.join('\n')); process.exit(1); }
fs.writeFileSync(new URL('../public/data/duas.json', import.meta.url), JSON.stringify(out));
console.log(`duas.json: ${out.items.filter((x) => x.kind === 'h').length} hadith duas, ${out.items.filter((x) => x.kind === 'q').length} Quranic duas`);
for (const x of out.items.filter((x) => x.kind === 'h')) console.log(x.id.padEnd(10), x.ref.padEnd(8), x.ar);
