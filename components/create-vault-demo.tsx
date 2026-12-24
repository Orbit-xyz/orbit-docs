'use client';

import { useState } from 'react';
import { ToolCard, ToolError, ToolField, toolButton, toolInput, toolPanel, toolSecondaryButton } from '@/components/tool-card';
import { STELLAR_TESTNET_PASSPHRASE, isValidStellarPublicKey, parseTokenUnits } from '@/lib/orbit-utils';

export function CreateVaultDemo() {
  const [address, setAddress] = useState('');
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('29');
  const [days, setDays] = useState('30');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [hash, setHash] = useState('');

  async function run(label: string, action: () => Promise<void>) {
    setBusy(label);
    setError('');
    try {
      await action();
    } catch (err) {
      setError((err as Error).message || 'Something went wrong.');
    } finally {
      setBusy('');
    }
  }

  const connect = () =>
    run('Connecting...', async () => {
      const freighter = await import('@stellar/freighter-api');
      if (!(await freighter.isConnected()).isConnected) {
        throw new Error('Freighter was not found. Install it from freighter.app, then reload this page.');
      }
      const access = await freighter.requestAccess();
      if (access.error || !access.address) throw new Error('Freighter did not share an address.');
      const network = await freighter.getNetworkDetails();
      if (network.networkPassphrase !== STELLAR_TESTNET_PASSPHRASE) {
        throw new Error('Freighter is on another network. Switch it to Testnet, then connect again.');
      }
      setAddress(access.address);
    });

  const fillRandomMerchant = () =>
    run('', async () => {
      const { Keypair } = await import('@stellar/stellar-sdk');
      setMerchant(Keypair.random().publicKey());
    });

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    setHash('');
    return run('Waiting for Freighter and the network...', async () => {
      if (!isValidStellarPublicKey(merchant)) throw new Error('Merchant must be a valid Stellar public key (G...).');
      if (!/^[1-9]\d{0,4}$/.test(days)) throw new Error('Interval must be a whole number of days, at least 1.');
      const raw = parseTokenUnits(amount);
      if (raw <= 0n) throw new Error('Amount must be greater than zero.');

      const [{ createVaultWithWallet }, freighter] = await Promise.all([
        import('@/lib/vault-transactions'),
        import('@stellar/freighter-api'),
      ]);
      const terms = { merchant: merchant.trim(), amount: raw, intervalSeconds: BigInt(days) * 86_400n };
      setHash(
        await createVaultWithWallet(address, terms, async (xdr) => {
          const signed = await freighter.signTransaction(xdr, {
            networkPassphrase: STELLAR_TESTNET_PASSPHRASE,
            address,
          });
          if (signed.error || !signed.signedTxXdr) throw new Error('The transaction was not signed.');
          return signed.signedTxXdr;
        }),
      );
    });
  };

  return (
    <ToolCard
      title="Try create_vault on testnet"
      description="Signs with your Freighter wallet and creates a real vault on testnet, billed in test XLM. It does not approve an allowance, so on its own it lets nobody pull tokens."
    >
      {address ? (
        <form onSubmit={create} className="space-y-3">
          <p className="text-xs break-all text-fd-muted-foreground">Connected as {address}</p>
          <ToolField id="cv-merchant" label="Merchant address">
            <input id="cv-merchant" value={merchant} onChange={(e) => setMerchant(e.target.value)} className={toolInput} />
          </ToolField>
          <button type="button" onClick={fillRandomMerchant} className={toolSecondaryButton}>
            Use a random merchant
          </button>
          <div className="grid gap-3 sm:grid-cols-2">
            <ToolField id="cv-amount" label="Amount per interval (XLM)">
              <input id="cv-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={toolInput} />
            </ToolField>
            <ToolField id="cv-days" label="Interval (days)">
              <input id="cv-days" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} className={toolInput} />
            </ToolField>
          </div>
          <button type="submit" disabled={busy !== ''} className={toolButton}>
            {busy || 'Create vault'}
          </button>
        </form>
      ) : (
        <button type="button" onClick={connect} disabled={busy !== ''} className={toolButton}>
          {busy || 'Connect Freighter'}
        </button>
      )}

      <div aria-live="polite" className="space-y-3">
        {error && <ToolError>{error}</ToolError>}
        {hash && (
          <div className={toolPanel}>
            <strong>Vault created.</strong> Transaction{' '}
            <a
              className="break-all underline"
              href={`https://stellar.expert/explorer/testnet/tx/${hash}`}
              target="_blank"
              rel="noreferrer"
            >
              {hash}
            </a>
          </div>
        )}
      </div>
    </ToolCard>
  );
}
