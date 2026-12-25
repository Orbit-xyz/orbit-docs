'use client';

import { useState } from 'react';
import { ToolCard, ToolError, ToolField, toolButton, toolInput, toolPanel, toolSecondaryButton } from '@/components/tool-card';
import type { MerklePayroll } from '@/lib/merkle-payroll';

const SAMPLE = `recipient,amount_raw
GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5,425000000
GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7,350000000
CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC,180000000`;

export function MerkleProofGenerator() {
  const [csv, setCsv] = useState(SAMPLE);
  const [payroll, setPayroll] = useState<MerklePayroll | null>(null);
  const [error, setError] = useState('');

  function change(value: string) {
    setCsv(value);
    setPayroll(null);
    setError('');
  }

  async function build(e: React.FormEvent) {
    e.preventDefault();
    setPayroll(null);
    setError('');
    try {
      const { buildMerklePayroll, parsePayments } = await import('@/lib/merkle-payroll');
      setPayroll(await buildMerklePayroll(parsePayments(csv)));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(payroll, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'merkle-payroll.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <ToolCard
      title="Merkle proof generator"
      description="Turns a payroll CSV into a root and one proof per recipient. It runs in your browser: the list is never sent or stored."
    >
      <form onSubmit={build} className="space-y-3">
        <ToolField id="mp-csv" label="CSV: recipient, amount in raw units (1 USDC = 10000000)">
          <textarea id="mp-csv" rows={6} spellCheck={false} value={csv} onChange={(e) => change(e.target.value)} className={toolInput} />
        </ToolField>
        <ToolField id="mp-file" label="Or open a CSV file">
          <input
            id="mp-file"
            type="file"
            accept=".csv,text/csv"
            className="w-full text-xs text-fd-foreground"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) change(await file.text());
            }}
          />
        </ToolField>
        <button type="submit" className={toolButton}>
          Build proofs
        </button>
      </form>
      {error && (
        <ToolError>
          <span className="whitespace-pre-line">{error}</span>
        </ToolError>
      )}
      <div aria-live="polite">
        {payroll && (
          <div className={`${toolPanel} space-y-2`}>
            <p>
              <strong>Root:</strong> <code className="break-all">{payroll.root}</code>
            </p>
            <p>
              <strong>Total:</strong> {payroll.total_amount} raw units to {payroll.claims.length}{' '}
              {payroll.claims.length === 1 ? 'claim' : 'claims'}
            </p>
            <button type="button" onClick={download} className={toolSecondaryButton}>
              Download proofs (JSON)
            </button>
          </div>
        )}
      </div>
    </ToolCard>
  );
}
