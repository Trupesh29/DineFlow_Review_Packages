/**
 * The Ramanam menu is shared by every integration file that runs on one database, and the seed never resets a dish that
 * already exists. A file that changes a dish must therefore put it back, and a file that checks money must not start
 * on a menu another file has left changed. Test-only: this folder is not part of the build.
 */
import { readFileSync } from 'node:fs';
import type { PrismaClient } from '../generated/prisma/client.js';

type Db = Pick<PrismaClient, 'menuItem'>;
interface SeedDish {
  id: string;
  name: string;
  priceType: string;
  pricingStatus?: string;
  basePriceMinor: string | null;
  available: boolean;
}

const SEED = JSON.parse(
  readFileSync(new URL('../../prisma/seed-data/ramanam/menu-items.json', import.meta.url), 'utf8'),
) as SeedDish[];

const read = (db: Db) =>
  db.menuItem.findMany({
    where: { restaurant: { slug: 'ramanam' } },
    orderBy: { name: 'asc' },
    select: {
      id: true, externalKey: true, name: true, basePriceMinor: true, pricingStatus: true, available: true, archivedAt: true,
      pricingVersion: true, version: true,
    },
  });
type Dish = Awaited<ReturnType<typeof read>>[number];

const describeDish = (d: Pick<Dish, 'basePriceMinor' | 'pricingStatus' | 'available' | 'archivedAt' | 'pricingVersion'>) =>
  `price ${d.basePriceMinor}, ${d.pricingStatus}, ${d.available ? 'available' : 'unavailable'}, ` +
  `${d.archivedAt ? 'archived' : 'active'}, pricing version ${d.pricingVersion}`;

/** Fails, naming each dish, unless the menu is exactly as the seed data describes it. */
export async function assertSeededMenu(db: Db): Promise<void> {
  const dishes = await read(db);
  const byKey = new Map(dishes.map((d) => [d.externalKey, d]));
  const problems = SEED.flatMap((seed) => {
    const dish = byKey.get(seed.id);
    if (!dish) return [`${seed.name}: missing`];
    const pricingStatus = seed.pricingStatus ?? (seed.priceType === 'MRP' ? 'PRICE_REQUIRED' : 'FIXED');
    const unpriced = pricingStatus === 'PRICE_REQUIRED';
    const expected = describeDish({
      basePriceMinor: unpriced ? 0n : BigInt(seed.basePriceMinor ?? '0'),
      pricingStatus: pricingStatus as Dish['pricingStatus'],
      available: unpriced ? false : seed.available,
      archivedAt: null,
      pricingVersion: 1,
    });
    return describeDish(dish) === expected ? [] : [`${seed.name}: ${describeDish(dish)}; seeded as ${expected}`];
  });
  const known = new Set(SEED.map((s) => s.id));
  for (const d of dishes) if (!d.externalKey || !known.has(d.externalKey)) problems.push(`${d.name}: not part of the seed`);
  if (problems.length) {
    throw new Error(`The menu is not in its seeded state; an earlier test file left it changed. ${problems.join(' | ')}`);
  }
}

/** For files that change dishes: call after seeding, and `restore` in afterAll, which also runs when a test failed. */
export async function guardSeededMenu(db: Db): Promise<{ restore: () => Promise<void> }> {
  await assertSeededMenu(db);
  const original = new Map((await read(db)).map((d) => [d.externalKey, d]));
  return {
    async restore() {
      for (const now of await read(db)) {
        const was = original.get(now.externalKey);
        if (!was) {
          await db.menuItem.delete({ where: { id: now.id } });
          continue;
        }
        await db.menuItem.update({ where: { id: now.id }, data: { ...was, id: now.id } });
      }
      await assertSeededMenu(db);
    },
  };
}
