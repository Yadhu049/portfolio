// The wall behind him: the same little pyramids as in his photo, evenly lit from the top left. It stands still.
export function wall(footer, { isLight }) {
  const canvas = document.createElement('canvas'); canvas.className = 'wall'; canvas.setAttribute('aria-hidden', 'true'); footer.prepend(canvas);
  const pen = canvas.getContext('2d');
  const draw = () => {
    const W = footer.clientWidth, H = footer.clientHeight; if (!W) return;
    const dpr = Math.min(devicePixelRatio, 2), light = isLight(footer), tall = W <= 800 || H > W, tile = Math.round(Math.max(74, Math.min(W, H * 1.5) / 9.5));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    // each side of a pyramid is two triangles from the middle of the tile to a corner, and a narrow lip at its foot
    const L = [-.52, -.6, .61], lit = (x, y, z) => (x * L[0] + y * L[1] + z * L[2]) / Math.hypot(x, y, z);
    const fill = (s, pts) => { pen.fillStyle = s > 0 ? `rgb(${light ? '255 255 255' : '255 209 128'} / ${Math.min(.85, s * (light ? .95 : .3))})` : `rgb(${light ? '92 51 10' : '0 0 0'} / ${Math.min(.7, -s * (light ? .42 : .8))})`; pen.beginPath(); pts.forEach(([x, y]) => pen.lineTo(x, y)); pen.fill(); };
    const one = (X, Y) => {
      const c = tile / 2, at = (ex, ey, u, v) => [X + c + (ex * u - ey * v) * c, Y + c + (ey * u + ex * v) * c];
      for (const [ex, ey] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        for (const v of [1, -1]) { const nx = -.34, ny = .34 * v; fill(lit(ex * nx - ey * ny, ey * nx + ex * ny, .62) - .5, [at(ex, ey, 0, 0), at(ex, ey, 1, v), at(ex, ey, .62, 0)]); }
        fill(lit(ex * .68, ey * .68, .76) - .5, [at(ex, ey, 1, 1), at(ex, ey, .62, 0), at(ex, ey, 1, -1)]);
      }
    };
    for (let y = 0; y < H; y += tile) for (let x = 0; x < W; x += tile) one(x, y);
    // quieter where there is something to read
    const phone = W <= 800, [x0, y0, x1, y1] = phone ? [0, H * .6, 0, H * .8] : tall ? [0, H * .52, 0, H * .28] : [W * .3, 0, W * .74, 0], g = pen.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgb(0 0 0 / .25)'); g.addColorStop(1, 'rgb(0 0 0 / 1)'); // on a phone he stands at the bottom
    pen.globalCompositeOperation = 'destination-in'; pen.fillStyle = g; pen.fillRect(0, 0, W, H); pen.globalCompositeOperation = 'source-over';
  };
  new ResizeObserver(draw).observe(footer); draw();
  return { draw };
}
