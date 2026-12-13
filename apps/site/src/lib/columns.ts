/** Fit a row of equal bars, each followed by one empty cell except the last.
 * The outer margins absorb both leftover cells and the partial cell at the edge.
 * Cache the layout across rows and frames until the visible span changes. */
export function columnGroup(count: number, coverage = 1) {
  let previous = -1;
  let start = 0, stride = 0;
  function index(col: number) {
    const offset = col - start;
    if (offset < 0 || offset >= count * stride || offset % stride === stride - 1) return -1;
    return Math.floor(offset / stride);
  }
  function marker(bar: number, progress: number) {
    return start + bar * stride + progress * (stride - 2);
  }
  const layout = { index, marker };
  return (span: number) => {
    if (span !== previous) {
      previous = span;
      const fit = Math.floor((span + 1) / count);
      stride = Math.min(fit, Math.round((span * coverage + 1) / count));
      start = Math.round((span - (count * stride - 1)) / 2);
    }
    return layout;
  };
}
