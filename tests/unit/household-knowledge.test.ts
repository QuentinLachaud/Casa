import { describe, expect, it, vi } from 'vitest';
import { buildHouseholdAttention } from '../../worker/services/attention';
import { SearchService, householdSearchSchema } from '../../worker/services/searchService';
import type { RequestContext } from '../../worker/domain';
import type { HomeRegistryService } from '../../worker/services/homeRegistryService';

type Registry = Awaited<ReturnType<HomeRegistryService['get']>>;
const context: RequestContext = {
  userId: 'u',
  email: 'test@example.com',
  householdId: 'h',
  role: 'owner',
  timezone: 'Europe/London',
  locale: 'en-GB'
};
const registry = {
  profile: null,
  services: [
    {
      id: 's',
      provider: 'Broadband Co',
      category: 'Internet',
      contractName: 'Fibre',
      renewalDate: '2026-07-01',
      accountRef: 'private-ref'
    }
  ],
  documents: [
    {
      id: 'd',
      title: 'Travel passport',
      documentType: 'Passport',
      tags: ['Travel'],
      expiryDate: '2026-07-31'
    },
    {
      id: 'old',
      title: 'Old certificate',
      documentType: 'Certificate',
      tags: [],
      expiryDate: '2026-06-30'
    },
    {
      id: 'future',
      title: 'Future passport',
      documentType: 'Passport',
      tags: [],
      expiryDate: '2026-08-01'
    },
    { id: 'bad', title: 'Bad date', documentType: 'Other', tags: [], expiryDate: '2026-02-30' },
    { id: 'none', title: 'No date', documentType: 'Other', tags: [], expiryDate: null }
  ]
} as unknown as Registry;

describe('household knowledge', () => {
  it('uses the local date across UTC midnight, excludes invalid/undated/out-of-window values and sorts consistently', () => {
    const result = buildHouseholdAttention(
      registry,
      'Europe/London',
      new Date('2026-06-30T23:30:00Z')
    );
    expect(result.asOf).toBe('2026-07-01');
    expect(result.items.map((item) => [item.id, item.daysUntil])).toEqual([
      ['document:old', -1],
      ['service:s', 0],
      ['document:d', 30]
    ]);
    expect(
      buildHouseholdAttention(registry, 'Europe/London', new Date('2026-06-30T23:30:00Z'), 1)
    ).toMatchObject({ total: 3, items: [{ id: 'document:old' }] });
    expect(
      buildHouseholdAttention({ profile: null, services: [], documents: [] }, 'Europe/London').total
    ).toBe(0);
  });
  it('validates search and scopes all reads to the request household; never returns account references', async () => {
    expect(householdSearchSchema.safeParse({ query: '   ' }).success).toBe(false);
    expect(householdSearchSchema.safeParse({ query: 'x', limit: 21 }).success).toBe(false);
    const get = vi.fn(async () => registry);
    const service = new SearchService(
      { searchEvents: vi.fn(async () => []) } as unknown as ConstructorParameters<
        typeof SearchService
      >[0],
      { get: vi.fn(async () => ({ id: 'h', name: 'House' })) } as unknown as ConstructorParameters<
        typeof SearchService
      >[1],
      { list: vi.fn(async () => []) } as unknown as ConstructorParameters<typeof SearchService>[2],
      { get } as unknown as ConstructorParameters<typeof SearchService>[3],
      { list: vi.fn(async () => []) } as unknown as ConstructorParameters<typeof SearchService>[4]
    );
    const found = await service.search(context, { query: 'internet fibre' });
    expect(found).toEqual([
      { id: 's', type: 'service', title: 'Broadband Co', subtitle: 'Internet · Fibre', score: 40 }
    ]);
    expect(get).toHaveBeenCalledWith(context);
    expect(JSON.stringify(found)).not.toContain('private-ref');
    expect(await service.search(context, { query: 'Travel', types: ['document'] })).toEqual([
      expect.objectContaining({ id: 'd' })
    ]);
    expect(await service.search(context, { query: 'private-ref', types: ['service'] })).toEqual([]);
  });
});
