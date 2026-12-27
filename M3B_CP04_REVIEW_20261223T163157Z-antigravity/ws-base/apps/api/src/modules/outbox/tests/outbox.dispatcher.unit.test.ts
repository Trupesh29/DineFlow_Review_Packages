import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../../database/prisma.service.js';
import { OutboxDispatcherService } from '../outbox.dispatcher.js';

const emptySummary = { sent: 0, retried: 0, failed: 0 };

describe('OutboxDispatcherService polling pause', () => {
  it('waits for an active dispatch and ignores already queued automatic triggers', async () => {
    const dispatcher = new OutboxDispatcherService({} as PrismaService);
    dispatcher.setTransport(async () => undefined);

    let finishDispatch!: (summary: typeof emptySummary) => void;
    const dispatch = vi
      .spyOn(dispatcher, 'dispatchOnce')
      .mockImplementation(() => new Promise((resolve) => (finishDispatch = resolve)));

    const running = dispatcher.dispatchPending();
    expect(dispatch).toHaveBeenCalledTimes(1);

    let pauseCompleted = false;
    const pausing = dispatcher.setPollingPaused(true).then(() => {
      pauseCompleted = true;
    });
    await Promise.resolve();
    expect(pauseCompleted).toBe(false);

    dispatcher.triggerDispatch();
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(dispatch).toHaveBeenCalledTimes(1);

    finishDispatch(emptySummary);
    await running;
    await pausing;
    expect(pauseCompleted).toBe(true);
  });

  it('blocks implicit dispatch while paused but allows an explicit test dispatch', async () => {
    const dispatcher = new OutboxDispatcherService({} as PrismaService);
    dispatcher.setTransport(async () => undefined);
    await dispatcher.setPollingPaused(true);

    const dispatch = vi.spyOn(dispatcher, 'dispatchOnce').mockResolvedValue({ sent: 1, retried: 0, failed: 0 });
    await expect(dispatcher.dispatchPending()).resolves.toEqual(emptySummary);
    expect(dispatch).not.toHaveBeenCalled();

    await expect(dispatcher.dispatchPending(20, { allowWhilePaused: true })).resolves.toEqual({
      sent: 1,
      retried: 0,
      failed: 0,
    });
    expect(dispatch).toHaveBeenCalledTimes(1);
  });
});
