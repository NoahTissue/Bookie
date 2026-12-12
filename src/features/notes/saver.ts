/** Debounced saves, one timer per record: editing a second note never drops the first one's
 * last keystrokes, and a deleted note can't be written back by a pending save. */
export function createSaver<T extends { id: string }>(put: (value: T) => Promise<unknown>, delay = 500) {
  const pending = new Map<string, { timer: ReturnType<typeof setTimeout>; run: () => void }>();
  const cancel = (id: string) => {
    clearTimeout(pending.get(id)?.timer);
    pending.delete(id);
  };
  return {
    cancel,
    save(value: T, done?: (ok: boolean) => void): void {
      cancel(value.id);
      const run = () => {
        cancel(value.id);
        void put({ ...value }).then(
          () => done?.(true),
          () => done?.(false),
        );
      };
      pending.set(value.id, { run, timer: setTimeout(run, delay) });
    },
    /** Write everything still waiting (page is closing). */
    flush(): void {
      for (const p of [...pending.values()]) p.run();
    },
  };
}
