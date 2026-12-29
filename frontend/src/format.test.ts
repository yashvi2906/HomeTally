import { expect, test } from 'vitest'
import { rupees } from './format'

test.each([
  ['142000.00', '₹1,42,000'], ['1250.5', '₹1,250.50'], ['-4000', '−₹4,000'],
  ['0', '₹0'], ['-0.00', '₹0'], [undefined, '₹0'], ['1045100', '₹10,45,100'],
  ['999999999999999.99', '₹99,99,99,99,99,99,999.99'],
])('rupees(%s) is %s', (value, text) => expect(rupees(value)).toBe(text))
