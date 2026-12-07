export const money = (cents) =>
  (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const date = (value) =>
  new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value));
export const sum = (rows) => rows.reduce((total, row) => total + row, 0);
export const names = { review: 'In review', ready: 'Ready to pay', paid: 'Paid', processing: 'Processing' };
