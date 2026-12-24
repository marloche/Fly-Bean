// Builds src/data/more-airports.json from OurAirports' airports.csv (public domain, https://ourairports.com/data/).
// node scripts/airports.mjs path/to/airports.csv
import { readFileSync, writeFileSync } from 'node:fs';

const cells = (line) => [...line.matchAll(/(?:"((?:[^"]|"")*)"|([^,]*))(?:,|$)/g)].map((m) => (m[1] ?? m[2] ?? '').replaceAll('""', '"'));
const [head, ...lines] = readFileSync(process.argv[2], 'utf8').split(/\r?\n/).filter(Boolean);
const keys = cells(head);
const listed = new Set(JSON.parse(readFileSync(new URL('../src/data/airports.json', import.meta.url), 'utf8')).map((r) => r[0]));

const MIDDLE_EAST = new Set('AE BH IL IQ IR JO KW LB OM PS QA SA SY YE'.split(' '));
const EUROPE = new Set('AM AZ CY ES GE PT TR'.split(' ')); // the ones the file puts on another continent
function zone(a) {
  if (a.iso_region === 'US-HI') return 'PAC';
  if (['US', 'CA', 'GL', 'PM'].includes(a.iso_country)) return 'NA';
  if (a.iso_country === 'EG') return 'AF';
  if (MIDDLE_EAST.has(a.iso_country)) return 'ME';
  if (EUROPE.has(a.iso_country)) return 'EU';
  return { NA: 'CAR', SA: 'SA', EU: 'EU', AS: 'ASIA', OC: 'OCE', AF: 'AF' }[a.continent];
}

const rows = lines
  .map((l) => Object.fromEntries(cells(l).map((v, i) => [keys[i], v])))
  .filter((a) => /^[A-Z]{3}$/.test(a.iata_code) && a.scheduled_service === 'yes' && /^(large|medium)_/.test(a.type) && !listed.has(a.iata_code) && zone(a))
  .map((a) => {
    const name = a.name.replace(/\b(International|Regional|Municipal|Airport)\b/g, ' ').replace(/\s+/g, ' ').trim();
    const town = a.municipality.replace(/\s*\(.*/, '').trim() || name;
    const city = ['US', 'CA'].includes(a.iso_country) ? `${town}, ${a.iso_region.slice(3)}` : town;
    return [a.iata_code, city, a.iso_country, +(+a.latitude_deg).toFixed(2), +(+a.longitude_deg).toFixed(2), zone(a), name === town ? '' : name];
  })
  .sort((a, b) => (a[0] < b[0] ? -1 : 1));
writeFileSync(new URL('../src/data/more-airports.json', import.meta.url), '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
console.log(rows.length, 'airports');
