/** Field names of the events OrbitContract publishes. The first topic is the event name. */
export const ORBIT_EVENTS: Record<string, { topics: string[]; data: string[] }> = {
  vault_created: {
    topics: ['user', 'merchant'],
    data: ['token', 'amount_per_interval', 'interval_seconds', 'trial_end_timestamp', 'setup_fee'],
  },
  trial_vault_created: {
    topics: ['user', 'merchant'],
    data: ['token', 'amount_per_interval', 'interval_seconds', 'trial_end_timestamp', 'setup_fee'],
  },
  funds_pulled: { topics: ['user', 'merchant'], data: ['amount_per_interval', 'timestamp'] },
  payment_status_updated: { topics: ['user', 'merchant'], data: ['payment_status', 'timestamp'] },
  metered_vault_created: {
    topics: ['user', 'merchant'],
    data: ['token', 'max_amount_per_interval', 'interval_seconds'],
  },
  elasticity_configured: { topics: ['user', 'merchant'], data: ['overdraft_percentage'] },
  metered_funds_pulled: { topics: ['user', 'merchant'], data: ['amount', 'epoch_spent', 'max_amount_per_interval'] },
  batch_disbursed: { topics: ['sender'], data: ['token', 'recipient_count', 'total_amount'] },
  vault_cancelled: { topics: ['user', 'merchant'], data: [] },
  vault_paused: { topics: ['user', 'merchant'], data: [] },
  vault_resumed: { topics: ['user', 'merchant'], data: [] },
  vault_terms_updated: { topics: ['user', 'merchant'], data: ['new_amount', 'new_interval_seconds'] },
  merchant_vault_cancelled: { topics: ['user', 'merchant'], data: [] },
  subscriber_refunded: { topics: ['merchant', 'user'], data: ['token', 'refund_amount'] },
  escrow_held: { topics: ['pull_id'], data: ['user', 'merchant', 'amount'] },
  esc_tout: { topics: ['escrow_id', 'caller'], data: ['amount'] },
  payroll_summary: { topics: ['sender', 'proposal_id'], data: ['tokens', 'volumes', 'recipient_count', 'ledger'] },
  payroll_proposed: {
    topics: ['sender', 'proposal_id'],
    data: ['token', 'required_approvals', 'approver_count', 'total_amount'],
  },
  payroll_approved: { topics: ['approver', 'proposal_id'], data: ['approvals', 'required_approvals'] },
  payroll_executed: { topics: ['sender', 'proposal_id'], data: ['token', 'recipient_count', 'total_amount'] },
  batch_disbursed_multisig: { topics: ['sender', 'proposal_id'], data: ['token', 'recipient_count', 'total_amount'] },
  payroll_escrow_created: {
    topics: ['sender', 'payroll_id'],
    data: ['recipient', 'token', 'amount', 'expiration_timestamp'],
  },
  payroll_escrow_claimed: { topics: ['recipient', 'payroll_id'], data: ['token', 'amount'] },
  payroll_escrow_reclaimed: { topics: ['sender', 'payroll_id'], data: ['token', 'unclaimed'] },
  payroll_batch_cancelled: { topics: ['sender', 'payroll_id'], data: ['token', 'unclaimed'] },
  merkle_payroll_created: {
    topics: ['sender', 'claim_id'],
    data: ['token', 'merkle_root', 'total_amount', 'expiration_timestamp'],
  },
  merkle_payroll_claimed: { topics: ['recipient', 'claim_id'], data: ['token', 'amount'] },
  merkle_payroll_reclaimed: { topics: ['sender', 'claim_id'], data: ['token', 'unclaimed'] },
  stream_created: { topics: ['sender', 'recipient'], data: ['stream_id', 'deposit_amount', 'start_time', 'stop_time'] },
  milestone_escrow_created: { topics: ['escrow_id'], data: ['employer', 'contractor', 'arbiter', 'total_amount'] },
  milestone_approved: { topics: ['escrow_id', 'milestone_index'], data: ['contractor', 'amount'] },
  milestone_disputed: { topics: ['escrow_id', 'caller'], data: ['bond_amount'] },
  dispute_bond_settled: { topics: ['escrow_id', 'claimant'], data: ['amount', 'frivolous'] },
  milestone_dispute_resolved: { topics: ['escrow_id'], data: ['employer_split', 'contractor_split'] },
  mutual_escrow_settled: { topics: ['escrow_id'], data: ['employer_split', 'contractor_split'] },
  milestones_created: { topics: ['project_id'], data: ['merchant', 'contractor', 'total_amount'] },
  milestone_submitted: { topics: ['project_id'], data: ['stage_index'] },
  milestone_changes: { topics: ['project_id'], data: ['stage_index'] },
  milestone_released: { topics: ['project_id', 'stage_index'], data: ['contractor', 'amount'] },
  bounty_created: { topics: ['bounty_id'], data: ['creator', 'amount'] },
  bounty_committed: { topics: ['bounty_id'], data: ['claimant'] },
  bounty_claimed: { topics: ['bounty_id'], data: ['claimant', 'amount'] },
};

/** Events of the Stellar Asset Contract. The last topic is the asset. */
const TOKEN_EVENTS: Record<string, { topics: string[]; data: string[] }> = {
  transfer: { topics: ['from', 'to', 'asset'], data: ['amount'] },
  approve: { topics: ['from', 'spender', 'asset'], data: ['amount', 'live_until_ledger'] },
};

export interface NativeEvent {
  contractId: string;
  topics: unknown[];
  data: unknown;
}

export interface DecodedEvent {
  name: string;
  contractId: string;
  source: 'Orbit' | 'Token' | 'Other';
  fields: { name: string; value: string }[];
}

const show = (value: unknown): string =>
  value !== null && typeof value === 'object'
    ? JSON.stringify(value, (_key, inner) => (typeof inner === 'bigint' ? inner.toString() : inner))
    : String(value);

/** Names the topics and data of an event whose values are already converted to JavaScript. */
export function decodeEvent({ contractId, topics, data }: NativeEvent, orbitId: string): DecodedEvent {
  const [first, ...rest] = topics;
  const name = typeof first === 'string' ? first : 'unknown';
  const source = contractId === orbitId ? 'Orbit' : name in TOKEN_EVENTS ? 'Token' : 'Other';
  const schema = source === 'Orbit' ? ORBIT_EVENTS[name] : source === 'Token' ? TOKEN_EVENTS[name] : undefined;
  const values = Array.isArray(data) ? data : data === null || data === undefined ? [] : [data];
  return {
    name,
    contractId,
    source,
    fields: [
      ...rest.map((value, i) => ({ name: schema?.topics[i] ?? `topic ${i + 1}`, value: show(value) })),
      ...values.map((value, i) => ({ name: schema?.data[i] ?? `data ${i}`, value: show(value) })),
    ],
  };
}
