export function unsafe(sanitizer: { bypassSecurityTrustHtml(value: string): string }): string {
  return sanitizer.bypassSecurityTrustHtml('<b>x</b>');
}
