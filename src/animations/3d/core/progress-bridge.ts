import type { OperationController } from '../../../operations/shared/operation-controller.ts';
import type { OperationState } from '../../../operations/shared/operation-types.ts';

export interface ProgressTarget {
  onStateChange(state: OperationState): void;
  onProgress(ratio: number | null, label: string): void;
  onFastForwardComplete(): void;
}

export class ProgressBridge {
  private unsubscribe: (() => void) | null = null;
  private lastState: OperationState | null = null;

  attach(
    controller: Pick<OperationController<unknown, unknown>, 'subscribe'>,
    target: ProgressTarget
  ): void {
    this.detach();
    this.lastState = null;

    this.unsubscribe = controller.subscribe((snapshot) => {
      if (snapshot.state !== this.lastState) {
        this.lastState = snapshot.state;
        target.onStateChange(snapshot.state);
        if (snapshot.state === 'success') {
          target.onFastForwardComplete();
        }
      }
      target.onProgress(snapshot.progress.ratio, snapshot.progress.label);
    });
  }

  detach(): void {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
    this.lastState = null;
  }
}
