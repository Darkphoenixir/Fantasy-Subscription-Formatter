let motionAnimate = null;
import('https://cdn.jsdelivr.net/npm/motion@15.0.2/+esm')
  .then(motionModule => { motionAnimate = motionModule.animate || null; })
  .catch(() => {
    // Motion is an optional enhancement; the formatter remains fully usable without it.
  });

(function () {
  'use strict';

  const Core = window.FantasyCore;
  if (!Core) throw new Error('FantasyCore failed to load.');

  const state = {
    records: [],
    detectedFormat: 'empty',
    filter: 'all',
    search: '',
    sort: 'soonest',
    toastTimer: null
  };

  const $ = id => document.getElementById(id);
  const refs = {
    input: $('raw-input'),
    inputCount: $('input-count'),
    table: document.querySelector('.records-table'),
    parse: $('parse-btn'),
    paste: $('paste-btn'),
    clear: $('clear-btn'),
    example: $('example-btn'),
    loadFile: $('load-file-btn'),
    file: $('file-input'),
    drop: $('drop-zone'),
    dateOrder: $('date-order'),
    today: $('today-label'),
    resultsCount: $('results-count'),
    resultSubtitle: $('result-subtitle'),
    copyAll: $('copy-all-btn'),
    exportFormat: $('export-format'),
    export: $('export-btn'),
    statTotal: $('stat-total'),
    statExpiring: $('stat-expiring'),
    statExpired: $('stat-expired'),
    statNoExpiry: $('stat-no-expiry'),
    search: $('result-search'),
    sort: $('sort-by'),
    resultsBody: $('results-body'),
    empty: $('empty-state'),
    noFilter: $('no-filter-results'),
    footnote: $('results-footnote'),
    redactionSummary: $('redaction-summary'),
    formatSummary: $('format-summary'),
    toast: $('toast')
  };

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function localDateKey(date) {
    const value = date instanceof Date ? date : new Date();
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function dateOffset(days) {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + days);
    return localDateKey(date);
  }

  function formatToday() {
    refs.today.textContent = new Intl.DateTimeFormat(undefined, {
      weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
    }).format(new Date());
  }

  function updateInputCount() {
    const length = refs.input.value.length;
    refs.inputCount.textContent = `${length.toLocaleString()} character${length === 1 ? '' : 's'}`;
  }

  function showToast(message, isError) {
    clearTimeout(state.toastTimer);
    refs.toast.textContent = message;
    refs.toast.classList.toggle('is-error', Boolean(isError));
    refs.toast.classList.add('is-visible');
    state.toastTimer = setTimeout(() => refs.toast.classList.remove('is-visible'), 2600);
  }

  async function copyText(value, message) {
    if (!value) {
      showToast('There is nothing to copy yet.', true);
      return false;
    }
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
      } else {
        const temporary = document.createElement('textarea');
        temporary.value = value;
        temporary.setAttribute('readonly', '');
        temporary.style.position = 'fixed';
        temporary.style.opacity = '0';
        document.body.appendChild(temporary);
        temporary.select();
        const copied = document.execCommand('copy');
        temporary.remove();
        if (!copied) throw new Error('Clipboard unavailable');
      }
      window.dispatchEvent(new CustomEvent('fantasy:copy'));
      showToast(message || 'Summary copied.');
      return true;
    } catch (_) {
      window.dispatchEvent(new CustomEvent('fantasy:copy-failed'));
      showToast('Clipboard permission was blocked.', true);
      return false;
    }
  }

  function createCell(text, className) {
    const cell = document.createElement('td');
    if (className) cell.className = className;
    cell.textContent = text == null || text === '' ? '\u2014' : String(text);
    return cell;
  }

  function statusFor(record) {
    if (record.dateIssue) return { label: 'Review date', tone: 'warning' };
    if (record.daysLeft != null) {
      if (record.daysLeft < 0) return { label: 'Expired', tone: 'bad' };
      if (record.daysLeft === 0) return { label: 'Expires today', tone: 'warning' };
      if (record.daysLeft <= 7) return { label: 'Expiring soon', tone: 'warning' };
      return { label: 'Upcoming', tone: 'good' };
    }
    const source = String(record.sourceStatus || '').trim();
    if (/^active$/i.test(source)) return { label: 'Active', tone: 'good' };
    if (/expired|cancelled|canceled|inactive/i.test(source)) return { label: source || 'Inactive', tone: 'bad' };
    if (source) return { label: source, tone: 'neutral' };
    return { label: 'No expiry', tone: 'neutral' };
  }

  function daysLabel(record) {
    if (record.dateIssue) return 'Review';
    if (record.daysLeft == null) return '\u2014';
    if (record.daysLeft < 0) return `Expired ${Math.abs(record.daysLeft)}d ago`;
    if (record.daysLeft === 0) return 'Today';
    return `${record.daysLeft} days`;
  }

  function recordTitle(record) {
    return record.service || record.plan || `Record ${record.index}`;
  }

  function recordSubtitle(record) {
    if (record.service && record.plan) return record.plan;
    if (record.credentialDetected || record.sensitiveFieldsRedacted) return 'Sensitive fields discarded';
    if (record.sourceStatus) return `Source status: ${record.sourceStatus}`;
    if (record.dateIssue) return 'Date needs review';
    return 'Subscription metadata';
  }

  function buildRow(record, animationIndex, animateRow) {
    const row = document.createElement('tr');
    row.dataset.recordId = record.id;

    row.appendChild(createCell(String(record.index).padStart(2, '0'), 'record-number'));

    const planCell = document.createElement('td');
    const planWrap = document.createElement('div');
    planWrap.className = 'plan-cell';
    const title = document.createElement('strong');
    title.textContent = recordTitle(record);
    const subtitle = document.createElement('span');
    subtitle.textContent = recordSubtitle(record);
    planWrap.append(title, subtitle);
    planCell.appendChild(planWrap);
    row.appendChild(planCell);

    const statusCell = document.createElement('td');
    const status = statusFor(record);
    const pill = document.createElement('span');
    pill.className = `status-pill ${status.tone}`;
    pill.textContent = status.label;
    statusCell.appendChild(pill);
    row.appendChild(statusCell);

    row.appendChild(createCell(record.dateIssue && record.multipleDates ? 'Multiple dates' : (record.expiryDate || (record.dateIssue ? 'Unclear' : '\u2014')), 'date-cell'));

    const daysCell = createCell(daysLabel(record), 'days-cell');
    if (record.daysLeft != null && record.daysLeft < 0) daysCell.classList.add('is-bad');
    else if (record.daysLeft != null && record.daysLeft <= 7) daysCell.classList.add('is-warning');
    row.appendChild(daysCell);

    row.appendChild(createCell(record.paymentMethod || '\u2014', 'col-payment'));
    row.appendChild(createCell(record.bundle == null ? '\u2014' : (record.bundle ? 'Yes' : 'No'), 'col-bundle'));

    const actionCell = document.createElement('td');
    actionCell.className = 'col-action';
    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.className = 'copy-row-button';
    copyButton.dataset.copyRecord = record.id;
    copyButton.textContent = 'Copy summary';
    copyButton.setAttribute('aria-label', `Copy safe metadata summary for record ${record.index}`);
    actionCell.appendChild(copyButton);
    row.appendChild(actionCell);

    if (animateRow && !reduceMotion && typeof motionAnimate === 'function') {
      motionAnimate(row, { opacity: [0, 1], y: [7, 0] }, {
        duration: 0.22,
        delay: Math.min(animationIndex * 0.018, 0.18),
        ease: [0.22, 0.61, 0.36, 1]
      });
    }
    return row;
  }

  function getVisibleRecords() {
    let records = state.records.slice();
    if (state.filter === 'expiring') records = records.filter(record => record.daysLeft != null && record.daysLeft >= 0 && record.daysLeft <= 7);
    if (state.filter === 'expired') records = records.filter(record => record.daysLeft != null && record.daysLeft < 0);
    if (state.filter === 'no-expiry') records = records.filter(record => record.daysLeft == null && !record.dateIssue);
    if (state.filter === 'issues') records = records.filter(record => record.dateIssue);

    const query = state.search.trim().toLowerCase();
    if (query) {
      records = records.filter(record => [
        record.service, record.plan, record.sourceStatus, record.expiryDate,
        record.paymentMethod, record.billingCycle, record.country, record.region,
        record.price, record.currency, record.bundle == null ? '' : String(record.bundle)
      ].join(' ').toLowerCase().includes(query));
    }

    if (state.sort === 'soonest') {
      records.sort((a, b) => {
        if (a.daysLeft == null && b.daysLeft == null) return a.index - b.index;
        if (a.daysLeft == null) return 1;
        if (b.daysLeft == null) return -1;
        return a.daysLeft - b.daysLeft || a.index - b.index;
      });
    } else if (state.sort === 'latest') {
      records.sort((a, b) => {
        if (a.daysLeft == null && b.daysLeft == null) return a.index - b.index;
        if (a.daysLeft == null) return 1;
        if (b.daysLeft == null) return -1;
        return b.daysLeft - a.daysLeft || a.index - b.index;
      });
    } else {
      records.sort((a, b) => a.index - b.index);
    }
    return records;
  }

  function renderStats() {
    const stats = Core.buildStats(state.records);
    refs.statTotal.textContent = stats.total.toLocaleString();
    refs.statExpiring.textContent = (stats.expiring + stats.today).toLocaleString();
    refs.statExpired.textContent = stats.expired.toLocaleString();
    refs.statNoExpiry.textContent = stats.noExpiry.toLocaleString();
    refs.resultsCount.textContent = stats.total.toLocaleString();
    refs.copyAll.disabled = !stats.total;
    refs.export.disabled = !stats.total;
    refs.resultSubtitle.textContent = stats.total
      ? `${stats.withExpiry} with a calculated expiry date. Sensitive values are excluded from every result.`
      : 'Your parsed subscription metadata will appear here.';

    const sensitiveRecords = stats.sensitiveRecords;
    refs.footnote.hidden = !stats.total;
    refs.redactionSummary.textContent = sensitiveRecords
      ? `Sensitive fields discarded from ${sensitiveRecords} record${sensitiveRecords === 1 ? '' : 's'}.`
      : 'Only supported subscription metadata is retained.';
    refs.formatSummary.textContent = `Detected format: ${state.detectedFormat.toUpperCase()}`;
  }

  function renderRows(animateRows) {
    const visible = getVisibleRecords();
    refs.resultsBody.replaceChildren();
    refs.table.hidden = visible.length === 0;
    refs.empty.hidden = state.records.length > 0;
    refs.noFilter.hidden = state.records.length === 0 || visible.length > 0;

    visible.forEach((record, index) => refs.resultsBody.appendChild(buildRow(record, index, Boolean(animateRows))));
  }

  function render(animateRows) {
    renderStats();
    renderRows(Boolean(animateRows));
    if (animateRows && window.gsap && !reduceMotion) {
      window.gsap.fromTo('.stat-item',
        { y: 5, opacity: 0.72 },
        { y: 0, opacity: 1, duration: 0.22, stagger: 0.035, ease: 'power2.out', clearProps: 'transform' }
      );
    }
  }

  function analyze() {
    window.dispatchEvent(new CustomEvent('fantasy:analyze-start'));
    const input = refs.input.value.trim();
    if (!input) {
      showToast('Paste subscription data first.', true);
      refs.input.focus();
      return;
    }
    const result = Core.parseSubscriptionData(input, {
      dateOrder: refs.dateOrder.value,
      now: new Date()
    });
    state.records = result.records;
    state.detectedFormat = result.detectedFormat;
    window.dispatchEvent(new CustomEvent('fantasy:analyze-complete', { detail: { count: result.records.length, stats: result.stats, format: result.detectedFormat } }));
    state.filter = 'all';
    state.search = '';
    refs.search.value = '';
    document.querySelectorAll('[data-filter]').forEach(button => {
      const active = button.dataset.filter === 'all';
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    render(true);

    if (!state.records.length) {
      showToast('No supported subscription metadata was found.', true);
      return;
    }
    const count = state.records.length;
    const sensitive = result.stats.sensitiveRecords;
    showToast(`${count} record${count === 1 ? '' : 's'} analyzed${sensitive ? `; sensitive fields discarded from ${sensitive}` : ''}.`);
  }

  function clearAll() {
    refs.input.value = '';
    state.records = [];
    state.detectedFormat = 'empty';
    state.filter = 'all';
    state.search = '';
    refs.search.value = '';
    updateInputCount();
    document.querySelectorAll('[data-filter]').forEach(button => {
      const active = button.dataset.filter === 'all';
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    render();
    refs.input.focus();
    window.dispatchEvent(new CustomEvent('fantasy:clear'));
    showToast('Input and results cleared.');
  }

  function exampleText() {
    return [
      `Plan = 1 Month | ExpireDate = ${dateOffset(6)} | PaymentMethod = PayPal`,
      `Plan = 12 Month | ExpireDate = ${dateOffset(24)} | PaymentMethod = CB_CREDITCARD`,
      `sample@example.test:DEMO-ONLY | Code: DEMO-TOKEN | Expiry: ${dateOffset(11)}`,
      `Status = ACTIVE | Plan = [Disney+ Monthly] | Next Renew = [${dateOffset(20)}] | Bundle = True`,
      'sample@example.test:DEMO-ONLY'
    ].join('\n');
  }

  async function pasteFromClipboard() {
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) throw new Error('Clipboard read unavailable');
      refs.input.value = await navigator.clipboard.readText();
      updateInputCount();
      refs.input.focus();
      showToast('Text pasted. Select Analyze records when ready.');
    } catch (_) {
      showToast('Clipboard access is unavailable. Paste directly into the input area.', true);
      refs.input.focus();
    }
  }

  function loadFile(file) {
    if (!file) return;
    const allowed = /\.(txt|csv|tsv|json|log)$/i.test(file.name);
    if (!allowed) {
      showToast('Choose a TXT, CSV, TSV, JSON or LOG file.', true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      refs.input.value = String(reader.result || '');
      refs.file.value = '';
      updateInputCount();
      showToast(`${file.name} loaded locally. Select Analyze records to continue.`);
    };
    reader.onerror = () => showToast('Unable to read that file.', true);
    reader.readAsText(file);
  }

  function downloadFile(content, extension, mimeType) {
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `fantasy-subscription-summary.${extension}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportRecords() {
    if (!state.records.length) return;
    const format = refs.exportFormat.value;
    const content = Core.serializeRecords(state.records, format);
    const mime = format === 'json' ? 'application/json' : (format === 'csv' ? 'text/csv' : 'text/plain');
    downloadFile(content, format, mime);
    window.dispatchEvent(new CustomEvent('fantasy:export', { detail: { format: format } }));
    showToast(`${format.toUpperCase()} summary exported without sensitive fields.`);
  }

  function setFilter(filter) {
    state.filter = filter;
    window.dispatchEvent(new CustomEvent('fantasy:filter', { detail: { filter: filter } }));
    document.querySelectorAll('[data-filter]').forEach(button => {
      const active = button.dataset.filter === filter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    renderRows();
  }

  refs.parse.addEventListener('click', analyze);
  refs.clear.addEventListener('click', clearAll);
  refs.example.addEventListener('click', () => {
    refs.input.value = exampleText();
    updateInputCount();
    refs.input.focus();
    showToast('Example data added. No real account details included.');
  });
  refs.paste.addEventListener('click', pasteFromClipboard);
  refs.loadFile.addEventListener('click', () => refs.file.click());
  refs.file.addEventListener('change', event => loadFile(event.target.files && event.target.files[0]));
  refs.input.addEventListener('input', updateInputCount);
  refs.dateOrder.addEventListener('change', () => {
    if (state.records.length && refs.input.value.trim()) analyze();
  });
  refs.search.addEventListener('input', event => {
    state.search = event.target.value;
    renderRows();
  });
  refs.sort.addEventListener('change', event => {
    state.sort = event.target.value;
    renderRows();
  });
  refs.copyAll.addEventListener('click', () => {
    const content = Core.serializeRecords(state.records, 'txt');
    copyText(content, 'Safe metadata summary copied.');
  });
  refs.export.addEventListener('click', exportRecords);
  document.querySelectorAll('[data-filter]').forEach(button => {
    button.addEventListener('click', () => setFilter(button.dataset.filter));
  });

  refs.resultsBody.addEventListener('click', event => {
    const button = event.target.closest('[data-copy-record]');
    if (!button) return;
    const record = state.records.find(item => item.id === button.dataset.copyRecord);
    if (record) copyText(Core.formatRecord(record), `Record ${record.index} summary copied.`);
  });

  refs.drop.addEventListener('dragover', event => {
    event.preventDefault();
    refs.drop.classList.add('is-dragging');
  });
  refs.drop.addEventListener('dragleave', event => {
    if (!refs.drop.contains(event.relatedTarget)) refs.drop.classList.remove('is-dragging');
  });
  refs.drop.addEventListener('drop', event => {
    event.preventDefault();
    refs.drop.classList.remove('is-dragging');
    const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (file) loadFile(file);
    else if (event.dataTransfer && event.dataTransfer.getData('text/plain')) {
      refs.input.value = event.dataTransfer.getData('text/plain');
      updateInputCount();
    }
  });

  refs.input.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      analyze();
    }
  });

  formatToday();
  updateInputCount();
  render();

  function playIntro() {
    if (!window.gsap || reduceMotion) return;
    window.gsap.timeline({ defaults: { ease: 'power2.out' } })
      .from('.topbar', { y: -7, opacity: 0, duration: 0.28 })
      .from('.intro', { y: 9, opacity: 0, duration: 0.28 }, '-=0.12')
      .from('.input-panel', { y: 10, opacity: 0, duration: 0.3 }, '-=0.12');
  }

  if (document.readyState === 'complete') playIntro();
  else window.addEventListener('load', playIntro, { once: true });
})();

