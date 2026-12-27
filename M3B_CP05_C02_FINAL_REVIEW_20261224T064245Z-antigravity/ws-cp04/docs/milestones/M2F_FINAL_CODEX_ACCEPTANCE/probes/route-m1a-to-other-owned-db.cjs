const Module = require('node:module');
const path = require('node:path');
const createRequire = Module.createRequire;
const localRequire = createRequire(path.join(process.env.DINEFLOW_F05_PG_RESOLVE_DIR || process.cwd(), 'package.json'));
const pg = localRequire('pg');
const OriginalPool = pg.Pool;

pg.Pool = class RedirectedOwnedPool extends OriginalPool {
  constructor(config) {
    const expectedName = process.env.DINEFLOW_F05_REWRITE_DB_FROM;
    const actualName = process.env.DINEFLOW_F05_REWRITE_DB_TO;
    const nextConfig = { ...config };
    if (expectedName && actualName && typeof nextConfig.connectionString === 'string') {
      const target = new URL(nextConfig.connectionString);
      if (target.pathname === `/${expectedName}`) {
        target.pathname = `/${actualName}`;
        nextConfig.connectionString = target.toString();
      }
    }
    super(nextConfig);
  }
};
