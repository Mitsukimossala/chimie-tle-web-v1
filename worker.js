let mem, sab, i32;
onmessage = async (ev) => {
  sab = ev.data.sab; i32 = new Int32Array(sab);
  const t0 = performance.now();
  const wasi = new Proxy({}, { get: (_, n) => (...a) => {
    if (n === 'proc_exit') { postMessage({ exit: 1 }); throw 'exit'; }
    if (n === 'fd_write') { const v = new DataView(mem.buffer); let tot = 0; for (let i = 0; i < a[2]; i++) tot += v.getUint32(a[1] + i * 8 + 4, true); v.setUint32(a[3], tot, true); return 0; }
    if (n === 'args_sizes_get' || n === 'environ_sizes_get') { const v = new DataView(mem.buffer); v.setUint32(a[0], 0, true); v.setUint32(a[1], 0, true); return 0; }
    if (n === 'clock_time_get') { new DataView(mem.buffer).setBigUint64(a[2], BigInt(Math.round(performance.now() * 1e6)), true); return 0; }
    if (n === 'random_get') { const u = new Uint8Array(mem.buffer, a[0], a[1]); crypto.getRandomValues(u); return 0; }
    return 0; } });
  let fbPtr;
  const present = () => { const px = new Uint16Array(mem.buffer, fbPtr, 320 * 240).slice(); postMessage({ fb: px }, [px.buffer]); };
  const env = {
    js_present: present,
    js_millis: () => performance.now() - t0,
    js_wait: (ms) => {
      // slot0 = queue length, slots 1..63 = events
      const deadline = ms < 0 ? Infinity : performance.now() + ms;
      for (;;) {
        if (Atomics.load(i32, 0) > 0 && ms < 0) {
          const e = Atomics.load(i32, 1);
          const n = Atomics.load(i32, 0);
          for (let k = 1; k < n; k++) Atomics.store(i32, k, Atomics.load(i32, k + 1));
          Atomics.sub(i32, 0, 1);
          return e;
        }
        const left = deadline - performance.now();
        if (left <= 0) return -1;
        Atomics.wait(i32, 0, Atomics.load(i32, 0), Math.min(left, 1e9));
        if (ms >= 0 && performance.now() >= deadline) return -1;
      }
    }
  };
  const { instance } = await WebAssembly.instantiate(await (await fetch('app.wasm')).arrayBuffer(), { env, wasi_snapshot_preview1: wasi });
  mem = instance.exports.memory;
  fbPtr = instance.exports.fbptr();
  try { instance.exports._start(); } catch (e) { if (e !== 'exit') postMessage({ err: String(e) }); }
  postMessage({ exit: 1 });
};
