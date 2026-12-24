'use client';

import { useState } from 'react';
import { ToolCard, ToolField, toolInput, toolPanel, toolSecondaryButton } from '@/components/tool-card';
import { decodeContractError } from '@/lib/contract-errors';

const EXAMPLES = ['Error(Contract, #9)', '318', 'HostError: Error(WasmVm, InvalidAction)'];

/** Renders `code` spans in a plain string. */
function Text({ children }: { children: string }) {
  return children.split('`').map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));
}

export function ContractErrorDecoder() {
  const [input, setInput] = useState('');
  const decoded = decodeContractError(input);

  return (
    <ToolCard
      title="Error decoder"
      description="Paste an error message, a code or an error name. Nothing leaves your browser."
    >
      <ToolField id="ed-input" label="Error">
        <textarea
          id="ed-input"
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="HostError: Error(Contract, #306)"
          className={toolInput}
        />
      </ToolField>
      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map((example) => (
          <button key={example} type="button" onClick={() => setInput(example)} className={toolSecondaryButton}>
            {example}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="space-y-3">
        {decoded && decoded.entries.length > 1 && (
          <p className="text-xs text-fd-muted-foreground">
            More than one contract uses code {decoded.code}. Pick the one that matches the call you made.
          </p>
        )}
        {decoded?.entries.map((entry) => (
          <div key={entry.source} className={toolPanel}>
            <div className="mb-2 flex flex-wrap items-baseline gap-x-2">
              <span className="font-mono text-sm font-semibold">
                {entry.code} {entry.name}
              </span>
              <span className="text-fd-muted-foreground">{entry.source}</span>
            </div>
            <p>
              <Text>{entry.meaning}</Text>
            </p>
            <p className="mt-1">
              <strong>Fix: </strong>
              <Text>{entry.fix}</Text>
            </p>
          </div>
        ))}
        {decoded?.kind === 'unknown-code' && (
          <div className={toolPanel}>
            No Orbit or token error uses code {decoded.code}. It may come from another contract called in the same
            transaction.
          </div>
        )}
        {decoded?.kind === 'panic' && (
          <div className={toolPanel}>
            A check in the contract failed, and the deployed build does not say which one. For <code>pull_funds</code>,
            the usual causes are that the interval has not elapsed or that there is no vault. Compare your call with
            the <a className="underline" href="#panic-messages">panic messages</a>.
          </div>
        )}
        {decoded?.kind === 'missing-function' && (
          <div className={toolPanel}>
            The deployed contract does not have this function. Only <code>create_vault</code>, <code>pull_funds</code>{' '}
            and <code>batch_disburse</code> are on the testnet deployment today.
          </div>
        )}
        {decoded?.kind === 'unrecognised' && (
          <div className={toolPanel}>
            No error code found. Look for <code>Error(Contract, #…)</code> or <code>Error(WasmVm, …)</code> in the
            message.
          </div>
        )}
      </div>
    </ToolCard>
  );
}
