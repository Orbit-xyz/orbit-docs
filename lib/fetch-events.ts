import { Address, rpc, scValToNative } from '@stellar/stellar-sdk';
import { type DecodedEvent, decodeEvent } from './orbit-events.ts';
import { STELLAR_TESTNET_CONTRACT_ID, STELLAR_TESTNET_RPC_URL } from './orbit-utils.ts';

/** Loads a testnet transaction and names the events its contracts published. */
export async function fetchTransactionEvents(hash: string): Promise<DecodedEvent[]> {
  const result = await new rpc.Server(STELLAR_TESTNET_RPC_URL).getTransaction(hash);
  if (result.status === 'NOT_FOUND') {
    throw new Error('Not found. Testnet keeps transactions for about 7 days, and this tool reads testnet only.');
  }
  if (result.status === 'FAILED') throw new Error('This transaction failed, so it published no events.');
  return result.events.contractEventsXdr.flat().map((event) => {
    const body = event.body.value;
    return decodeEvent(
      {
        contractId: event.contractId ? Address.contract(event.contractId.value).toString() : '',
        topics: body.topics.map((topic) => scValToNative(topic)),
        data: scValToNative(body.data),
      },
      STELLAR_TESTNET_CONTRACT_ID,
    );
  });
}
