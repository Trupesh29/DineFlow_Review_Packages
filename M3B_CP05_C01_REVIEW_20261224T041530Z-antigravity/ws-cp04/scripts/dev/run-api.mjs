import { loadLocalDevelopmentEnv, REPOSITORY_ROOT } from './load-local-env.mjs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

loadLocalDevelopmentEnv();

await import(pathToFileURL(path.join(REPOSITORY_ROOT, 'apps/api/dist/main.js')).href);
