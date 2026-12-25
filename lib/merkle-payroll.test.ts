import fs from 'node:fs';
import { StrKey } from '@stellar/stellar-sdk';
import { describe, expect, it } from 'vitest';
import { buildMerklePayroll, parsePayments, verifyClaim } from './merkle-payroll';

const G1 = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
const payments = [
  { recipient: G1, amount: 425_000_000n },
  { recipient: 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7', amount: 1n },
  { recipient: 'CAZBZBUWBSQYK2RZ6WHMXVDLIQHSU5WD7ANZYL6HLNSCRUOTNYCDYQNG', amount: 2n ** 127n - 1n },
  { recipient: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC', amount: 50_000_000n },
  { recipient: G1, amount: 7n },
];

// Printed by merkle_leaf, merkle_hash_pair and verify_merkle_proof in Orbit's
// contracts/soroban/src/lib.rs at 3905bcc, for the payments above.
const LEAVES = [
  '13dbd71af05626e9fb33ee927e03b4abc6b26dac7d2348d9aac8de426cb9e804',
  '292b906285497b7dc6c939c6f4b28995e27416b14d54498d267fe5b91d41dbda',
  '033bfa11529b42a77338762c70610570265425156c91d5be0ae0996fc84cf50f',
  'd6108af1c52ae7ecee79f20c7b2c1ed1c791b1348e19ed99d5963310908363ea',
  '0710de08273e77461276ed3d8770ce2d078b62d03cb313224325398f43645f2a',
];
const PAIR_01 = '6c18cddd6b6dd15ed37c6ff40b5d2e291b8f265f62c98de566eef0f9bd23b0d6';
const PAIR_23 = 'f51359b3f42da76414896855d188f99855cad2428619f19796c5f375c58894b6';
const CONTRACT = {
  1: { root: LEAVES[0], proofs: [[]] },
  2: { root: PAIR_01, proofs: [[LEAVES[1]], [LEAVES[0]]] },
  3: {
    root: 'b683c8b9c9292062601628dcf3ae31f752ff2b2cab1d48cb1e56af25f5c96d74',
    proofs: [[LEAVES[1], LEAVES[2]], [LEAVES[0], LEAVES[2]], [PAIR_01]],
  },
  5: {
    root: 'b58bcfc3ba747b9de8e6696cc015709d9c6a888955c2b429f1586c18235cf27f',
    proofs: [
      [LEAVES[1], PAIR_23, LEAVES[4]],
      [LEAVES[0], PAIR_23, LEAVES[4]],
      [LEAVES[3], PAIR_01, LEAVES[4]],
      [LEAVES[2], PAIR_01, LEAVES[4]],
      ['e34f4f36110b8c66c04ba750bc06005209eba746d1e4e962f9ef0b1b14bb0081'],
    ],
  },
};

describe('buildMerklePayroll', () => {
  it.each(Object.entries(CONTRACT))('matches the contract for %s recipients', async (count, { root, proofs }) => {
    const payroll = await buildMerklePayroll(payments.slice(0, Number(count)));
    expect(payroll.root).toBe(root);
    expect(payroll.claims.map(({ leaf }) => leaf)).toEqual(LEAVES.slice(0, Number(count)));
    expect(payroll.claims.map(({ proof }) => proof)).toEqual(proofs);
  });

  it('gives 1,000 recipients proofs that verify, and that fail for another amount', async () => {
    const many = Array.from({ length: 1_000 }, (_, i) => {
      const key = new Uint8Array(32);
      key.set([i >> 8, i & 255]);
      return { recipient: StrKey.encodeEd25519PublicKey(key as Buffer), amount: BigInt(i + 1) };
    });
    const { root, total_amount, claims } = await buildMerklePayroll(many);
    expect(total_amount).toBe('500500');
    expect(await Promise.all(claims.map((claim) => verifyClaim(root, claim)))).toEqual(claims.map(() => true));
    expect(await verifyClaim(root, { ...claims[7], amount: '9' })).toBe(false);
  });
});

describe('parsePayments', () => {
  it('reads rows, blank lines, spaces and a byte order mark', () => {
    expect(parsePayments(`\uFEFFrecipient, amount_raw\r\n${G1}, 5\r\n\r\n`)).toEqual([{ recipient: G1, amount: 5n }]);
  });

  it('reports every bad row with its line number', () => {
    const csv = ['recipient,amount_raw', 'nope,1', `${G1},4.5`, `${G1},0`, `${G1},9`, `${G1},09`, G1].join('\n');
    expect(() => parsePayments(csv)).toThrow(
      [
        'Line 2: "nope" is not a Stellar address',
        'Line 3: "4.5" is not a whole number of raw units',
        'Line 4: the amount must be from 1 to the i128 maximum',
        'Line 6: same recipient and amount as line 5, which can only be claimed once',
        'Line 7: expected 2 columns, found 1',
      ].join('\n'),
    );
  });

  it('refuses a file of whole-token amounts, an empty file and a total that overflows', () => {
    expect(() => parsePayments(`recipient,amount\n${G1},5`)).toThrow('The first line must be: recipient,amount_raw');
    expect(() => parsePayments('recipient,amount_raw\n')).toThrow('no payments');
    expect(() => parsePayments(`recipient,amount_raw\n${G1},${2n ** 127n - 1n}\n${G1},1`)).toThrow('total is larger');
  });
});

it('the runnable example ships the same code', () => {
  expect(fs.readFileSync('examples/merkle-payroll/merkle.ts', 'utf8')).toBe(fs.readFileSync('lib/merkle-payroll.ts', 'utf8'));
});
