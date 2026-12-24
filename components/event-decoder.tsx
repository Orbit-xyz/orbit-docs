'use client';

import { useState } from 'react';
import { ToolCard, ToolError, ToolField, toolButton, toolInput, toolPanel, toolSecondaryButton } from '@/components/tool-card';
import { type DecodedEvent, decodeEvent } from '@/lib/orbit-events';
import { STELLAR_TESTNET_CONTRACT_ID } from '@/lib/orbit-utils';

const TOKEN = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';
const USER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
const MERCHANT = 'GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ';

const SAMPLE = [
  { contractId: TOKEN, topics: ['transfer', USER, MERCHANT, 'native'], data: 290_000_000n },
  { contractId: STELLAR_TESTNET_CONTRACT_ID, topics: ['funds_pulled', USER, MERCHANT], data: [290_000_000n, 1_797_500_000n] },
].map((event) => decodeEvent(event, STELLAR_TESTNET_CONTRACT_ID));

export function EventDecoder() {
  const [hash, setHash] = useState('');
  const [events, setEvents] = useState<DecodedEvent[] | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function decode(e: React.FormEvent) {
    e.preventDefault();
    setEvents(null);
    setIsSample(false);
    setError('');
    if (!/^[0-9a-f]{64}$/i.test(hash.trim())) {
      setError('A transaction hash is 64 hexadecimal characters.');
      return;
    }
    setLoading(true);
    try {
      const { fetchTransactionEvents } = await import('@/lib/fetch-events');
      setEvents(await fetchTransactionEvents(hash.trim().toLowerCase()));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ToolCard
      title="Event decoder"
      description="Reads a testnet transaction and names the values in its events. The testnet deployment publishes no Orbit events yet, so real transactions show the token's events only."
    >
      <form onSubmit={decode} className="space-y-3">
        <ToolField id="ev-hash" label="Transaction hash">
          <input id="ev-hash" value={hash} onChange={(e) => setHash(e.target.value)} className={toolInput} />
        </ToolField>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={loading} className={toolButton}>
            {loading ? 'Loading...' : 'Decode events'}
          </button>
          <button
            type="button"
            className={toolSecondaryButton}
            onClick={() => {
              setError('');
              setIsSample(true);
              setEvents(SAMPLE);
            }}
          >
            Show a sample pull
          </button>
        </div>
      </form>

      <div aria-live="polite" className="space-y-3">
        {error && <ToolError>{error}</ToolError>}
        {isSample && (
          <p className="text-xs text-fd-muted-foreground">
            Sample data, showing the events a pull publishes once the contract on <code>main</code> is deployed.
          </p>
        )}
        {events?.length === 0 && <div className={toolPanel}>This transaction published no contract events.</div>}
        {events?.map((event, i) => (
          <div key={i} className={toolPanel}>
            <div className="mb-2 flex flex-wrap items-baseline gap-x-2">
              <span className="font-mono text-sm font-semibold">{event.name}</span>
              <span className="text-fd-muted-foreground">{event.source} contract</span>
            </div>
            <dl className="space-y-1 font-mono">
              {event.fields.map((field, j) => (
                <div key={j} className="flex flex-wrap gap-x-2">
                  <dt className="text-fd-muted-foreground">{field.name}</dt>
                  <dd className="break-all">{field.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </ToolCard>
  );
}
