import { describe, expect, it } from 'vitest';
import {
  type ContractAbi,
  buildCoverageReport,
  formatSignature,
  parseContractPage,
  parseRustSignatures,
  renderMarkdown,
  rustTypeToAbi,
} from './contract-coverage';

const abi: ContractAbi = {
  functions: [
    {
      name: 'pay',
      mutating: true,
      inputs: [
        { name: 'from', type: 'address' },
        { name: 'amount', type: 'i128' },
      ],
      output: null,
    },
    { name: 'get_admin', mutating: false, inputs: [], output: { type: 'option<address>' } },
  ],
};

function page(file: string, entrypoints: string[], rust: string) {
  const list = entrypoints.map((name) => `  - ${name}\n`).join('');
  return parseContractPage(file, `---\ntitle: T\nentrypoints:\n${list}---\n\n\`\`\`rust\n${rust}\n\`\`\`\n`);
}

const PAY = 'pub fn pay(env: Env, from: Address, amount: i128)';

describe('rustTypeToAbi', () => {
  it.each([
    ['Address', 'address'],
    ['i128', 'i128'],
    ['VaultData', 'VaultData'],
    ['BytesN<32>', 'bytes<32>'],
    ['Vec<Option<VaultData>>', 'vec<option<VaultData>>'],
    ['Vec<(Address, u32)>', 'vec<tuple<address,u32>>'],
    ['Result<u32, SomeError>', 'u32'],
    ['Result<(), SomeError>', null],
  ])('converts %s', (rust, expected) => {
    expect(rustTypeToAbi(rust)).toBe(expected);
  });
});

describe('parseRustSignatures', () => {
  it('reads multi-line signatures, trailing commas, comments and return types', () => {
    const source = `
pub fn a(
    env: Env,
    pairs: Vec<(Address, u32)>, // who, and how much
) -> Option<Address>

pub fn b(_env: Env)
pub fn c(env: Env) -> bool {
    true
}`;
    expect(parseRustSignatures(source).map(formatSignature)).toEqual([
      'a(pairs: vec<tuple<address,u32>>) -> option<address>',
      'b()',
      'c() -> bool',
    ]);
  });
});

describe('buildCoverageReport', () => {
  it('counts documented entrypoints without failing on missing ones', () => {
    const report = buildCoverageReport(abi, [page('pay.mdx', ['pay'], PAY)]);
    expect(report).toMatchObject({ total: 2, documented: 1, percent: 50, errors: [] });
    expect(report.entrypoints.map(({ name, route }) => [name, route])).toEqual([
      ['get_admin', null],
      ['pay', '/contracts/pay'],
    ]);
  });

  it.each([
    ['a changed type', 'pub fn pay(env: Env, from: Address, amount: u64)'],
    ['a renamed argument', 'pub fn pay(env: Env, sender: Address, amount: i128)'],
    ['a missing argument', 'pub fn pay(env: Env, from: Address)'],
    ['a new return value', `${PAY} -> bool`],
  ])('reports %s', (_label, rust) => {
    const { errors } = buildCoverageReport(abi, [page('pay.mdx', ['pay'], rust)]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('signature of `pay` is out of date');
  });

  it('reports a function removed from the ABI once', () => {
    const { errors } = buildCoverageReport(abi, [page('old.mdx', ['old'], 'pub fn old(env: Env)')]);
    expect(errors).toEqual(['old.mdx: documents `old`, which is not in the contract ABI']);
  });

  it('reports frontmatter and code blocks that disagree', () => {
    const { errors } = buildCoverageReport(abi, [
      page('a.mdx', ['pay'], ''),
      page('b.mdx', [], 'pub fn get_admin(env: Env) -> Option<Address>'),
    ]);
    expect(errors).toEqual([
      'a.mdx: has no Rust signature block for `pay`',
      // `entrypoints:` with no items is null, not a list.
      'b.mdx: `entrypoints` must be a list of function names',
      'b.mdx: shows `get_admin` but does not list it in `entrypoints`',
    ]);
  });

  it('reports an entrypoint documented by two pages', () => {
    const { errors, documented } = buildCoverageReport(abi, [
      page('a.mdx', ['pay'], PAY),
      page('b.mdx', ['pay'], PAY),
    ]);
    expect(errors).toEqual(['b.mdx: `pay` is already documented by a.mdx']);
    expect(documented).toBe(1);
  });
});

describe('renderMarkdown', () => {
  it('summarises coverage, drift and missing entrypoints', () => {
    const report = buildCoverageReport(abi, [page('pay.mdx', ['pay'], PAY)]);
    const markdown = renderMarkdown(report, { repository: 'o/r', commit: 'abcdef1234', abiPath: 'abi.json' });
    expect(markdown).toContain('**1 of 2** entrypoints documented (50%), checked against o/r@abcdef1.');
    expect(markdown).toContain('No drift');
    expect(markdown).toContain('- `get_admin() -> option<address>`');
  });
});
