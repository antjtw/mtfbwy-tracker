/*
 * One line of saves for each Hero. The play counts and the rest of the sheet are stored together, so two saves in flight at once
 * can overwrite each other; queued here, each one starts after the last has finished.
 */
const queues = new Map<string, Promise<unknown>>();

export function queueSave<T>(heroId: string, save: () => Promise<T>): Promise<T> {
  const run = (queues.get(heroId) ?? Promise.resolve()).then(save);
  queues.set(heroId, run.catch(() => undefined));
  return run;
}
