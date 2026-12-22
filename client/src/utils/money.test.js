import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatRupees, parseRupees } from './money.js'

test('parseRupees turns valid text into whole paise', () => {
  const cases = {
    250: 25000,
    250.5: 25050,
    '250.50': 25050,
    '0.05': 5,
    0: 0,
    '007': 700,
    ' 250 ': 25000,
    '₹250': 25000,
    '₹ 1,00,000': 10000000,
    '1,00,000.75': 10000075,
    '100,000': 10000000,
    '1,000': 100000,
    // These go wrong when multiplied by 100 as decimals.
    1.15: 115,
    19.99: 1999,
    4.35: 435,
  }

  for (const [text, paise] of Object.entries(cases)) {
    assert.equal(parseRupees(text), paise, text)
  }
})

test('parseRupees rejects anything that is not a clear amount', () => {
  const invalid = [
    '',
    '   ',
    'abc',
    '12abc',
    '-5',
    '+5',
    '1e3',
    '0x10',
    '12.345',
    '12.',
    '.5',
    '1.2.3',
    '1,5',
    '1,,000',
    ',100',
    '1 000',
    '99999999999999999999',
  ]

  for (const text of invalid) {
    assert.equal(parseRupees(text), null, text)
  }
})

test('formatRupees shows paise as rupees with Indian digit grouping', () => {
  const cases = [
    [0, '₹0.00'],
    [5, '₹0.05'],
    [3334, '₹33.34'],
    [100000, '₹1,000.00'],
    [10000050, '₹1,00,000.50'],
    [1000000000, '₹1,00,00,000.00'],
  ]

  for (const [paise, text] of cases) {
    assert.equal(formatRupees(paise), text)
  }
})

test('formatted amounts can be typed back in without changing', () => {
  for (let paise = 0; paise <= 1000000000; paise = paise * 3 + 1) {
    assert.equal(parseRupees(formatRupees(paise)), paise)
  }
})
