import type {
  OperationProgress,
  OperationRunner,
  OperationSnapshot,
} from './operation-types.ts';

type SnapshotListener<TResult> = (snapshot: OperationSnapshot<TResult>) => void;

function clampRatio(ratio: number | null): number | null {
  if (ratio === null || !Number.isFinite(ratio)) return null;
  return Math.min(1, Math.max(0, ratio));
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

export class OperationController<TInput = unknown, TResult = unknown> {
  private snapshot: OperationSnapshot<TResult> = {
    state: 'idle',
    progress: { ratio: null, label: '' },
  };
  private abortController: AbortController | null = null;
  private readonly listeners = new Set<SnapshotListener<TResult>>();
  private runToken = 0;

  getSnapshot(): OperationSnapshot<TResult> {
    return this.snapshot;
  }

  subscribe(listener: SnapshotListener<TResult>): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(next: OperationSnapshot<TResult>): void {
    this.snapshot = next;
    for (const listener of this.listeners) {
      listener(next);
    }
  }

  async run(
    input: TInput,
    runner: OperationRunner<TInput, TResult>
  ): Promise<TResult | null> {
    if (this.abortController) {
      this.abortController.abort();
    }

    const token = ++this.runToken;
    const ac = new AbortController();
    this.abortController = ac;

    this.emit({
      state: 'preparing',
      progress: { ratio: null, label: 'Preparing…' },
    });

    const reportProgress = (progress: OperationProgress): void => {
      if (token !== this.runToken || ac.signal.aborted) return;
      this.emit({
        state: 'processing',
        progress: {
          ratio: clampRatio(progress.ratio),
          label: progress.label,
          detail: progress.detail,
        },
      });
    };

    try {
      const result = await runner(input, {
        signal: ac.signal,
        reportProgress,
      });

      if (token !== this.runToken || ac.signal.aborted) {
        return null;
      }

      this.emit({
        state: 'finalizing',
        progress: { ratio: null, label: 'Finalizing…' },
      });

      this.emit({
        state: 'success',
        progress: { ratio: null, label: 'Done' },
        result,
      });

      return result;
    } catch (error: unknown) {
      if (token !== this.runToken) {
        return null;
      }

      if (ac.signal.aborted || isAbortError(error)) {
        this.emit({
          state: 'cancelled',
          progress: { ratio: null, label: 'Cancelled' },
        });
        return null;
      }

      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Something went wrong while processing this file.';

      this.emit({
        state: 'error',
        progress: { ratio: null, label: 'Failed' },
        error: message,
      });

      return null;
    } finally {
      if (this.abortController === ac) {
        this.abortController = null;
      }
    }
  }

  cancel(): void {
    if (!this.abortController) return;
    this.runToken++;
    this.abortController.abort();
    this.abortController = null;
    this.emit({
      state: 'cancelled',
      progress: { ratio: null, label: 'Cancelled' },
    });
  }

  reset(): void {
    if (this.abortController) {
      this.runToken++;
      this.abortController.abort();
      this.abortController = null;
    }
    this.emit({
      state: 'idle',
      progress: { ratio: null, label: '' },
    });
  }
}
