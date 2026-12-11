// Generates QA upload spreadsheets for Culturous Exchange.
// Usage (from repo root):  node docs/qa/generate-qa-data.mjs [--count 40] [--tag QA-2026-12] [--out docs/qa/generated]
// Output: <out>/<tag>-students.xlsx        (valid students, diverse countries/cities/time slots, some anchors)
//         <out>/<tag>-students-edge.xlsx   (edge cases: dupes, diacritics, bad email, missing column rows, odd ages)
//         <out>/<tag>-facilitators.xlsx    (valid facilitators)
//         <out>/<tag>-missing-column.xlsx  (header missing a required column -> must be rejected)
// Every name/email is prefixed with the tag so test rows are easy to find and delete. Emails use @example.com.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const XLSX = require('xlsx');

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : d; };
const COUNT = Number(arg('count', 40));
const TAG = arg('tag', `QA-${new Date().toISOString().slice(0, 7)}`);
const OUT = arg('out', 'docs/qa/generated');
mkdirSync(OUT, { recursive: true });

const TIME_COL = 'Please mark all times that would be possible for the Online Group Session on the weekend (based in your time zone)';
const SLOTS = ['Friday evening (5pm-10pm)', 'Saturday morning (7am-12pm)', 'Saturday afternoon (12pm-5pm)', 'Saturday evening (5pm-10pm)',
  'Sunday morning (7am-12pm)', 'Sunday afternoon (12pm-5pm)', 'Sunday evening (5pm-10pm)'];
const PLACES = [ // [city, state, country]
  ['Seattle', 'WA', 'USA'], ['Spokane', 'WA', 'USA'], ['Tacoma', 'WA', 'USA'], ['Portland', 'OR', 'USA'],
  ['São Paulo', 'SP', 'Brazil'], ['Rio de Janeiro', 'RJ', 'Brazil'], ['Kabul', '', 'Afghanistan'], ['Cairo', '', 'Egypt'],
  ['Tanta', 'Al Gharbia', 'Egypt'], ['Coimbatore', 'Tamil Nadu', 'India'], ['Mumbai', 'Maharashtra', 'India'], ['Davao City', '', 'Philippines'],
  ['Nairobi', '', 'Kenya'], ['Lagos', '', 'Nigeria'], ['London', '', 'United Kingdom'], ['Berlin', '', 'Germany'], ['Tokyo', '', 'Japan'], ['Sydney', 'NSW', 'Australia'],
];
const FIRST = ['Ava', 'Noor', 'Liam', 'Sofia', 'Omar', 'Mei', 'Kofi', 'Isla', 'Arjun', 'Lucia', 'Yusuf', 'Hana'];
const LAST = ['Tester', 'Sample', 'Demo', 'Check', 'Probe', 'Trial'];
const GENDERS = ['Female', 'Male', 'Non-binary'];
const pick = (arr, i) => arr[i % arr.length];
// deterministic, so reruns give the same data (no flaky repro)
const slots = (i) => SLOTS.filter((_, j) => (i + j) % 3 !== 0).join(', ') || SLOTS[1];

const row = (i, o = {}) => {
  const [city, state, country] = pick(PLACES, i);
  return {
    'Anchor/Priority': i % 9 === 0 ? 'X' : '',
    'Email Address': `${TAG}-student${i}@example.com`.toLowerCase(),
    'First/Given Name in English': `${TAG} ${pick(FIRST, i)}`,
    'Last/Sur/Family Name in English': `${pick(LAST, i)}${i}`,
    'Home City (and State if applicable)': state ? `${city}, ${state}` : city,
    'Home Country:': country,
    'Your Age (How old are you currently)': 13 + (i % 6),
    'Gender': pick(GENDERS, i),
    [TIME_COL]: slots(i),
    ...o,
  };
};
const write = (name, rows) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Sheet1'); XLSX.writeFile(wb, `${OUT}/${TAG}-${name}.xlsx`); console.log(`wrote ${OUT}/${TAG}-${name}.xlsx (${rows.length} rows)`); };

write('students', Array.from({ length: COUNT }, (_, i) => row(i + 1)));

write('students-edge', [
  row(101, { 'Home City (and State if applicable)': 'Spokane', 'Home Country:': 'USA' }),
  row(102, { 'Home City (and State if applicable)': 'spokane ', 'Home Country:': 'usa' }),            // dedupe: case/space variants
  row(103, { 'Home City (and State if applicable)': 'Spokane, WA', 'Home Country:': 'USA' }),         // dedupe: state suffix
  row(104, { 'Home City (and State if applicable)': 'Sao Paulo', 'Home Country:': 'BRAZIL' }),        // diacritics/case variants
  row(105, { 'Home City (and State if applicable)': 'São Paulo', 'Home Country:': 'Brazil' }),
  row(106, { 'Home City (and State if applicable)': 'São João de Meriti, Baixada Fluminense, Rio de Janeiro', 'Home Country:': 'Brazil' }),
  row(107, { 'Email Address': 'not-an-email' }),                     // expect: rejected row, listed in failed-upload dialog
  row(108, { 'Email Address': `${TAG}-plus+tag@example.com` }),     // known issue area: plus/hyphen in email
  row(109, { 'Your Age (How old are you currently)': 5 }),          // out-of-range age (check current validation rules)
  row(110, { 'Your Age (How old are you currently)': 'abc' }),
  row(111, { [TIME_COL]: '' }),                                     // no availability
  row(112, { 'Anchor/Priority': 'x' }),                             // lowercase anchor marker
  row(113, { 'Email Address': `${TAG}-student1@example.com` }),     // duplicate email of a row in the main file (run after main upload)
]);

write('facilitators', Array.from({ length: 6 }, (_, i) => {
  const n = i + 1; const [city, state, country] = pick(PLACES, i * 3);
  return { 'Email Address': `${TAG}-facilitator${n}@example.com`.toLowerCase(), 'First/Given Name in English': `${TAG} Facilitator`, 'Last/Sur/Family Name in English': `F${n}`,
    'Home City (and State if applicable)': state ? `${city}, ${state}` : city, 'Home Country:': country, [TIME_COL]: slots(n) };
}));

const bad = row(201); delete bad['Gender'];
write('missing-column', [bad]);
