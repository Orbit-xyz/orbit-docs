import fs from 'node:fs';
import path from 'node:path';
import { load as loadYaml } from 'js-yaml';

export interface AbiFunction {
  name: string;
  mutating: boolean;
  inputs: { name: string; type: string }[];
  output: { type: string } | null;
}

export interface ContractAbi {
  functions: AbiFunction[];
}

export interface RustSignature {
  name: string;
  inputs: { name: string; type: string }[];
  output: string | null;
}

/** A page under `content/docs/contracts/` and what it claims to document. */
export interface ContractPage {
  /** File name, e.g. `create-vault.mdx`. */
  file: string;
  /** Docs route, e.g. `/contracts/create-vault`. */
  route: string;
  /** The `entrypoints` frontmatter list. */
  entrypoints: string[];
  /** Every `pub fn` found in the page's Rust code blocks. */
  signatures: RustSignature[];
  /** Problems found while reading the page itself. */
  errors: string[];
}

export interface EntrypointCoverage {
  name: string;
  mutating: boolean;
  signature: string;
  route: string | null;
}

export interface CoverageReport {
  total: number;
  documented: number;
  percent: number;
  /** Docs that contradict the ABI. These fail CI. */
  errors: string[];
  entrypoints: EntrypointCoverage[];
}

/** Split on commas that are not nested inside `<>` or `()`. */
function splitTopLevel(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of value) {
    if (char === '<' || char === '(') depth += 1;
    if (char === '>' || char === ')') depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

const PRIMITIVES: Record<string, string> = {
  Address: 'address',
  Bytes: 'bytes',
  String: 'string',
  Symbol: 'symbol',
};

/** Convert a Rust type, as written in contract source, to the ABI's spelling. */
export function rustTypeToAbi(rustType: string): string | null {
  const type = rustType.trim();
  if (type === '()') return null;

  const generic = type.match(/^(\w+)\s*<([\s\S]*)>$/);
  if (generic) {
    const [, name, inner] = generic;
    const args = splitTopLevel(inner);
    // The ABI records only the success type; error enums are not part of it.
    if (name === 'Result') return rustTypeToAbi(args[0]);
    const label = name === 'BytesN' ? 'bytes' : name.toLowerCase();
    return `${label}<${args.map(rustTypeToAbi).join(',')}>`;
  }
  if (type.startsWith('(') && type.endsWith(')')) {
    return `tuple<${splitTopLevel(type.slice(1, -1)).map(rustTypeToAbi).join(',')}>`;
  }
  return PRIMITIVES[type] ?? type;
}

/** Extract every `pub fn` signature from Rust source, dropping the `env` argument. */
export function parseRustSignatures(source: string): RustSignature[] {
  const code = source.replace(/\/\/.*$/gm, '');
  const signatures: RustSignature[] = [];

  for (const match of code.matchAll(/\bpub\s+fn\s+(\w+)\s*\(/g)) {
    const start = match.index + match[0].length;
    let end = start;
    for (let depth = 1; end < code.length; end += 1) {
      if (code[end] === '(') depth += 1;
      if (code[end] === ')') depth -= 1;
      if (depth === 0) break;
    }

    const inputs = splitTopLevel(code.slice(start, end))
      .map((param) => {
        const colon = param.indexOf(':');
        return { name: param.slice(0, colon).trim(), rust: param.slice(colon + 1).trim() };
      })
      .filter(({ rust }) => !/^&?\s*Env$/.test(rust))
      .map(({ name, rust }) => ({ name, type: rustTypeToAbi(rust) ?? '()' }));

    const returns = code.slice(end + 1).match(/^\s*->\s*([^{;]+?)\s*(?=[{;]|\bpub\b|\n\s*\n|$)/);
    signatures.push({
      name: match[1],
      inputs,
      output: returns ? rustTypeToAbi(returns[1]) : null,
    });
  }
  return signatures;
}

export function formatSignature({ name, inputs, output }: RustSignature): string {
  const params = inputs.map((input) => `${input.name}: ${input.type}`).join(', ');
  return `${name}(${params})${output ? ` -> ${output}` : ''}`;
}

/** Describe an ABI function in the same form as a parsed Rust signature. */
export function abiSignature(fn: AbiFunction): RustSignature {
  return { name: fn.name, inputs: fn.inputs, output: fn.output?.type ?? null };
}

/** Read one contract page's `entrypoints` frontmatter and Rust signatures. */
export function parseContractPage(file: string, content: string): ContractPage {
  const errors: string[] = [];
  let entrypoints: string[] = [];

  const frontmatter = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const data = frontmatter ? (loadYaml(frontmatter[1]) as Record<string, unknown> | null) : null;
  const declared = data?.entrypoints;
  if (Array.isArray(declared) && declared.every((name) => typeof name === 'string')) {
    entrypoints = declared;
  } else if (declared !== undefined) {
    errors.push(`${file}: \`entrypoints\` must be a list of function names`);
  }

  const rust = [...content.matchAll(/^[ \t]*```rust\b[^\n]*\n([\s\S]*?)^[ \t]*```/gm)];
  return {
    file,
    route: `/contracts/${file.replace(/\.mdx$/, '')}`,
    entrypoints,
    signatures: rust.flatMap((block) => parseRustSignatures(block[1])),
    errors,
  };
}

/** Compare contract pages with the ABI. */
export function buildCoverageReport(abi: ContractAbi, pages: ContractPage[]): CoverageReport {
  const errors: string[] = [];
  const functions = new Map(abi.functions.map((fn) => [fn.name, fn]));
  const documentedBy = new Map<string, ContractPage>();

  for (const page of pages) {
    errors.push(...page.errors);

    for (const name of page.entrypoints) {
      if (!functions.has(name)) {
        errors.push(`${page.file}: documents \`${name}\`, which is not in the contract ABI`);
        continue;
      }
      const other = documentedBy.get(name);
      if (other) {
        errors.push(`${page.file}: \`${name}\` is already documented by ${other.file}`);
        continue;
      }
      documentedBy.set(name, page);
      if (!page.signatures.some((signature) => signature.name === name)) {
        errors.push(`${page.file}: has no Rust signature block for \`${name}\``);
      }
    }

    for (const signature of page.signatures) {
      const fn = functions.get(signature.name);
      if (!fn) {
        // Already reported above when the name is also in the frontmatter.
        if (!page.entrypoints.includes(signature.name)) {
          errors.push(`${page.file}: shows \`${signature.name}\`, which is not in the contract ABI`);
        }
        continue;
      }
      if (!page.entrypoints.includes(signature.name)) {
        errors.push(`${page.file}: shows \`${signature.name}\` but does not list it in \`entrypoints\``);
      }
      const expected = formatSignature(abiSignature(fn));
      const actual = formatSignature(signature);
      if (actual !== expected) {
        errors.push(
          `${page.file}: signature of \`${signature.name}\` is out of date\n    docs: ${actual}\n    ABI:  ${expected}`,
        );
      }
    }
  }

  const entrypoints = abi.functions
    .map((fn) => ({
      name: fn.name,
      mutating: fn.mutating,
      signature: formatSignature(abiSignature(fn)),
      route: documentedBy.get(fn.name)?.route ?? null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const total = entrypoints.length;
  const documented = documentedBy.size;
  return {
    total,
    documented,
    // Rounded down so 100% always means complete.
    percent: total === 0 ? 0 : Math.floor((documented / total) * 100),
    errors,
    entrypoints,
  };
}

export interface UpstreamPin {
  repository: string;
  commit: string;
  abiPath: string;
}

/** Build the report for a checkout of this repository. */
export function loadCoverage(root: string = process.cwd()): {
  report: CoverageReport;
  upstream: UpstreamPin;
} {
  const readJson = (file: string) => JSON.parse(fs.readFileSync(path.join(root, 'data', file), 'utf8'));
  const pagesDir = path.join(root, 'content', 'docs', 'contracts');
  const pages = fs
    .readdirSync(pagesDir)
    .filter((file) => file.endsWith('.mdx'))
    .sort()
    .map((file) => parseContractPage(file, fs.readFileSync(path.join(pagesDir, file), 'utf8')));

  return {
    report: buildCoverageReport(readJson('orbit_soroban.abi.json') as ContractAbi, pages),
    upstream: readJson('orbit-upstream.json') as UpstreamPin,
  };
}

export function renderMarkdown(report: CoverageReport, upstream: UpstreamPin): string {
  const missing = report.entrypoints.filter((entry) => !entry.route);
  return [
    '# Contract coverage',
    '',
    `**${report.documented} of ${report.total}** entrypoints documented (${report.percent}%), checked against ${upstream.repository}@${upstream.commit.slice(0, 7)}.`,
    '',
    ...(report.errors.length
      ? ['## Drift', '', ...report.errors.map((error) => `- ${error}`), '']
      : ['No drift between the docs and the ABI.', '']),
    ...(missing.length
      ? ['## Not documented yet', '', ...missing.map((entry) => `- \`${entry.signature}\``), '']
      : []),
  ].join('\n');
}
