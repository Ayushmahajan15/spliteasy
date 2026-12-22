// Whole rupees, with or without commas, then optionally a dot and 1 or 2 digits.
// The last comma must be followed by 3 digits, so an unclear "1,5" is not read as 15.
const RUPEES_PATTERN = /^₹?\s*(\d+|\d{1,3}(?:,\d{2,3})*,\d{3})(?:\.(\d{1,2}))?$/

const rupeeFormat = new Intl.NumberFormat('en-IN')

// Turns text such as "1,250.5" into 125050 paise, or null if it is not an amount.
// The digits are joined as text, because 1.15 * 100 is 114.99999999999999 in JavaScript.
export function parseRupees(text) {
  const match = RUPEES_PATTERN.exec(text.trim())
  if (!match) {
    return null
  }

  const [, rupees, paise = ''] = match
  const total = Number(rupees.replaceAll(',', '') + paise.padEnd(2, '0'))
  return Number.isSafeInteger(total) ? total : null
}

// Turns 12505050 paise into "₹1,25,050.50". Expects 0 or more.
export function formatRupees(paise) {
  const remainder = paise % 100
  const rupees = (paise - remainder) / 100
  return `₹${rupeeFormat.format(rupees)}.${String(remainder).padStart(2, '0')}`
}
