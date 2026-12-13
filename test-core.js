const assert = require('assert');
const Core = require('./formatter-core.js');

const NOW = new Date(2026, 11, 13, 12, 0, 0);
const parse = input => Core.parseSubscriptionData(input, { now: NOW, dateOrder: 'auto' });

let result = parse([
  'Plan = 1 Month | ExpireDate = 2026-12-16 | PaymentMethod = UNKNOWN | License = DEMO-TOKEN-ONE',
  'Plan = 1 Month | ExpireDate = 2026-12-19 | PaymentMethod = PAYPAL | License = DEMO-TOKEN-TWO',
  'Plan = 12 Month | ExpireDate = 2027-01-06 | PaymentMethod = CB_CREDITCARD | License = DEMO-TOKEN-THREE'
].join('\n'));
assert.equal(result.records.length, 3, 'subscription-only lines stay separate');
assert.equal(result.records[0].daysLeft, 3);
assert.equal(result.records[1].daysLeft, 6);
assert.equal(result.records[2].daysLeft, 24);
assert.equal(result.records[2].paymentMethod, 'CB Credit Card');
assert.equal(result.records[0].sensitiveFieldsRedacted, 1);

result = parse('sample@example.test:DEMO-ONLY | Code: DEMO-CODE | Expiry: 2027-07-25');
assert.equal(result.records.length, 1);
assert.equal(result.records[0].expiryDate, '2027-07-25');
assert.equal(result.records[0].daysLeft, 224);
assert.equal(result.records[0].credentialDetected, true);

result = parse([
  'sample-one@example.test:DEMO-ONLY | ExpireDate = 2027-09-02 |',
  'sample-two@example.test:DEMO-ONLY | ExpireDate = 2026-12-22 |',
  'sample-three@example.test:DEMO-ONLY | ExpireDate = 2026-12-14 |'
].join('\n'));
assert.equal(result.records.length, 3, 'credential-prefixed date lines stay separate');
assert.equal(result.records[2].daysLeft, 1);

result = parse([
  '1. sample-one@example.test:DEMO-ONLY | Status = ACTIVE | Plan = [ Disney Plus Monthly - Web ] | Next Renew = [2027-01-03] | Bundle = False',
  '2. sample-two@example.test:DEMO-ONLY | Status = ACTIVE | Plan = [ Disney+, Hulu, and ESPN+ ] | Bundle = True',
  '3. sample-three@example.test:DEMO-ONLY | Status = ACTIVE | Plan = [ Disney Plus Yearly ] | Next Renew = [2026-12-22] | Bundle = False'
].join('\n'));
assert.equal(result.records.length, 3, 'numbered service records are independent');
assert.equal(result.records[0].plan, 'Disney Plus Monthly - Web');
assert.equal(result.records[0].daysLeft, 21);
assert.equal(result.records[0].bundle, false);
assert.equal(result.records[1].bundle, true);
assert.equal(result.records[1].daysLeft, null);
assert.equal(result.records[2].daysLeft, 9);

result = parse([
  'sample@example.test:DEMO-ONLY',
  'another@example.test:DEMO-ONLY'
].join('\n'));
assert.equal(result.records.length, 2, 'credential-only lines are counted but not exposed');
assert.equal(result.records[0].credentialDetected, true);
assert.equal(result.records[0].plan, '');
assert.equal(result.records[0].expiryDate, '');
const redactedText = Core.serializeRecords(result.records, 'txt');
assert(!redactedText.includes('sample@example.test'));
assert(!redactedText.includes('DEMO-ONLY'));

result = parse([
  'Email: sample@example.test',
  'Password: DEMO-ONLY',
  'Plan: Premium',
  'Status: Active',
  '',
  'Email: second@example.test',
  'Password: DEMO-ONLY',
  'Plan: Monthly',
  'ExpireDate: 2027-01-06'
].join('\n'));
assert.equal(result.records.length, 2, 'multi-line labeled blocks are grouped');
assert.equal(result.records[0].plan, 'Premium');
assert.equal(result.records[0].sourceStatus, 'Active');
assert.equal(result.records[1].daysLeft, 24);

result = parse('email,password,plan,expires,payment_method\nsample@example.test,DEMO-ONLY,Monthly,2027-01-01,PayPal\nsecond@example.test,DEMO-ONLY,Yearly,2028-02-02,CreditCard');
assert.equal(result.detectedFormat, 'csv');
assert.equal(result.records.length, 2);
assert.equal(result.records[0].plan, 'Monthly');
assert.equal(result.records[0].paymentMethod, 'PayPal');
assert.equal(result.records[1].expiryDate, '2028-02-02');

result = parse('[{"email":"sample@example.test","password":"DEMO-ONLY","plan":"Pro","expireDate":"2027-01-01","license":"DEMO-LICENSE"}]');
assert.equal(result.detectedFormat, 'json');
assert.equal(result.records.length, 1);
assert.equal(result.records[0].plan, 'Pro');
assert.equal(result.records[0].daysLeft, 19);
const jsonText = Core.serializeRecords(result.records, 'json');
assert(!jsonText.includes('sample@example.test'));
assert(!jsonText.includes('DEMO-ONLY'));
assert(!jsonText.includes('DEMO-LICENSE'));

result = parse('Plan = Monthly | ExpireDate = 2027-01-01 | DaysLeft = 999');
assert.equal(result.records[0].daysLeft, 19, 'expiry date is the source of truth');
assert(!Core.formatRecord(result.records[0]).includes('999'));

result = parse('Plan = Monthly | Next Renew = [2026-12-22, 2027-01-02]');
assert.equal(result.records[0].daysLeft, null, 'multiple renewal dates are not guessed');
assert.equal(result.records[0].dateIssue, true);
assert.equal(result.records[0].multipleDates, true);

assert.equal(Core.calculateDaysLeft('2026-12-16', NOW), 3);
assert.equal(Core.calculateDaysLeft('2026/12/16', NOW), 3);
assert.equal(Core.calculateDaysLeft('20261216', NOW), 3);
assert.equal(Core.calculateDaysLeft('16 Dec 2026', NOW), 3);
assert.equal(Core.calculateDaysLeft('12/16/2026', NOW, { dateOrder: 'mdy' }), 3);
assert.equal(Core.calculateDaysLeft('16/12/2026', NOW, { dateOrder: 'dmy' }), 3);
assert.equal(Core.calculateDaysLeft('01/02/2027', NOW), null);
assert.equal(Core.parseExpiryDate('01/02/2027').ambiguous, true);

result = parse('Plan = Monthly | ExpireDate = 2026-12-12 | PaymentMethod = CB_PAYPAL');
assert.equal(result.records[0].daysLeft, -1);
assert.equal(Core.expiryStatus(result.records[0].daysLeft), 'expired');
assert.equal(Core.recordStatusLabel(result.records[0]), 'Expired');
assert.equal(result.records[0].paymentMethod, 'CB PayPal');

result = parse('Plan = Monthly | ExpireDate = 2027-01-06&#x20;\\\nPlan = Annual | ExpireDate = 2027-02-06');
assert.equal(result.records.length, 2, 'HTML spacing and trailing line continuations are tolerated');

const summary = Core.serializeRecords(result.records, 'txt');
assert(!summary.includes('Password'));
assert(!summary.includes('License'));
assert(!summary.includes('Token'));



result = parse('{"email":"sample@example.test","password":"DEMO-ONLY","subscription":{"plan":"Family","nextRenew":"2027-01-06","bundle":true}}');
assert.equal(result.records.length, 1, 'nested JSON metadata is flattened safely');
assert.equal(result.records[0].plan, 'Family');
assert.equal(result.records[0].daysLeft, 24);
assert.equal(result.records[0].bundle, true);


for (const label of ['ExpiryDate', 'Expiration', 'Expires', 'Expire Date']) {
  result = parse(`Plan = Monthly | ${label} = 2027-01-06`);
  assert.equal(result.records.length, 1, `${label} alias is recognized`);
  assert.equal(result.records[0].expiryDate, '2027-01-06');
}

result = parse('service\tplan\tstatus\tnextRenew\tbundle\nStreamCo\tFamily\tACTIVE\t2027-01-06\tTrue');
assert.equal(result.detectedFormat, 'tsv');
assert.equal(result.records.length, 1);
assert.equal(result.records[0].service, 'StreamCo');
assert.equal(result.records[0].plan, 'Family');
assert.equal(result.records[0].daysLeft, 24);
assert.equal(result.records[0].bundle, true);

result = parse('Plan = Monthly | ExpireDate = 2027-01-06 | RecoveryHint = DO-NOT-EXPORT');
assert.equal(result.records.length, 1);
assert(!Core.serializeRecords(result.records, 'csv').includes('DO-NOT-EXPORT'));
assert(Core.serializeRecords(result.records, 'json').includes('Upcoming'));

const seventeen = Array.from({ length: 17 }, (_, index) =>
  `Plan = ${index === 5 ? '12 Month' : '1 Month'} | ExpireDate = 2027-01-${String((index % 25) + 1).padStart(2, '0')} | PaymentMethod = PAYPAL | License = DEMO-${index + 1}`
).join('\n');
result = parse(seventeen);
assert.equal(result.records.length, 17, 'a full subscription-only batch keeps every record');
assert(result.records.every(record => !Core.formatRecord(record).includes('DEMO-')));

const disneyBatch = Array.from({ length: 31 }, (_, index) =>
  `${index + 1}. sample${index + 1}@example.test:DEMO-ONLY | Status = ACTIVE | Plan = [${index % 2 ? 'Disney+, Hulu, and ESPN+' : 'Disney Plus Monthly - US - Web'}] | ${index % 3 === 0 ? 'Next Renew = [2027-01-06] | ' : ''}Bundle = ${index % 2 ? 'True' : 'False'}`
).join('\n');
result = parse(disneyBatch);
assert.equal(result.records.length, 31, 'numbered service batches retain every line as a record');
assert.equal(result.stats.sensitiveRecords, 31);
assert(!Core.serializeRecords(result.records, 'json').includes('sample1@example.test'));

result = parse('sample@example.test:DEMO-ONLY | PCKey = DEMO-PC-KEY | Expiry = 2027-01-06');
assert.equal(result.records[0].sensitiveFieldsRedacted, 3);
assert(!Core.serializeRecords(result.records, 'txt').includes('DEMO-PC-KEY'));

console.log('All safe metadata parser tests passed.');
