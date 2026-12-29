/** Today on this computer as YYYY-MM-DD, the form a date input takes. */
export const today = () => new Date().toLocaleDateString('en-CA')

// The server refuses dates outside these.
export const FIRST_DAY = '1900-01-01'
export const LAST_DEPOSIT_DAY = '2100-12-31'
