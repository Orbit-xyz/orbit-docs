import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import upstream from '../data/orbit-contract-errors.json';
import { CONTRACT_ERRORS, decodeContractError, extractContractErrors } from './contract-errors';

describe('error list', () => {
  it('matches the codes in the contract source', () => {
    const ours = CONTRACT_ERRORS.filter((entry) => entry.source !== 'Stellar Asset Contract');
    expect(ours.map(({ source, name, code }) => ({ enum: source, name, code }))).toEqual(upstream);
  });

  it('has every contract code in the tables of the errors page', () => {
    const page = fs.readFileSync('content/docs/contracts/errors.mdx', 'utf8');
    const missing = upstream.filter(({ code, name }) => !page.includes(`| \`${code}\` | \`${name}\` |`));
    expect(missing).toEqual([]);
  });

  it('reads error enums from Rust and ignores other enums', () => {
    const source = `
#[contracterror]
#[repr(u32)]
pub enum MyError {
    /// Text with = 9, inside.
    First = 1,
    Second = 20,
}

pub enum Other {
    Third = 3,
}
`;
    expect(extractContractErrors(source)).toEqual([
      { enum: 'MyError', name: 'First', code: 1 },
      { enum: 'MyError', name: 'Second', code: 20 },
    ]);
  });
});

describe('decodeContractError', () => {
  it.each(['306', '#306', 'HostError: Error(Contract, #306)\nEvent log', 'vaultexpired'])('finds VaultExpired in %j', (input) => {
    expect(decodeContractError(input)).toMatchObject({ kind: 'code', code: 306, entries: [{ name: 'VaultExpired' }] });
  });

  it('returns every contract that uses an ambiguous code', () => {
    expect(decodeContractError('Error(Contract, #4)')?.entries.map((entry) => entry.source)).toEqual([
      'DelegatedAuthError',
      'Stellar Asset Contract',
    ]);
  });

  it('explains host errors and unknown input', () => {
    expect(decodeContractError('HostError: Error(WasmVm, InvalidAction)')?.kind).toBe('panic');
    expect(decodeContractError('HostError: Error(WasmVm, MissingValue)')?.kind).toBe('missing-function');
    expect(decodeContractError('Error(Contract, #999)')).toEqual({ kind: 'unknown-code', code: 999, entries: [] });
    expect(decodeContractError('it broke')?.kind).toBe('unrecognised');
    expect(decodeContractError('  ')).toBeNull();
  });
});
