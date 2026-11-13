type Mode = 'a' | 'b';
export function run(mode: Mode): number {
  switch (mode) {
    case 'a':
      return 1;
  }
  return 0;
}
