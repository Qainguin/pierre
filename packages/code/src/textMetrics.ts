// Counts lines in O(n) without allocating an array from split(), which avoids
// extra memory churn while users type in large files.
export function countLines(value: string): number {
  if (value.length === 0) return 1;
  let count = 1;
  for (let i = 0; i < value.length; i += 1) {
    if (value.charCodeAt(i) === 10) count += 1;
  }
  return count;
}
