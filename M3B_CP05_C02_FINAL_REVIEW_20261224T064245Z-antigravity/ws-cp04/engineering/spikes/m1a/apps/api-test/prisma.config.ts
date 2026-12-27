import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? 'postgresql://dineflow_spike:dineflow_spike_local_only@127.0.0.1:5433/dineflow_m1a_spike?schema=public',
  },
});
