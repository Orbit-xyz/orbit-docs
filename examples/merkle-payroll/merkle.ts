import { Address, StrKey } from '@stellar/stellar-sdk';

export interface Payment {
  recipient: string;
  /** Raw token units. */
  amount: bigint;
}

export interface MerkleClaim {
  recipient: string;
  /** Raw token units, as a string because JSON numbers lose precision. */
  amount: string;
  leaf: string;
  /** Sibling hashes from the leaf up to the root. */
  proof: string[];
}

export interface MerklePayroll {
  root: string;
  total_amount: string;
  claims: MerkleClaim[];
}

const HEADER = 'recipient,amount_raw';
const I128_MAX = 2n ** 127n - 1n;

/** Reads `recipient,amount_raw` rows. Reports every bad row at once, with its line number. */
export function parsePayments(csv: string): Payment[] {
  const [header, ...lines] = csv.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (header.replace(/\s/g, '').toLowerCase() !== HEADER) {
    throw new Error(`The first line must be: ${HEADER}`);
  }

  const problems: string[] = [];
  const payments: Payment[] = [];
  const seen = new Map<string, number>();
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    const lineNumber = i + 2;
    const fail = (message: string) => problems.push(`Line ${lineNumber}: ${message}`);

    const cells = line.split(',').map((cell) => cell.trim());
    if (cells.length !== 2) return fail(`expected 2 columns, found ${cells.length}`);
    const [recipient, text] = cells;
    if (!StrKey.isValidEd25519PublicKey(recipient) && !StrKey.isValidContract(recipient)) {
      return fail(`"${recipient}" is not a Stellar address`);
    }
    if (!/^\d+$/.test(text)) return fail(`"${text}" is not a whole number of raw units`);
    const amount = BigInt(text);
    if (amount <= 0n || amount > I128_MAX) return fail('the amount must be from 1 to the i128 maximum');
    // The contract marks a claim by its leaf, so a second identical row could never be paid.
    const earlier = seen.get(`${recipient},${amount}`);
    if (earlier) return fail(`same recipient and amount as line ${earlier}, which can only be claimed once`);
    seen.set(`${recipient},${amount}`, lineNumber);
    payments.push({ recipient, amount });
  });

  if (problems.length > 0) throw new Error(problems.join('\n'));
  if (payments.length === 0) throw new Error('The file has no payments');
  if (totalOf(payments) > I128_MAX) throw new Error('The total is larger than the i128 maximum');
  return payments;
}

const totalOf = (payments: Payment[]) => payments.reduce((sum, { amount }) => sum + amount, 0n);

const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

async function sha256(...parts: Uint8Array[]): Promise<Uint8Array> {
  const data = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    data.set(part, offset);
    offset += part.length;
  }
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data));
}

/** `merkle_leaf` in the contract: SHA-256 of the address XDR, then the amount as 16 big-endian bytes. */
function hashLeaf({ recipient, amount }: Payment): Promise<Uint8Array> {
  const amountBytes = Uint8Array.from(amount.toString(16).padStart(32, '0').match(/../g)!, (byte) => parseInt(byte, 16));
  return sha256(new Address(recipient).toScVal().toXDR(), amountBytes);
}

/** `merkle_hash_pair` in the contract: the smaller hash goes first. */
function hashPair(a: Uint8Array, b: Uint8Array): Promise<Uint8Array> {
  return hex(a) <= hex(b) ? sha256(a, b) : sha256(b, a);
}

/** Builds the root and one proof per payment. A node without a sibling moves up unchanged. */
export async function buildMerklePayroll(payments: Payment[]): Promise<MerklePayroll> {
  if (payments.length === 0) throw new Error('There are no payments');
  const layers = [await Promise.all(payments.map(hashLeaf))];
  while (layers[layers.length - 1].length > 1) {
    const layer = layers[layers.length - 1];
    const next: Promise<Uint8Array>[] = [];
    for (let i = 0; i < layer.length; i += 2) {
      next.push(i + 1 < layer.length ? hashPair(layer[i], layer[i + 1]) : Promise.resolve(layer[i]));
    }
    layers.push(await Promise.all(next));
  }

  return {
    root: hex(layers[layers.length - 1][0]),
    total_amount: totalOf(payments).toString(),
    claims: payments.map(({ recipient, amount }, index) => ({
      recipient,
      amount: amount.toString(),
      leaf: hex(layers[0][index]),
      proof: layers.slice(0, -1).flatMap((layer, depth) => {
        const sibling = layer[(index >> depth) ^ 1];
        return sibling ? [hex(sibling)] : [];
      }),
    })),
  };
}

/** Repeats the check that `claim_merkle_payroll` makes. */
export async function verifyClaim(root: string, claim: Pick<MerkleClaim, 'recipient' | 'amount' | 'proof'>): Promise<boolean> {
  let computed = await hashLeaf({ recipient: claim.recipient, amount: BigInt(claim.amount) });
  for (const sibling of claim.proof) {
    computed = await hashPair(computed, Uint8Array.from(sibling.match(/../g) ?? [], (byte) => parseInt(byte, 16)));
  }
  return hex(computed) === root;
}
