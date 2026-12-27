import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createM2gEnvironment, ROOT } from '../../../../../scripts/verification/m2g/verify-m2g-env.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
let env = null;
let result = { startedAt: new Date().toISOString() };
try {
  env = await createM2gEnvironment({ dbPrefix: 'dineflow_verify_m2g_probe', containerPrefix: 'dineflow-m2g-probe' });
  const response = await fetch(`${env.baseUrl}/api/v1/health/ready`);
  result = { ...result, runId: env.runId, httpPort: env.httpPort, apiPort: env.apiPort,
    status: response.status, requestId: response.headers.get('x-request-id') };
  if (response.status !== 200) throw new Error(`Ready probe returned ${response.status}`);
  await new Promise((resolve) => setTimeout(resolve, 6_000));
} finally {
  if (env) {
    result.cleanup = await env.cleanup();
    result.evidenceDir = path.relative(ROOT, env.evidenceDir);
  }
  result.finishedAt = new Date().toISOString();
  writeFileSync(path.join(dir, 'environment-probe.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result));
}
if (!result.cleanup?.ok) process.exitCode = 1;
