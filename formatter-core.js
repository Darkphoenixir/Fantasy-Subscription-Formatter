(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FantasyCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DAY_MS = 86400000;
  const MONTHS = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
    apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
    aug: 8, august: 8, sep: 9, sept: 9, september: 9,
    oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
  };

  const FIELD_ALIASES = {
    service: ['service', 'provider', 'provider name', 'platform', 'app', 'product', 'service name'],
    plan: ['plan', 'plan name', 'subscription', 'tier', 'package', 'membership', 'subscription plan'],
    status: ['status', 'account status', 'subscription status', 'membership status', 'state'],
    expiry: ['expiredate', 'expire date', 'expiry', 'expiry date', 'expires', 'expiration', 'expiration date', 'valid until', 'valid thru', 'end date'],
    nextRenew: ['next renew', 'next renewal', 'renewal date', 'renewal', 'renews on', 'next billing date'],
    paymentMethod: ['payment', 'payment method', 'paymentmethod', 'payment provider', 'billing method', 'method'],
    bundle: ['bundle', 'bundle status', 'is bundle', 'bundled'],
    billingCycle: ['billing cycle', 'cycle', 'term'],
    country: ['country', 'market'],
    region: ['region'],
    price: ['price', 'amount', 'cost'],
    currency: ['currency']
  };

  const SENSITIVE_KEYS = new Set([
    'email', 'email address', 'e-mail', 'mail', 'password', 'pass', 'pwd', 'passcode', 'username', 'user name', 'user id',
    'login', 'credential', 'credentials', 'code', 'license', 'license key', 'license code', 'licence', 'key',
    'pckey', 'pc key', 'token', 'access token', 'refresh token', 'auth', 'auth token', 'authorization',
    'cookie', 'session', 'session id', 'secret', 'secret key', 'api key', 'apikey', 'client secret',
    'subscription id', 'customer id', 'order id', 'account id'
  ]);

  function normalizeLabel(label) {
    return String(label || '')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function canonicalField(label) {
    const normalized = normalizeLabel(label);
    for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
      if (aliases.includes(normalized)) return field;
    }
    return null;
  }

  function isSensitiveLabel(label) {
    const normalized = normalizeLabel(label);
    return SENSITIVE_KEYS.has(normalized);
  }

  function decodeEntities(value) {
    return String(value || '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&#x20;/gi, ' ')
      .replace(/&#32;/g, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/g, "'")
      .replace(/&#x([0-9a-f]+);/gi, (entity, hex) => {
        const point = parseInt(hex, 16);
        return point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
      })
      .replace(/&#(\d+);/g, (entity, dec) => {
        const point = parseInt(dec, 10);
        return point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
      });
  }

  function cleanValue(value) {
    return String(value == null ? '' : value)
      .trim()
      .replace(/^\[([\s\S]*)\]$/, '$1')
      .replace(/^"([\s\S]*)"$/, '$1')
      .replace(/^'([\s\S]*)'$/, '$1')
      .replace(/\\\*$/g, '*')
      .replace(/\s+[\u2705\u274c\u2713\u2717]+$/g, '')
      .trim();
  }

  function validDateParts(year, month, day) {
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
    if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) return null;
    const date = new Date(year, month - 1, day, 12, 0, 0, 0);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return date;
  }

  function toIso(date) {
    if (!date) return null;
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseExpiryDate(input, options) {
    const opts = options || {};
    const dateOrder = opts.dateOrder || 'auto';
    const value = cleanValue(input).replace(/^[^0-9A-Za-z]+|[^0-9A-Za-z,./-]+$/g, '');
    if (!value) return { date: null, iso: null, ambiguous: false, invalid: true };

    let match = value.match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
    if (match) {
      const date = validDateParts(Number(match[1]), Number(match[2]), Number(match[3]));
      return { date, iso: toIso(date), ambiguous: false, invalid: !date };
    }

    match = value.match(/\b(\d{4})(\d{2})(\d{2})\b/);
    if (match) {
      const date = validDateParts(Number(match[1]), Number(match[2]), Number(match[3]));
      return { date, iso: toIso(date), ambiguous: false, invalid: !date };
    }

    match = value.match(/\b(\d{1,2})\s+([A-Za-z]{3,9})\.?\s*,?\s+(\d{4})\b/);
    if (match) {
      const month = MONTHS[match[2].toLowerCase()];
      const date = month ? validDateParts(Number(match[3]), month, Number(match[1])) : null;
      return { date, iso: toIso(date), ambiguous: false, invalid: !date };
    }

    match = value.match(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/);
    if (match) {
      const month = MONTHS[match[1].toLowerCase()];
      const date = month ? validDateParts(Number(match[3]), month, Number(match[2])) : null;
      return { date, iso: toIso(date), ambiguous: false, invalid: !date };
    }

    match = value.match(/\b(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})\b/);
    if (match) {
      const a = Number(match[1]);
      const b = Number(match[2]);
      const year = Number(match[3]);
      if (a <= 12 && b <= 12 && a !== b && dateOrder === 'auto') {
        return { date: null, iso: null, ambiguous: true, invalid: false };
      }
      let day;
      let month;
      if (dateOrder === 'mdy') {
        month = a;
        day = b;
      } else if (dateOrder === 'dmy') {
        day = a;
        month = b;
      } else if (a > 12) {
        day = a;
        month = b;
      } else {
        month = a;
        day = b;
      }
      const date = validDateParts(year, month, day);
      return { date, iso: toIso(date), ambiguous: false, invalid: !date };
    }

    return { date: null, iso: null, ambiguous: false, invalid: true };
  }

  function calculateDaysLeft(dateValue, now, options) {
    const parsed = dateValue instanceof Date
      ? { date: dateValue, ambiguous: false, invalid: false }
      : parseExpiryDate(dateValue, options);
    if (!parsed.date || parsed.ambiguous || parsed.invalid) return null;
    const current = now instanceof Date ? now : new Date();
    const todayUtc = Date.UTC(current.getFullYear(), current.getMonth(), current.getDate());
    const expiryUtc = Date.UTC(parsed.date.getFullYear(), parsed.date.getMonth(), parsed.date.getDate());
    return Math.round((expiryUtc - todayUtc) / DAY_MS);
  }

  function expiryStatus(daysLeft) {
    if (daysLeft == null) return 'no-expiry';
    if (daysLeft < 0) return 'expired';
    if (daysLeft === 0) return 'today';
    if (daysLeft <= 7) return 'expiring';
    return 'upcoming';
  }

  function normalizeBoolean(value) {
    const text = String(value || '').toLowerCase();
    if (/\b(true|yes|1|included|bundle)\b/.test(text)) return true;
    if (/\b(false|no|0|not bundled)\b/.test(text)) return false;
    return null;
  }

  function normalizePayment(value) {
    const text = cleanValue(value).replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
    if (!text) return '';
    if (/^cb\s+paypal$/i.test(text)) return 'CB PayPal';
    if (/^cb\s+credit ?card$/i.test(text)) return 'CB Credit Card';
    if (/^credit ?card$/i.test(text)) return 'Credit Card';
    if (/^paypal$/i.test(text)) return 'PayPal';
    return text.replace(/\b\w/g, letter => letter.toUpperCase());
  }

  function countKnownFields(line) {
    const pairs = extractPairs(line);
    return pairs.filter(pair => canonicalField(pair.key)).length;
  }

  function extractPairs(text) {
    const source = String(text || '').replace(
      /\b(ExpireDate|ExpiryDate|Expiry|Expiration|Expires)\s+(?=(?:\[\s*)?(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{8}|\d{1,2}[/.\-]\d{1,2}[/.\-]\d{4}))/gi,
      '$1: '
    );
    const pattern = /(?:^|[|/;\t\u2022\u00b7\u00a6]\s*|\s+)([A-Za-z][A-Za-z0-9 _-]{0,30}?)\s*(?:=|:)\s*(\[[^\]]*\]|"[^\"]*"|'[^']*'|[\s\S]*?)(?=\s*(?:[|/;\t\u2022\u00b7\u00a6]\s*[A-Za-z][A-Za-z0-9 _-]{0,30}\s*(?:=|:)|\s+[A-Za-z][A-Za-z0-9 _-]{0,30}\s*(?:=|:)|$))/g;
    const pairs = [];
    let match;
    while ((match = pattern.exec(source)) !== null) {
      const key = match[1].trim();
      const value = cleanValue(match[2]);
      if (key && value) pairs.push({ key, value });
      if (match[0] === '') pattern.lastIndex += 1;
    }
    return pairs;
  }

  function hasCredentialPair(line) {
    const source = String(line || '').replace(/mailto\\?:/gi, '');
    const email = /[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.exec(source);
    if (!email) return false;
    const before = source.slice(0, email.index);
    if (/email\s*:\s*$/i.test(before)) return false;
    const after = source.slice(email.index + email[0].length);
    return /^\s*(?::|\|)\s*\S+/i.test(after);
  }

  function isSeparatorLine(line) {
    return /^\s*(?:[-_=*~.]{2,}|(?:or|and)\s*)$/i.test(line);
  }

  function isHeadingLine(line) {
    const text = String(line || '').trim();
    if (!text) return true;
    if (/^(?:disney\s*(?:ac|plus)?|or|works smoothly with|notes?)\s*:?$/i.test(text)) return true;
    if (/^works smoothly with\b/i.test(text)) return true;
    return false;
  }

  function cleanLines(input) {
    return decodeEntities(input)
      .replace(/\r/g, '')
      .replace(/\\\s*\n/g, '\n')
      .split('\n')
      .map(line => line.trim())
      .filter(line => !isSeparatorLine(line) && !isHeadingLine(line));
  }

  function createRawRecord(lines) {
    const raw = {
      service: '', plan: '', status: '', expiry: '', nextRenew: '', paymentMethod: '',
      bundle: null, billingCycle: '', country: '', region: '', price: '', currency: '',
      credentialDetected: false, sensitiveFieldsRedacted: 0, unknownFieldsIgnored: 0,
      _sourceText: lines.join(' ')
    };
    lines.forEach(line => {
      if (hasCredentialPair(line)) {
        raw.credentialDetected = true;
        raw.sensitiveFieldsRedacted += 2; // inline email:password pairs contain two discarded fields
      }
      extractPairs(line).forEach(pair => applyPair(raw, pair));
    });
    return raw;
  }

  function applyPair(raw, pair) {
    const key = normalizeLabel(pair.key);
    const value = cleanValue(pair.value);
    if (!value) return;
    if (isSensitiveLabel(key)) {
      raw.sensitiveFieldsRedacted += 1;
      if (['email', 'e-mail', 'mail', 'username', 'login'].includes(key)) raw.credentialDetected = true;
      return;
    }
    const field = canonicalField(key);
    if (!field) {
      raw.unknownFieldsIgnored += 1;
      return;
    }
    if (field === 'bundle') raw.bundle = normalizeBoolean(value);
    else if (field === 'paymentMethod') raw.paymentMethod = normalizePayment(value);
    else raw[field] = value;
  }

  function getDateCandidate(record) {
    if (record.expiry) return { value: record.expiry, source: 'expiry' };
    if (record.nextRenew) return { value: record.nextRenew, source: 'nextRenew' };
    return { value: '', source: '' };
  }

  function extractDateCount(value) {
    const matches = String(value || '').match(/\b(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{8}|\d{1,2}[/.\-]\d{1,2}[/.\-]\d{4})\b/g);
    return matches ? matches.length : 0;
  }

  function finalizeRecord(raw, index, now, options) {
    const candidate = getDateCandidate(raw);
    const dateCount = extractDateCount(candidate.value);
    const multipleDates = dateCount > 1;
    const parsed = candidate.value && !multipleDates ? parseExpiryDate(candidate.value, options) : null;
    const daysLeft = parsed && parsed.date ? calculateDaysLeft(parsed.date, now) : null;
    const dateIssue = multipleDates || (parsed && (parsed.ambiguous || parsed.invalid));
    const sourceStatus = raw.status ? cleanValue(raw.status) : '';
    const result = {
      id: `record-${index + 1}`,
      index: index + 1,
      service: raw.service || '',
      plan: raw.plan || '',
      sourceStatus,
      status: daysLeft == null ? sourceStatus : expiryStatus(daysLeft),
      expiryDate: parsed && parsed.iso ? parsed.iso : '',
      expirySource: candidate.source,
      daysLeft,
      paymentMethod: raw.paymentMethod || '',
      bundle: raw.bundle,
      billingCycle: raw.billingCycle || '',
      country: raw.country || '',
      region: raw.region || '',
      price: raw.price || '',
      currency: raw.currency || '',
      credentialDetected: raw.credentialDetected,
      sensitiveFieldsRedacted: raw.sensitiveFieldsRedacted,
      unknownFieldsIgnored: raw.unknownFieldsIgnored,
      dateIssue: Boolean(dateIssue),
      multipleDates: Boolean(multipleDates),
      warnings: []
    };
    if (multipleDates) result.warnings.push('Multiple dates found; expiry estimate skipped.');
    else if (parsed && parsed.ambiguous) result.warnings.push('Ambiguous date; choose a date order to calculate.');
    else if (parsed && parsed.invalid) result.warnings.push('Expiry date could not be read.');
    if (!candidate.value && /days?\s*left/i.test(raw._sourceText || '')) result.warnings.push('Reported days-left value was ignored because no expiry date was found.');
    if (result.credentialDetected || result.sensitiveFieldsRedacted) result.warnings.push('Sensitive fields were discarded.');
    return result;
  }

  function makeRecordFromObject(object, index, now, options) {
    const raw = {
      service: '', plan: '', status: '', expiry: '', nextRenew: '', paymentMethod: '',
      bundle: null, billingCycle: '', country: '', region: '', price: '', currency: '',
      credentialDetected: false, sensitiveFieldsRedacted: 0, unknownFieldsIgnored: 0, warnings: []
    };
    Object.entries(object || {}).forEach(([key, value]) => {
      if (value == null || typeof value === 'object') return;
      const label = normalizeLabel(key);
      if (isSensitiveLabel(label)) {
        raw.sensitiveFieldsRedacted += 1;
        if (['email', 'e-mail', 'mail', 'username', 'login'].includes(label)) raw.credentialDetected = true;
        return;
      }
      const field = canonicalField(key);
      if (!field) {
        raw.unknownFieldsIgnored += 1;
        return;
      }
      applyPair(raw, { key, value: String(value) });
    });
    return finalizeRecord(raw, index, now, options);
  }

  function flattenJsonObject(value, output) {
    Object.entries(value || {}).forEach(([key, item]) => {
      if (item == null) {
        output[key] = '';
      } else if (Array.isArray(item)) {
        if (item.every(entry => entry == null || ['string', 'number', 'boolean'].includes(typeof entry))) {
          output[key] = item.map(entry => String(entry == null ? '' : entry)).filter(Boolean).join(', ');
        } else {
          item.forEach(entry => {
            if (entry && typeof entry === 'object') flattenJsonObject(entry, output);
          });
        }
      } else if (typeof item === 'object') {
        flattenJsonObject(item, output);
      } else {
        output[key] = item;
      }
    });
    return output;
  }

  function collectJsonObjects(value, output) {
    if (Array.isArray(value)) {
      value.forEach(item => collectJsonObjects(item, output));
      return;
    }
    if (!value || typeof value !== 'object') return;
    const keys = Object.keys(value);
    const recognized = keys.some(key => canonicalField(key) || isSensitiveLabel(key));
    if (recognized) output.push(flattenJsonObject(value, {}));
    else Object.values(value).forEach(item => collectJsonObjects(item, output));
  }

  function parseDelimitedLine(line, delimiter) {
    const cells = [];
    let current = '';
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const char = line[i];
      if (char === '"') {
        if (quoted && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          quoted = !quoted;
        }
      } else if (char === delimiter && !quoted) {
        cells.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    cells.push(current.trim());
    return cells;
  }

  function looksLikeTable(lines) {
    if (lines.length < 2) return false;
    const first = lines[0];
    const delimiter = first.includes('\t') ? '\t' : (first.includes(',') ? ',' : '');
    if (!delimiter) return false;
    const headers = parseDelimitedLine(first, delimiter).map(normalizeLabel);
    return headers.some(header => canonicalField(header) || isSensitiveLabel(header));
  }

  function parseTable(lines, now, options) {
    const delimiter = lines[0].includes('\t') ? '\t' : ',';
    const headers = parseDelimitedLine(lines[0], delimiter);
    const records = [];
    lines.slice(1).forEach(line => {
      if (!line.trim()) return;
      const values = parseDelimitedLine(line, delimiter);
      const object = {};
      headers.forEach((header, index) => { object[header] = values[index] || ''; });
      const record = makeRecordFromObject(object, records.length, now, options);
      if (hasUsefulData(record) || record.credentialDetected) records.push(record);
    });
    return records;
  }

  function hasUsefulData(record) {
    return Boolean(record.service || record.plan || record.sourceStatus || record.expiryDate || record.paymentMethod || record.bundle !== null || record.billingCycle || record.country || record.region || record.price);
  }

  function recordStatusLabel(record) {
    if (record.dateIssue) return 'Review date';
    if (record.daysLeft != null) {
      const status = expiryStatus(record.daysLeft);
      return {
        expired: 'Expired',
        today: 'Expires today',
        expiring: 'Expiring soon',
        upcoming: 'Upcoming'
      }[status] || 'No expiry';
    }
    return record.sourceStatus || 'No expiry';
  }

  function splitTextRecords(lines) {
    const groups = [];
    let current = [];
    let currentKeys = new Set();

    function flush() {
      if (current.length) groups.push(current.slice());
      current = [];
      currentKeys = new Set();
    }

    lines.forEach(line => {
      if (!line) { flush(); return; }
      const pairs = extractPairs(line);
      const keys = pairs.map(pair => normalizeLabel(pair.key));
      const lineHasCredential = hasCredentialPair(line);
      const lineHasMultipleFields = countKnownFields(line) >= 2;
      const lineStartsEmail = /^email\s*:/i.test(line);
      const lineStartsNumbered = /^\d+[.)]\s*/.test(line);
      const repeatedField = keys.some(key => currentKeys.has(key));
      const currentHasCredentials = current.some(item => /^(?:email|password|username)\s*:/i.test(item));

      if (current.length && (lineHasCredential || lineStartsEmail || lineStartsNumbered || (repeatedField && !currentHasCredentials))) flush();
      current.push(line);
      keys.forEach(key => currentKeys.add(key));
      if (lineHasMultipleFields || lineHasCredential) flush();
    });
    flush();
    return groups;
  }

  function parseText(lines, now, options) {
    const records = [];
    splitTextRecords(lines).forEach(group => {
      const raw = createRawRecord(group);
      raw._sourceText = group.join(' ');
      const record = finalizeRecord(raw, records.length, now, options);
      if (hasUsefulData(record) || record.credentialDetected || record.sensitiveFieldsRedacted) records.push(record);
    });
    return records;
  }

  function parseSubscriptionData(input, options) {
    const opts = options || {};
    const now = opts.now instanceof Date ? opts.now : new Date();
    const dateOptions = { dateOrder: opts.dateOrder || 'auto' };
    const text = decodeEntities(input).trim();
    if (!text) return { records: [], stats: buildStats([]), detectedFormat: 'empty' };

    let records = [];
    let detectedFormat = 'text';
    try {
      const parsedJson = JSON.parse(text);
      const objects = [];
      collectJsonObjects(parsedJson, objects);
      if (objects.length) {
        records = objects.map((object, index) => makeRecordFromObject(object, index, now, dateOptions))
          .filter(record => hasUsefulData(record) || record.credentialDetected || record.sensitiveFieldsRedacted);
        detectedFormat = 'json';
      }
    } catch (_) {
      // Continue with delimited or line-oriented parsing.
    }

    if (!records.length) {
      const lines = cleanLines(text);
      const nonEmptyLines = lines.filter(Boolean);
      if (looksLikeTable(nonEmptyLines)) {
        records = parseTable(nonEmptyLines, now, dateOptions);
        detectedFormat = nonEmptyLines[0].includes('\t') ? 'tsv' : 'csv';
      } else {
        records = parseText(lines, now, dateOptions);
      }
    }

    records = records.map((record, index) => ({ ...record, id: `record-${index + 1}`, index: index + 1 }));
    return { records, stats: buildStats(records), detectedFormat };
  }

  function buildStats(records) {
    const stats = {
      total: records.length,
      withExpiry: 0,
      expiring: 0,
      expired: 0,
      today: 0,
      upcoming: 0,
      noExpiry: 0,
      dateIssues: 0,
      sensitiveRecords: 0,
      redactedFields: 0
    };
    records.forEach(record => {
      if (record.daysLeft == null) stats.noExpiry += 1;
      else {
        stats.withExpiry += 1;
        const status = expiryStatus(record.daysLeft);
        if (status === 'expired') stats.expired += 1;
        else if (status === 'today') stats.today += 1;
        else if (status === 'expiring') stats.expiring += 1;
        else stats.upcoming += 1;
      }
      if (record.dateIssue) stats.dateIssues += 1;
      if (record.sensitiveFieldsRedacted > 0 || record.credentialDetected) stats.sensitiveRecords += 1;
      stats.redactedFields += record.sensitiveFieldsRedacted || 0;
    });
    return stats;
  }

  function formatRecord(record) {
    const parts = [`Record ${record.index}`];
    if (record.service) parts.push(`Service: ${record.service}`);
    if (record.plan) parts.push(`Plan: ${record.plan}`);
    parts.push(`Status: ${recordStatusLabel(record)}`);
    if (record.sourceStatus && record.sourceStatus !== recordStatusLabel(record)) parts.push(`Source status: ${record.sourceStatus}`);
    if (record.expiryDate) parts.push(`Expires: ${record.expiryDate}`);
    if (record.daysLeft != null) parts.push(`Days left: ${record.daysLeft}`);
    if (record.paymentMethod) parts.push(`Payment: ${record.paymentMethod}`);
    if (record.bundle !== null && record.bundle !== undefined) parts.push(`Bundle: ${record.bundle ? 'Yes' : 'No'}`);
    if (record.billingCycle) parts.push(`Billing cycle: ${record.billingCycle}`);
    if (record.country) parts.push(`Country: ${record.country}`);
    if (record.region) parts.push(`Region: ${record.region}`);
    if (record.price) parts.push(`Price: ${record.price}${record.currency ? ` ${record.currency}` : ''}`);
    if (record.credentialDetected || record.sensitiveFieldsRedacted) parts.push('Sensitive fields: redacted');
    if (record.dateIssue) parts.push('Date: needs review');
    return parts.join(' | ');
  }

  function serializeRecords(records, format) {
    const safe = (records || []).map(record => ({
      index: record.index,
      service: record.service || '',
      plan: record.plan || '',
      sourceStatus: record.sourceStatus || '',
      status: recordStatusLabel(record),
      expiryDate: record.expiryDate || '',
      daysLeft: record.daysLeft == null ? '' : record.daysLeft,
      paymentMethod: record.paymentMethod || '',
      bundle: record.bundle == null ? '' : (record.bundle ? 'Yes' : 'No'),
      billingCycle: record.billingCycle || '',
      country: record.country || '',
      region: record.region || '',
      price: record.price || '',
      currency: record.currency || '',
      sensitiveFieldsRedacted: record.sensitiveFieldsRedacted > 0 || record.credentialDetected ? 'Yes' : 'No',
      dateIssue: record.dateIssue ? 'Review' : ''
    }));
    const type = String(format || 'txt').toLowerCase();
    if (type === 'json') return JSON.stringify(safe, null, 2);
    if (type === 'csv') {
      if (!safe.length) return '';
      const headers = Object.keys(safe[0]);
      const quote = value => `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;
      return [headers.map(quote).join(','), ...safe.map(row => headers.map(header => quote(row[header])).join(','))].join('\n');
    }
    return (records || []).map(formatRecord).join('\n');
  }

  return {
    parseSubscriptionData,
    parseExpiryDate,
    calculateDaysLeft,
    expiryStatus,
    canonicalField,
    isSensitiveLabel,
    formatRecord,
    serializeRecords,
    buildStats,
    recordStatusLabel
  };
});

