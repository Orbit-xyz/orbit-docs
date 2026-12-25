'use client';

import { getNetworkDetails, isConnected, requestAccess, signTransaction } from '@stellar/freighter-api';
import { Networks } from '@stellar/stellar-sdk';
import { useRef, useState } from 'react';
import { NATIVE_TOKEN, type Plan, type Subscription, createVault, proveWallet, recordSubscription } from '../lib/subscribe.ts';

const TOKEN = process.env.NEXT_PUBLIC_TOKEN_CONTRACT_ID || NATIVE_TOKEN;

async function connectFreighter(): Promise<string> {
  if (!(await isConnected()).isConnected) throw new Error('Install the Freighter wallet to subscribe.');
  const { address, error } = await requestAccess();
  if (error) throw new Error(error.message);
  if ((await getNetworkDetails()).networkPassphrase !== Networks.TESTNET) {
    throw new Error('Switch Freighter to Testnet and try again.');
  }
  return address;
}

export function Checkout({ apiUrl, plan }: { apiUrl: string; plan: Plan }) {
  const [step, setStep] = useState('');
  const [error, setError] = useState('');
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  // Kept between attempts, so a retry records the vault that exists instead of creating it again.
  const vault = useRef<{ wallet: string; vaultTxHash: string; idempotencyKey: string } | null>(null);

  async function subscribe() {
    setError('');
    try {
      setStep('Connecting your wallet...');
      const wallet = await connectFreighter();
      const sign = async (transactionXdr: string) => {
        const { signedTxXdr, error } = await signTransaction(transactionXdr, { networkPassphrase: Networks.TESTNET, address: wallet });
        if (error) throw new Error(error.message);
        return signedTxXdr;
      };

      setStep('Sign to prove this is your wallet...');
      let proof = await proveWallet(apiUrl, plan.id, wallet, sign);

      if (vault.current?.wallet !== wallet) {
        setStep('Sign the approval, then the billing terms...');
        const vaultTxHash = await createVault(plan, TOKEN, wallet, sign);
        vault.current = { wallet, vaultTxHash, idempotencyKey: crypto.randomUUID() };
      }

      setStep('Recording your subscription...');
      const request = { planId: plan.id, ...vault.current };
      try {
        setSubscription(await recordSubscription(apiUrl, request, proof));
      } catch (error) {
        // The proof lasts 15 minutes and works once. Sign a new one if it ran out.
        if ((error as { status?: number }).status !== 401) throw error;
        proof = await proveWallet(apiUrl, plan.id, wallet, sign);
        setSubscription(await recordSubscription(apiUrl, request, proof));
      }
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setStep('');
    }
  }

  if (subscription) {
    return (
      <p role="status">
        {subscription.status === 'active'
          ? 'You are subscribed.'
          : 'Your subscription is saved. It starts once Orbit confirms the vault on the ledger.'}
      </p>
    );
  }
  return (
    <>
      <button type="button" onClick={subscribe} disabled={step !== ''}>
        {step || 'Subscribe with Freighter'}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
