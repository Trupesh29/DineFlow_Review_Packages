import { execFile } from 'node:child_process';
import { closeSync, openSync, statSync, writeSync } from 'node:fs';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const SAMPLE_MS = 5_000;
const MAX_LOG_BYTES = 8 * 1024 * 1024;

async function command(file, args, timeout = 4_000) {
  try {
    const { stdout } = await execFileAsync(file, args, { timeout, maxBuffer: 1024 * 1024, windowsHide: true });
    return { ok: true, output: stdout.trim() };
  } catch (error) {
    return { ok: false, error: String(error?.message ?? error).split('\n')[0].slice(0, 180) };
  }
}

export function startHealthDiagnostics({ logPath, eventPath, containerName, apiContainerName = null, apiPid = null, runId }) {
  const hostApi = Number.isInteger(apiPid) && apiPid > 0;
  const fd = openSync(logPath, 'wx');
  const startedEpoch = Math.floor(Date.now() / 1000);
  let lastStart = 0;
  let inFlight = null;
  let skipped = 0;
  let bytes = 0;
  let error = null;
  let stopped = false;
  const write = (record) => {
    if (error) return;
    const line = `${JSON.stringify({ time: new Date().toISOString(), monotonicMs: Math.round(performance.now()), runId, ...record })}\n`;
    bytes += Buffer.byteLength(line);
    if (bytes > MAX_LOG_BYTES) { error = 'Health diagnostic log size limit reached'; return; }
    try { writeSync(fd, line); } catch (err) { error = String(err?.message ?? err); }
  };
  const sample = async (phase) => {
    const now = Date.now();
    const gapMs = lastStart ? now - lastStart : null;
    lastStart = now;
    const names = [containerName, ...(apiContainerName ? [apiContainerName] : []), 'dineflow-postgres-test'];
    const [inspect, stats, host] = await Promise.all([
      command('docker', ['inspect', '--format', '{{.RestartCount}}|{{json .State}}', ...names]),
      command('docker', ['stats', '--no-stream', '--format', '{{json .}}', ...names]),
      hostApi
        ? command('powershell', ['-NoProfile', '-Command',
          `$p=Get-Process -Id ${Number(apiPid)} -ErrorAction SilentlyContinue; if($p){[pscustomobject]@{Id=$p.Id;CPU=$p.CPU;WorkingSet64=$p.WorkingSet64;Responding=$p.Responding}|ConvertTo-Json -Compress}`])
        : Promise.resolve({ ok: true, output: '' }),
    ]);
    let containers = null;
    let usage = null;
    try {
      if (inspect.ok) containers = inspect.output.split(/\r?\n/).filter(Boolean).map((line, index) => {
        const separator = line.indexOf('|');
        const restartCount = Number(line.slice(0, separator));
        const state = JSON.parse(line.slice(separator + 1));
        return { name: names[index], status: state.Status, health: state.Health?.Status ?? null,
          startedAt: state.StartedAt, finishedAt: state.FinishedAt, exitCode: state.ExitCode,
          pid: state.Pid, restartCount };
      });
      if (stats.ok) usage = stats.output.split(/\r?\n/).filter(Boolean).map((line) => {
        const row = JSON.parse(line);
        return { name: row.Name, cpu: row.CPUPerc, memory: row.MemUsage, memoryPercent: row.MemPerc,
          netIo: row.NetIO, pids: row.PIDs };
      });
    } catch (err) { error = `Health diagnostics parse error: ${String(err?.message ?? err).slice(0, 160)}`; }
    let api = null;
    try { if (host.ok && host.output) api = JSON.parse(host.output); } catch { /* logged as missing */ }
    write({ event: 'verify.infrastructure.sample', phase, gapMs, skipped,
      containers, usage, api,
      inspectError: inspect.ok ? null : inspect.error,
      statsError: stats.ok ? null : stats.error,
      hostError: host.ok ? null : host.error });
    skipped = 0;
  };
  const tick = () => {
    if (inFlight) { skipped++; return; }
    inFlight = sample('active').finally(() => { inFlight = null; });
  };
  write({ event: 'verify.infrastructure.start', sampleIntervalMs: SAMPLE_MS,
    apiPid, containerName, apiContainerName, startedEpoch });
  tick();
  const timer = setInterval(tick, SAMPLE_MS);
  timer.unref();

  return {
    get error() { return error; },
    get bytes() { return bytes; },
    mark(event, fields = {}) { write({ event, ...fields }); },
    async stop() {
      if (stopped) return { error, bytes };
      stopped = true;
      clearInterval(timer);
      if (inFlight) await inFlight;
      write({ event: 'verify.infrastructure.stop' });
      try { closeSync(fd); } catch (err) { error = String(err?.message ?? err); }
      const until = Math.floor(Date.now() / 1000) + 1;
      const events = await command('docker', ['events', '--since', String(startedEpoch), '--until', String(until),
        '--filter', `container=${containerName}`,
        ...(apiContainerName ? ['--filter', `container=${apiContainerName}`] : []),
        '--filter', 'container=dineflow-postgres-test',
        '--format', '{{.TimeNano}}|{{.Action}}|{{.Actor.Attributes.name}}'], 8_000);
      if (events.ok) {
        const safeEvents = events.output.split(/\r?\n/).filter((line) =>
          /^\d+\|(create|start|die|destroy|kill|stop|restart|oom|health_status: (?:healthy|unhealthy))\|[a-zA-Z0-9_.-]+$/.test(line));
        const eventFd = openSync(eventPath, 'wx');
        try { writeSync(eventFd, `${safeEvents.join('\n')}\n`); } finally { closeSync(eventFd); }
        events.output = safeEvents.join('\n');
      } else {
        error = error ?? `Docker events capture failed: ${events.error}`;
      }
      if (statSync(logPath).size !== bytes) error = error ?? 'Health diagnostic log byte mismatch';
      return { error, bytes, eventCount: events.ok ? events.output.split(/\r?\n/).filter(Boolean).length : null };
    },
  };
}
