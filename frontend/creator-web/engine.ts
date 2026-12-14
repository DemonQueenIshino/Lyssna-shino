const worker = new Worker(new URL("./engine-worker.ts", import.meta.url), {
  type: "module",
});
const waiting = new Map<
  number,
  { done: (value: any) => void; fail: (error: string) => void }
>();
let serial = 0;

worker.onmessage = ({ data }) => {
  const call = waiting.get(data.id);
  if (!call) return;
  waiting.delete(data.id);
  if ("error" in data) call.fail(data.error);
  else call.done(data.value);
};

export function engine<T>(
  name: string,
  args: unknown[],
  transfer: Transferable[] = [],
) {
  return new Promise<T>((done, fail) => {
    waiting.set(++serial, { done, fail });
    worker.postMessage({ id: serial, name, args }, transfer);
  });
}
