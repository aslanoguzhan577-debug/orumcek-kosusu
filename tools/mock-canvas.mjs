// tools/mock-canvas.mjs — headless 2D context shared by the QA suites. Drawing is a no-op; only
// the value-returning calls answer, so texture painters and icon builders can run under node.
export function mockCanvas(width = 128, height = 128) {
  const gradient = { addColorStop() {} };
  const pixels = (w, h) => ({
    width: w, height: h, data: new Uint8ClampedArray(Math.max(0, w * h * 4)),
  });
  const base = {
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    createConicGradient: () => gradient,
    createPattern: () => ({}),
    measureText: (t) => ({
      width: String(t).length * 8, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2,
    }),
    getImageData: (x, y, w, h) => pixels(w, h),
    createImageData: (w, h) => pixels(w, h),
    putImageData() {},
    isPointInPath: () => false,
    getLineDash: () => [],
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
  };
  const ctx = new Proxy(base, {
    get: (t, k) => (k in t ? t[k] : () => {}),
    set: (t, k, v) => { t[k] = v; return true; },
  });
  const canvas = {
    width, height, style: {}, dataset: {},
    getContext: () => ctx,
    toDataURL: () => 'data:,',
    addEventListener() {}, removeEventListener() {},
    getBoundingClientRect: () => ({ x: 0, y: 0, width, height, top: 0, left: 0 }),
  };
  base.canvas = canvas;
  return canvas;
}