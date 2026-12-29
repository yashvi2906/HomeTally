/// <reference lib="es2023.intl" />

const MINUS_SIGN = '\u2212'
// stripIfInteger shows paise only when they are not zero; 'negative' leaves -0 unsigned.
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', trailingZeroDisplay: 'stripIfInteger', signDisplay: 'negative' })

export function rupees(value: string | number | undefined): string {
  // The string goes in as it is: as a number, a large amount would be rounded.
  return inr.format((value || 0) as number | Intl.StringNumericLiteral).replace('-', MINUS_SIGN)
}
