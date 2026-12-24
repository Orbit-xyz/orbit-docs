import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ORBIT_EVENTS, decodeEvent } from './orbit-events';

const ORBIT = 'CORBIT';

describe('decodeEvent', () => {
  it('names the topics and data of an Orbit event', () => {
    const event = { contractId: ORBIT, topics: ['funds_pulled', 'GUSER', 'GMERCHANT'], data: [290000000n, 5n] };
    expect(decodeEvent(event, ORBIT)).toEqual({
      name: 'funds_pulled',
      contractId: ORBIT,
      source: 'Orbit',
      fields: [
        { name: 'user', value: 'GUSER' },
        { name: 'merchant', value: 'GMERCHANT' },
        { name: 'amount_per_interval', value: '290000000' },
        { name: 'timestamp', value: '5' },
      ],
    });
  });

  it('handles single values, empty data, objects and unknown events', () => {
    const single = decodeEvent({ contractId: ORBIT, topics: ['elasticity_configured', 'G1', 'G2'], data: 10 }, ORBIT);
    expect(single.fields.at(-1)).toEqual({ name: 'overdraft_percentage', value: '10' });
    expect(decodeEvent({ contractId: ORBIT, topics: ['vault_paused', 'G1', 'G2'], data: null }, ORBIT).fields).toHaveLength(2);
    expect(decodeEvent({ contractId: 'CX', topics: ['transfer', 'a', 'b', 'native'], data: 1n }, ORBIT)).toMatchObject({
      source: 'Token',
      fields: [{ name: 'from' }, { name: 'to' }, { name: 'asset' }, { name: 'amount', value: '1' }],
    });
    expect(decodeEvent({ contractId: 'CX', topics: ['other', 'a'], data: { n: 1n } }, ORBIT)).toMatchObject({
      source: 'Other',
      fields: [{ name: 'topic 1' }, { name: 'data 0', value: '{"n":"1"}' }],
    });
  });

  it('matches the table on the events page', () => {
    const page = fs.readFileSync('content/docs/contracts/events.mdx', 'utf8');
    const rows = [...page.matchAll(/^\| `(\w+)` \|.*\| `\((\w+), ([^`]*)\)` \| `([^`]*)` \|$/gm)];
    const documented = Object.fromEntries(
      rows.map(([, name, , topics, data]) => [
        name,
        { topics: topics.split(', '), data: data.replace(/[()]/g, '').split(', ').filter(Boolean) },
      ]),
    );
    expect(documented).toEqual(ORBIT_EVENTS);
  });
});
