importScripts("core.js");
let api;
onmessage = async ({ data }) => {
  try {
    api ??= (await WebAssembly.instantiate(await (await fetch("transit.wasm")).arrayBuffer())).instance
      .exports;
    let { t, y, grid, sigma, omit } = data;
    if (sigma) y = inject(y, sigma);
    if (omit) [t, y] = mask(api, t, y, omit);
    const result = scan(api, t, y, grid, (done, total) => postMessage({ done, total }));
    postMessage({ ...result, t, y }, [result.rows.buffer, t.buffer, y.buffer]);
  } catch (err) {
    postMessage({ error: err.message });
  }
};
