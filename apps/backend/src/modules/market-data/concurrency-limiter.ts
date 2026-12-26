/**
 * Runs at most `max` tasks at once; the rest wait in FIFO order. A finished
 * task hands its slot straight to the next waiter.
 */
export class ConcurrencyLimiter {
  private active = 0;
  private readonly waiting: (() => void)[] = [];

  constructor(private readonly max: number) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.active < this.max) {
      this.active++;
    } else {
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }

    try {
      return await task();
    } finally {
      const next = this.waiting.shift();

      if (next) {
        next();
      } else {
        this.active--;
      }
    }
  }
}
