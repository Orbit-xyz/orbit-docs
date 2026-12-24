import { StrKey } from '@stellar/stellar-sdk';

export interface Split {
  recipient: string;
  /** Raw token units. Stellar assets have 7 decimals. */
  amount: bigint;
}

function parseAmount(text: string): bigint {
  const match = text.match(/^(\d+)(?:\.(\d{1,7}))?$/);
  if (!match) throw new Error(`"${text}" is not an amount with at most 7 decimals`);
  const amount = BigInt(match[1]) * 10_000_000n + BigInt((match[2] ?? '').padEnd(7, '0'));
  if (amount <= 0n) throw new Error('the amount must be greater than zero');
  return amount;
}

/** Reads `recipient,amount` rows. Reports every bad row at once, with its line number. */
export function parsePayroll(csv: string): Split[] {
  const [header, ...lines] = csv.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (header.replace(/\s/g, '').toLowerCase() !== 'recipient,amount') {
    throw new Error('The first line must be: recipient,amount');
  }

  const problems: string[] = [];
  const splits: Split[] = [];
  const seen = new Set<string>();
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    try {
      const cells = line.split(',').map((cell) => cell.trim());
      if (cells.length !== 2) throw new Error(`expected 2 columns, found ${cells.length}`);
      const [recipient, amount] = cells;
      if (!StrKey.isValidEd25519PublicKey(recipient) && !StrKey.isValidContract(recipient)) {
        throw new Error(`"${recipient}" is not a Stellar address`);
      }
      if (seen.has(recipient)) throw new Error('this recipient is already in the file');
      splits.push({ recipient, amount: parseAmount(amount) });
      seen.add(recipient);
    } catch (error) {
      problems.push(`Line ${i + 2}: ${(error as Error).message}`);
    }
  });

  if (problems.length > 0) throw new Error(problems.join('\n'));
  if (splits.length === 0) throw new Error('The file has no payments');
  return splits;
}

export const total = (splits: Split[]) => splits.reduce((sum, { amount }) => sum + amount, 0n);

export function formatUnits(raw: bigint): string {
  const fraction = (raw % 10_000_000n).toString().padStart(7, '0').replace(/0+$/, '');
  return `${raw / 10_000_000n}${fraction && `.${fraction}`}`;
}
