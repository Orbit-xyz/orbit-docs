export type ErrorSource = 'OrbitContractError' | 'DelegatedAuthError' | 'Stellar Asset Contract';

export interface ContractErrorEntry {
  code: number;
  name: string;
  source: ErrorSource;
  meaning: string;
  fix: string;
}

export interface DecodedError {
  /** `code`: matched entries. `unknown-code`: no entry. `panic`, `missing-function`: host errors. */
  kind: 'code' | 'unknown-code' | 'panic' | 'missing-function' | 'unrecognised';
  code?: number;
  entries: ContractErrorEntry[];
}

const orbit = (code: number, name: string, meaning: string, fix: string): ContractErrorEntry => ({
  code,
  name,
  source: 'OrbitContractError',
  meaning,
  fix,
});
const delegated = (code: number, name: string, meaning: string, fix: string): ContractErrorEntry => ({
  code,
  name,
  source: 'DelegatedAuthError',
  meaning,
  fix,
});
const token = (code: number, name: string, meaning: string, fix: string): ContractErrorEntry => ({
  code,
  name,
  source: 'Stellar Asset Contract',
  meaning,
  fix,
});

/** Orbit codes are checked against data/orbit-contract-errors.json in the tests. */
export const CONTRACT_ERRORS: ContractErrorEntry[] = [
  orbit(300, 'InvalidMerkleProof', 'The Merkle proof does not match the stored root.', 'Rebuild the proof from the same list that produced the root, with the exact address and raw amount.'),
  orbit(301, 'AlreadyClaimed', 'This leaf or reward was already claimed.', 'Nothing to do. Do not retry the claim.'),
  orbit(302, 'MissingMerkleRoot', 'No Merkle root has been set yet.', 'Set the root before anyone claims.'),
  orbit(303, 'InvalidRewardAmount', 'The reward amount is not valid.', 'Pass an amount greater than zero, in raw token units.'),
  orbit(304, 'UnauthorizedRootUpdate', 'The caller is not the reward admin.', 'Sign with the reward admin account.'),
  orbit(305, 'InvalidMerkleRoot', 'The submitted Merkle root is not valid.', 'Submit the root of a real tree. A root of all zeros is rejected.'),
  orbit(306, 'VaultExpired', 'The vault is past its `expiration_ledger`.', 'The subscriber creates a new vault with a later expiration.'),
  orbit(307, 'LifetimeCapExceeded', 'The pull would go over `lifetime_cap_amount`.', 'Stop pulling. The subscriber can create a vault with a higher cap.'),
  orbit(308, 'InvalidVaultLimit', 'The expiration ledger or lifetime cap is not valid.', 'Use a future expiration ledger, or 0 for none. Use a cap above zero that covers what was already pulled, or -1 for none.'),
  orbit(309, 'EmergencyPaused', 'The protocol is paused, so calls that move funds are disabled.', 'Wait until the protocol admin lifts the pause, then retry.'),
  orbit(310, 'RateLimitExceeded', "The pull would breach the vault's rolling-window cap.", 'Wait for the window to move on, or pull a smaller amount.'),
  orbit(311, 'InvalidRateLimit', 'The rate-limit window or ceiling is not valid.', 'Pass a positive window and a positive ceiling.'),
  orbit(312, 'InvalidFeeConfig', 'The protocol fee is above the 10% ceiling.', 'Use at most 1,000 basis points.'),
  orbit(313, 'UnauthorizedAdmin', 'The caller is not the protocol admin.', 'Sign with the protocol admin account.'),
  orbit(314, 'InvalidMilestoneEscrow', 'The milestones add up to more than the escrow, or the caller is not its employer or arbiter.', 'Keep the milestone total within the escrow amount, and sign with the right account.'),
  orbit(315, 'MilestoneAlreadyReleased', 'The milestone was already released, or the escrow is finalized.', 'Read the escrow state before calling again.'),
  orbit(316, 'MilestoneNotDisputed', 'Dispute resolution was attempted on an escrow that is not disputed.', 'Open a dispute first.'),
  orbit(317, 'InvalidDisputeSplit', 'The dispute split does not add up to the remaining balance.', 'Make both shares add up to exactly the remaining balance.'),
  orbit(318, 'VaultPaused', 'The vault is paused by the subscriber or frozen by the merchant.', 'Whoever paused the vault resumes it. Do not retry until then.'),
  orbit(319, 'RevenueSplitBpsMismatch', 'Revenue split basis points do not add up to exactly 10,000.', 'Adjust the shares until they total 10,000.'),
  orbit(320, 'InvalidRevenueSplit', 'The split list is empty or too long, has a zero share, or repeats a recipient.', 'Send each recipient once, with a share above zero.'),
  orbit(321, 'NotAShareholder', 'The address is not a registered shareholder in the revenue pool.', 'Claim with an address that is in the pool.'),
  orbit(322, 'InvalidBasketVault', 'The token and amount lists of a basket vault do not match.', 'Send one amount for each token.'),
  orbit(323, 'AdminNotConfigured', 'An admin-only function was called before a protocol admin was configured.', 'Configure the protocol admin first.'),
  orbit(324, 'YieldPositionOpen', 'The yield pool or token cannot change while funds are deployed.', 'Withdraw the deployed funds first.'),
  orbit(325, 'YieldPoolMisbehaved', 'The lending pool moved a different amount than requested, or returned nothing on a withdrawal.', 'Do not retry. Check the lending pool contract.'),
  orbit(326, 'NoIdleCapital', 'Deploying would use funds the contract owes to users.', 'Wait until the contract holds more than it owes, or lower the liquidity buffer.'),
  delegated(1, 'InvalidSignature', 'The subscriber is not an Ed25519 account, so it cannot have signed.', 'Use a `G...` account as the subscriber.'),
  delegated(2, 'InvalidNonce', "The nonce is not the subscriber's current nonce.", 'Read the current nonce and ask the subscriber to sign again.'),
  delegated(3, 'SignatureExpired', 'The current ledger is past `expiry_ledger`.', 'Ask the subscriber to sign again with a later expiry.'),
  delegated(4, 'InvalidAuthorization', '`amount` or `interval_ledgers` is not positive, or the interval overflows. A batch that is empty or too large returns it too.', 'Pass a positive amount and a realistic interval, and split large batches.'),
  token(2, 'OperationNotSupported', 'The token does not support this operation.', 'Check the token contract address.'),
  token(3, 'AlreadyInitialized', 'The token contract is already set up.', 'Nothing to do.'),
  token(4, 'Unauthorized', 'The account is not allowed to do this on the token.', 'Check which account signs the call.'),
  token(5, 'Authentication', 'The token could not verify the signature.', 'Sign with the account that owns the funds.'),
  token(6, 'AccountMissing', 'The account does not exist on this network.', 'Fund the account first. On testnet, use Friendbot.'),
  token(7, 'AccountIsNotClassic', 'The operation needs a classic `G...` account.', 'Use a `G...` address instead of a contract address.'),
  token(8, 'NegativeAmount', 'The amount is negative.', 'Pass a positive amount in raw token units.'),
  token(9, 'Allowance', "Orbit's allowance on the token is too low, expired or revoked.", 'The owner of the funds approves Orbit on the token again.'),
  token(10, 'Balance', 'The account paying does not hold enough of the token.', 'Fund the wallet, then retry.'),
  token(11, 'BalanceDeauthorized', 'The issuer has not authorized this account to hold the asset, or has frozen it.', "Contact the asset's issuer."),
  token(12, 'Overflow', 'The amount is too large for the balance it is added to.', 'Use a smaller amount.'),
  token(13, 'TrustlineMissing', 'The account has no trustline for the asset.', 'The account adds a trustline for the asset.'),
  token(14, 'InsufficientAccountReserve', 'The account does not hold enough XLM for its reserve.', 'Add XLM to the account.'),
  token(15, 'TooManyAccountSubentries', 'The account has reached its limit of trustlines and other entries.', 'Remove an entry the account does not need.'),
];

/** Reads `pub enum X { Name = 1, ... }` blocks marked `#[contracterror]` from Rust source. */
export function extractContractErrors(source: string): { enum: string; name: string; code: number }[] {
  return [...source.matchAll(/#\[contracterror\][\s\S]*?pub enum (\w+) \{([\s\S]*?)\n\}/g)].flatMap(([, name, body]) =>
    [...body.matchAll(/^\s*(\w+) = (\d+),/gm)].map(([, variant, code]) => ({
      enum: name,
      name: variant,
      code: Number(code),
    })),
  );
}

/** Explains a code such as `306`, or a message containing `Error(Contract, #306)`. */
export function decodeContractError(input: string): DecodedError | null {
  const text = input.trim();
  if (!text) return null;
  const match = text.match(/^#?(\d{1,10})$/) ?? text.match(/Error\(Contract,\s*#(\d{1,10})\)/);
  if (match) {
    const code = Number(match[1]);
    const entries = CONTRACT_ERRORS.filter((entry) => entry.code === code);
    return { kind: entries.length > 0 ? 'code' : 'unknown-code', code, entries };
  }
  if (/Error\(WasmVm,\s*InvalidAction\)|UnreachableCodeReached/.test(text)) return { kind: 'panic', entries: [] };
  if (/Error\(WasmVm,\s*MissingValue\)/.test(text)) return { kind: 'missing-function', entries: [] };

  const byName = CONTRACT_ERRORS.filter((entry) => entry.name.toLowerCase() === text.toLowerCase());
  if (byName.length > 0) return { kind: 'code', code: byName[0].code, entries: byName };
  return { kind: 'unrecognised', entries: [] };
}
