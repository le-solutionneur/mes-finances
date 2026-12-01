import { test, assertEqual, assertTrue, assertDeepEqual } from '@/test/assert';
import { fixtureState, listZipNames, readZipText } from '@/test/fixtures';
import { crc32, zipStore } from './zip';
import { excelSerial, buildXlsx } from './xlsx';
import { workbookSheets } from './export';

const enc = (s) => new TextEncoder().encode(s);

test('xlsx: crc32 of the standard check string', () => {
  assertEqual(crc32(enc('123456789')), 0xcbf43926);
  assertEqual(crc32(new Uint8Array()), 0);
});

test('xlsx: zipStore writes a valid stored archive', () => {
  const z = zipStore([{ name: 'a.txt', data: enc('hello') }, { name: 'dir/é.txt', data: enc('monde') }]);
  assertDeepEqual([...z.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
  assertDeepEqual([...z.slice(z.length - 22, z.length - 18)], [0x50, 0x4b, 0x05, 0x06]);
  assertDeepEqual(listZipNames(z), ['a.txt', 'dir/é.txt']);
  assertEqual(readZipText(z, 'dir/é.txt'), 'monde');
});

test('xlsx: Excel date serials', () => {
  assertEqual(excelSerial('2026-12-01'), 46357);
  assertEqual(excelSerial('2024-01-01'), 45292);
});

test('xlsx: buildXlsx writes every workbook part and escapes text', () => {
  const x = buildXlsx([{ name: 'Test', columns: [{ header: 'Note', type: 'text' }, { header: 'Montant', type: 'number' },
    { header: 'Date', type: 'date' }], rows: [['R&D <x>', -2000, '2026-12-01'], ['', null, '']] }]);
  assertDeepEqual(listZipNames(x).sort(), ['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml',
    'xl/workbook.xml', 'xl/worksheets/sheet1.xml']);
  const sheet = readZipText(x, 'xl/worksheets/sheet1.xml');
  assertTrue(sheet.includes('R&amp;D &lt;x&gt;'));
  assertTrue(sheet.includes('<c r="B2" s="3"><v>-2000</v></c>'));
  assertTrue(sheet.includes('<c r="C2" s="2"><v>46357</v></c>'));
  assertTrue(!sheet.includes('r="A3"'));
  assertTrue(readZipText(x, 'xl/workbook.xml').includes('name="Test"'));
});

test('xlsx: workbook sheets for the export', () => {
  const sheets = workbookSheets(fixtureState(), null, { budgetMonth: '2026-11', today: '2026-12-01' });
  assertDeepEqual(sheets.map((s) => s.name), ['Opérations', 'Comptes', 'Budgets', 'Objectifs', 'Prêts et emprunts']);
  const ops = sheets[0];
  assertDeepEqual(ops.columns.map((c) => c.header), ['Date', 'Type', 'Montant', 'Compte', 'Vers compte', 'Catégorie', 'Note']);
  assertEqual(ops.rows.length, 7);
  assertDeepEqual(ops.rows[0], ['2026-11-02', 'Dépense', -2000, 'Espèces', '', 'Alimentation', '']);
  assertDeepEqual(ops.rows[2], ['2026-11-10', 'Transfert', 30000, 'Orange Money', 'Espèces', '', '']);
  assertDeepEqual(ops.rows[5], ['2026-11-20', 'Prêt/emprunt', -5000, 'Espèces', '', '', '']);
  assertDeepEqual(sheets[1].rows, [['Espèces', 'Espèces', 36000], ['Orange Money', 'Mobile Money', 119500]]);
  assertDeepEqual(sheets[2].rows, [['Alimentation', 50000, 2000, 48000]]);
  assertDeepEqual(sheets[3].rows, [['Fête', 300000, 100000, 200000, '2027-05-31']]);
  assertDeepEqual(sheets[4].rows, [['Prêté', 'Paul', 5000, 2000, 3000, '2026-12-20']]);
});

test('xlsx: the period filters the operations sheet only', () => {
  const sheets = workbookSheets(fixtureState(), { from: '2026-12-01', to: '2026-12-31' }, { budgetMonth: '2026-12', today: '2026-12-01' });
  assertEqual(sheets[0].rows.length, 1);
  assertEqual(sheets[1].rows.length, 2);
});

// `XLSX_OUT=chemin.xlsx npx vitest run xlsx` writes the sample workbook, to open it in the real Excel (tools/check_xlsx.py).
test('xlsx: writes the sample workbook when XLSX_OUT is set', async () => {
  const out = process.env.XLSX_OUT;
  if (!out) return;
  const { writeFileSync } = await import('node:fs');
  writeFileSync(out, buildXlsx(workbookSheets(fixtureState(), null, { budgetMonth: '2026-11', today: '2026-12-01' })));
});
