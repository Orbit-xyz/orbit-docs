import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { formatUnits, parsePayroll, total } from './csv.ts';

const A = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
const B = 'GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ';

test('reads the sample file into raw units', () => {
  const splits = parsePayroll(readFileSync(new URL('payroll.csv', import.meta.url), 'utf8'));
  assert.deepEqual(splits, [
    { recipient: A, amount: 425_000_000n },
    { recipient: B, amount: 350_000_000n },
  ]);
  assert.equal(formatUnits(total(splits)), '77.5');
});

test('accepts Windows line endings and the smallest unit', () => {
  assert.deepEqual(parsePayroll(`\uFEFFRecipient, Amount\r\n${A},0.0000001\r\n\r\n`), [{ recipient: A, amount: 1n }]);
});

test('reports every bad row with its line number', () => {
  const csv = `recipient,amount\n${A},1\n${A},2\nGBAD,3\n${B},0\n${B},1.23456789\n${B},"1,000"\n${B},-5`;
  assert.throws(() => parsePayroll(csv), (error: Error) => {
    assert.deepEqual(error.message.match(/^Line \d+/gm), ['Line 3', 'Line 4', 'Line 5', 'Line 6', 'Line 7', 'Line 8']);
    return true;
  });
});

test('rejects an empty file and a missing header', () => {
  assert.throws(() => parsePayroll('recipient,amount\n'), /no payments/);
  assert.throws(() => parsePayroll(`${A},1`), /first line/);
});
