import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import argon2 from 'argon2';
import pg from 'pg';
import { PERMISSIONS, ROLE_PERMISSION_MAP } from '../modules/auth/auth.constants.js';
import { PrismaClient, RoleKey } from '../generated/prisma/client.js';

const APPROVED_DEMO_DATABASES = new Set(['dineflow_dev', 'dineflow_ramanam', 'dineflow_test', 'dineflow_m1d_verify']);
const DISPOSABLE_VERIFY_DB_RE = /^dineflow_verify_[a-z0-9_]{4,32}$/;
const APPROVED_DEMO_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', 'postgres', 'postgres-test']);

export type DineFlowDataset = 'ramanam';

export function resolveDatasetName(): DineFlowDataset {
  const raw = process.env.DINEFLOW_DATASET?.trim();
  if (!raw || raw === 'ramanam') {
    return 'ramanam';
  }
  throw new Error(`Unsupported DINEFLOW_DATASET="${raw}". Ramanam ("ramanam") is the single supported dataset.`);
}

async function seedPermissionsAndRoles(prisma: PrismaClient): Promise<Map<RoleKey, string>> {
  const permEntries: string[] = Object.values(PERMISSIONS);
  const permByKey = new Map<string, string>();
  for (const key of permEntries) {
    const p = await prisma.permission.upsert({
      where: { key },
      update: {},
      create: { key, description: `DineFlow permission: ${key}` },
    });
    permByKey.set(key, p.id);
  }

  const roleDisplay: Record<RoleKey, string> = {
    WAITER: 'Waiter',
    KITCHEN: 'Kitchen Staff',
    CASHIER: 'Cashier',
    MANAGER: 'Manager',
    OWNER: 'Owner',
  };

  const roleByKey = new Map<RoleKey, string>();
  for (const roleKey of Object.keys(ROLE_PERMISSION_MAP) as RoleKey[]) {
    const role = await prisma.role.upsert({
      where: { key: roleKey },
      update: {},
      create: { key: roleKey, displayName: roleDisplay[roleKey] },
    });
    roleByKey.set(roleKey, role.id);

    for (const permKey of ROLE_PERMISSION_MAP[roleKey]) {
      const permId = permByKey.get(permKey)!;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permId } },
        update: {},
        create: { roleId: role.id, permissionId: permId },
      });
    }
  }
  return roleByKey;
}

async function seedDemoStaff(
  prisma: PrismaClient,
  restaurantId: string,
  roleByKey: Map<RoleKey, string>,
  passwordHash: string,
  staffList: Array<{ name: string; login: string; role: RoleKey; stationId?: string; stationIds?: string[] }>,
): Promise<void> {
  for (const s of staffList) {
    const user = await prisma.user.upsert({
      where: { restaurantId_login: { restaurantId, login: s.login } },
      update: {},
      create: {
        restaurantId,
        name: s.name,
        login: s.login,
        passwordHash,
        active: true,
      },
    });

    const roleId = roleByKey.get(s.role)!;
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId } },
      update: {},
      create: { userId: user.id, roleId },
    });

    const assignedStationIds = s.stationIds ?? (s.stationId ? [s.stationId] : []);
    for (const stId of assignedStationIds) {
      await prisma.kitchenStaffAssignment.upsert({
        where: { userId_stationId: { userId: user.id, stationId: stId } },
        update: {},
        create: { userId: user.id, stationId: stId, restaurantId },
      });
    }
  }
}

export function isApprovedDemoDatabaseName(dbName: string): boolean {
  return APPROVED_DEMO_DATABASES.has(dbName) || DISPOSABLE_VERIFY_DB_RE.test(dbName);
}

export function assertSafeDemoSeedTarget(databaseUrl: string): { host: string; dbName: string } {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run development demonstration seed in NODE_ENV=production');
  }
  if (!databaseUrl) {
    throw new Error('DATABASE_URL must be explicitly configured for demonstration seed');
  }
  let dbName: string;
  let host: string;
  try {
    const parsed = new URL(databaseUrl);
    dbName = parsed.pathname.replace(/^\//, '');
    host = parsed.hostname.toLowerCase();
  } catch {
    throw new Error('Invalid DATABASE_URL for demonstration seed');
  }
  if (!APPROVED_DEMO_HOSTS.has(host)) {
    throw new Error(`Refusing to run demonstration seed against non-local host: "${host || 'unknown'}"`);
  }
  if (!isApprovedDemoDatabaseName(dbName)) {
    throw new Error(`Refusing to run demonstration seed against unapproved database target: "${dbName || 'unknown'}"`);
  }
  return { host, dbName };
}

export async function assertSafeDemoSeedEnvironment(prisma: PrismaClient, demoPassword: string): Promise<void> {
  if (process.env.DEMO_SEED_ENABLED !== 'true') {
    throw new Error('DEMO_SEED_ENABLED=true is required to run the demonstration seed');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run development demonstration seed in NODE_ENV=production');
  }
  if (!demoPassword || demoPassword.length < 8) {
    throw new Error('DEMO_STAFF_PASSWORD must be explicitly configured (minimum 8 characters)');
  }
  const { dbName: configuredDb } = assertSafeDemoSeedTarget(process.env.DATABASE_URL ?? '');

  const dbRows = await prisma.$queryRaw<
    Array<{ db: string; db_user: string; server_addr: string | null; server_port: number | null }>
  >`SELECT current_database()::text AS db, current_user::text AS db_user, inet_server_addr()::text AS server_addr, inet_server_port()::int AS server_port`;
  const row = dbRows[0];
  const actualDb = row?.db ?? '';
  if (!isApprovedDemoDatabaseName(actualDb) || actualDb !== configuredDb) {
    throw new Error(
      `Refusing to run demonstration seed: connected database "${actualDb || 'unknown'}" does not match approved target "${configuredDb}"`,
    );
  }
}

export async function runDemoSeed(prisma: PrismaClient, demoPassword: string): Promise<void> {
  await assertSafeDemoSeedEnvironment(prisma, demoPassword);
  resolveDatasetName();
  await runRamanamSeed(prisma, demoPassword);
}

interface RamanamRestaurantJson {
  name: string;
  tagline?: string;
  slug: string;
  currency: string;
  timezone: string;
  demoCgstBps: number;
  demoSgstBps: number;
  taxPolicyLabel: string;
}

interface RamanamOperationalJson {
  stations: Array<{ id: string; name: string; active: boolean }>;
  areas: Array<{ id: string; name: string; sortOrder: number }>;
  tables: Array<{ tableNumber: string; areaName: string; capacity: number; gridX: number; gridY: number }>;
  staff: Array<{ name: string; login: string; role: RoleKey; stationName?: string; stationNames?: string[] }>;
}

interface RamanamCategoryJson {
  id: string;
  name: string;
  sortOrder: number;
  stationName: string;
}

interface RamanamMenuItemJson {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  priceType: 'FIXED' | 'MRP';
  pricingStatus?: 'FIXED' | 'PRICE_REQUIRED';
  basePriceMinor: string | null;
  available: boolean;
  sortOrder?: number;
  imageKey?: string | null;
  dietaryTags: string[];
  allergens: string[];
}

interface RamanamModifierGroupJson {
  id: string;
  menuItemId: string;
  name: string;
  minSelect: number;
  maxSelect: number;
}

interface RamanamModifierOptionJson {
  id: string;
  modifierGroupId: string;
  name: string;
  priceDeltaMinor: string;
}

function loadRamanamJson<T>(filename: string): T {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../prisma/seed-data/ramanam');
  return JSON.parse(readFileSync(path.join(dir, filename), 'utf8')) as T;
}

async function runRamanamSeed(prisma: PrismaClient, demoPassword: string): Promise<void> {
  const restData = loadRamanamJson<RamanamRestaurantJson>('restaurant.json');
  const opsData = loadRamanamJson<RamanamOperationalJson>('operational-config.json');
  const categories = loadRamanamJson<RamanamCategoryJson[]>('categories.json');
  const items = loadRamanamJson<RamanamMenuItemJson[]>('menu-items.json');
  const modifierGroups = loadRamanamJson<RamanamModifierGroupJson[]>('modifier-groups.json');
  const modifierOptions = loadRamanamJson<RamanamModifierOptionJson[]>('modifier-options.json');

  const restaurant = await prisma.restaurant.upsert({
    where: { slug: restData.slug },
    update: {},
    create: {
      name: restData.name,
      tagline: restData.tagline ?? null,
      slug: restData.slug,
      currency: restData.currency,
      timezone: restData.timezone,
      demoCgstBps: restData.demoCgstBps,
      demoSgstBps: restData.demoSgstBps,
      taxPolicyLabel: restData.taxPolicyLabel,
      active: true,
    },
  });

  const roleByKey = await seedPermissionsAndRoles(prisma);

  const stationByName = new Map<string, string>();
  for (const st of opsData.stations) {
    const station = await prisma.kitchenStation.upsert({
      where: { restaurantId_name: { restaurantId: restaurant.id, name: st.name } },
      update: {},
      create: { restaurantId: restaurant.id, name: st.name, active: st.active },
    });
    stationByName.set(st.name, station.id);
  }

  const passwordHash = await argon2.hash(demoPassword, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });

  await seedDemoStaff(
    prisma,
    restaurant.id,
    roleByKey,
    passwordHash,
    opsData.staff.map((s) => ({
      name: s.name,
      login: s.login,
      role: s.role,
      stationIds: (s.stationNames ?? (s.stationName ? [s.stationName] : []))
        .map((stName) => stationByName.get(stName))
        .filter((id): id is string => Boolean(id)),
    })),
  );

  const areaByName = new Map<string, string>();
  for (const a of opsData.areas) {
    const area = await prisma.diningArea.upsert({
      where: { restaurantId_name: { restaurantId: restaurant.id, name: a.name } },
      update: {},
      create: { restaurantId: restaurant.id, name: a.name, sortOrder: a.sortOrder, active: true },
    });
    areaByName.set(a.name, area.id);
  }

  for (const t of opsData.tables) {
    const areaId = areaByName.get(t.areaName);
    if (!areaId) throw new Error(`Unknown area "${t.areaName}" in Ramanam operational config`);
    await prisma.restaurantTable.upsert({
      where: { restaurantId_tableNumber: { restaurantId: restaurant.id, tableNumber: t.tableNumber } },
      update: {},
      create: {
        restaurantId: restaurant.id,
        areaId,
        tableNumber: t.tableNumber,
        capacity: t.capacity,
        qrIdentifier: `tbl_${randomBytes(12).toString('base64url')}`,
        gridX: t.gridX,
        gridY: t.gridY,
      },
    });
  }

  const categoryMap = new Map<string, { id: string; stationId: string }>();
  for (const cat of categories) {
    const stationId = stationByName.get(cat.stationName);
    if (!stationId) throw new Error(`Unknown station "${cat.stationName}" for category "${cat.name}"`);
    const saved = await prisma.menuCategory.upsert({
      where: { restaurantId_name: { restaurantId: restaurant.id, name: cat.name } },
      update: {},
      create: { restaurantId: restaurant.id, name: cat.name, sortOrder: cat.sortOrder },
    });
    categoryMap.set(cat.id, { id: saved.id, stationId });
  }

  const groupsByItemId = new Map<string, RamanamModifierGroupJson[]>();
  for (const g of modifierGroups) {
    const list = groupsByItemId.get(g.menuItemId) ?? [];
    list.push(g);
    groupsByItemId.set(g.menuItemId, list);
  }

  const optionsByGroupId = new Map<string, RamanamModifierOptionJson[]>();
  for (const o of modifierOptions) {
    const list = optionsByGroupId.get(o.modifierGroupId) ?? [];
    list.push(o);
    optionsByGroupId.set(o.modifierGroupId, list);
  }

  for (const item of items) {
    const existingByKey = await prisma.menuItem.findUnique({
      where: { restaurantId_externalKey: { restaurantId: restaurant.id, externalKey: item.id } },
    });
    if (existingByKey) continue;

    const existingByName = await prisma.menuItem.findFirst({
      where: { restaurantId: restaurant.id, name: item.name, externalKey: null },
    });
    if (existingByName) {
      await prisma.menuItem.update({
        where: { id: existingByName.id },
        data: { externalKey: item.id },
      });
      continue;
    }

    const catInfo = categoryMap.get(item.categoryId);
    if (!catInfo) throw new Error(`Unknown categoryId "${item.categoryId}" for item "${item.name}"`);

    const itemGroups = groupsByItemId.get(item.id) ?? [];
    const pricingStatus = item.pricingStatus ?? (item.priceType === 'MRP' ? 'PRICE_REQUIRED' : 'FIXED');
    const basePriceMinor = pricingStatus === 'PRICE_REQUIRED' ? 0n : BigInt(item.basePriceMinor ?? '0');

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: catInfo.id,
        stationId: catInfo.stationId,
        externalKey: item.id,
        name: item.name,
        description: item.description,
        imageKey: item.imageKey ?? null,
        basePriceMinor,
        pricingStatus,
        sourcePriceType: item.priceType,
        sortOrder: item.sortOrder ?? 0,
        available: pricingStatus === 'PRICE_REQUIRED' ? false : item.available,
        dietaryTags: item.dietaryTags,
        allergens: item.allergens,
        modifierGroups: itemGroups.length
          ? {
              create: itemGroups.map((g) => ({
                name: g.name,
                minSelect: g.minSelect,
                maxSelect: g.maxSelect,
                options: {
                  create: (optionsByGroupId.get(g.id) ?? []).map((o) => ({
                    name: o.name,
                    priceDeltaMinor: BigInt(o.priceDeltaMinor),
                  })),
                },
              })),
            }
          : undefined,
      },
    });
  }
}

async function main() {
  if (process.env.DEMO_SEED_ENABLED !== 'true') {
    throw new Error('DEMO_SEED_ENABLED=true is required to run the demonstration seed');
  }
  const connectionString = process.env.DATABASE_URL ?? '';
  assertSafeDemoSeedTarget(connectionString);

  const demoPassword = process.env.DEMO_STAFF_PASSWORD ?? '';
  if (!demoPassword || demoPassword.length < 8) {
    throw new Error('DEMO_STAFF_PASSWORD must be set (minimum 8 characters); no hardcoded fallback is permitted');
  }

  const pool = new pg.Pool({ connectionString });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    await runDemoSeed(prisma, demoPassword);
    console.log(`Seeded ${resolveDatasetName()} demonstration identity data.`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

if (
  import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` ||
  process.argv[1]?.endsWith('seed.ts') ||
  process.argv[1]?.endsWith('seed.js')
) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
