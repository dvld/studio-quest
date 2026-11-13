export function each(items: number[]): void {
  items.forEach(async (item) => {
    await Promise.resolve(item);
  });
}
