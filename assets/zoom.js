// ---------------------------------------------------------------------------
// Zoom 2026 – topics in focus, a separate area built like the enforcement HQ.
// Data: zoomReport in assets/data.js. Shared helpers (escapeHtml, sectionHead,
// barRowHtml, formatCount) come from assets/vehicles.js and assets/enforcement.js.
// ---------------------------------------------------------------------------

var ZOOM_TOP_ROWS = 15;
var ZOOM_PIN_COLOR = '#2563eb';
var zoomLayer = null;
var zoomMarkers = [];
var MONTHS_SHORT = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
var MONTHS_FULL = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
var WEEKDAYS_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
var WEEKDAYS_FULL = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת'];
// Time ranges use a plain hyphen so the numbers keep their order inside Hebrew text.
var HOUR_BANDS_SHORT = ['בוקר\n05-12', 'צהריים\n12-17', 'ערב\n17-21', 'לילה\n21-05'];
var HOUR_BANDS_FULL = ['בוקר, 05:00-12:00', 'צהריים, 12:00-17:00', 'ערב, 17:00-21:00', 'לילה, 21:00-05:00'];
var CLAIM_STAGE_COLORS = { stuck: '#c2410c', progress: '#6a4ce2', follow: '#257de0' };
var CLAIM_STAGE_SHORT = { stuck: 'לא התקדם', lawsuit: 'הגשת כתב תביעה', letter: 'יצא מכתב דרישה', check: 'בדיקת סטטוס' };

function rankedBarsHtml(rows, label) {
  var max = rows[0] ? rows[0][1] : 1;
  return rows.map(function(row, index) {
    return barRowHtml({
      className: index >= ZOOM_TOP_ROWS ? 'en-extra' : '',
      label: row[0],
      share: row[1],
      maxShare: max,
      valueText: formatCount(row[1]),
      reserve: 52,
      color: 'var(--vr-accent)',
      marker: '',
      tipExtra: label
    });
  }).join('');
}

function toggleExtraRows(button) {
  var scope = button.closest('.en-more-scope');
  var expanded = scope.classList.toggle('show-all');
  button.textContent = expanded ? 'הצג פחות' : button.getAttribute('data-more');
}

function formatShekels(value) {
  return '₪' + formatCount(Math.round(value));
}

// Small column chart; every column carries its number.
function columnsHtml(values, labels, fullLabels, extraClass) {
  var max = Math.max.apply(null, values) || 1;
  return `<div class="en-cols ${extraClass || ''}">${values.map(function(value, index) {
    var height = value ? Math.max(Math.round(value / max * 96), 3) : 0;
    return `<div class="en-col" tabindex="0" data-tip-value="${formatCount(value)} פניות" data-tip-label="${escapeHtml(fullLabels[index])}"
        aria-label="${escapeHtml(fullLabels[index])}: ${value} פניות">
        <span class="en-col-value">${formatCount(value)}</span>
        <span class="en-col-bar" style="height:${height}px;"></span>
        <span class="en-col-label">${escapeHtml(labels[index])}</span>
      </div>`;
  }).join('')}</div>`;
}

function focusKpisHtml(kpis) {
  return `<div class="en-kpis">${kpis.map(function(kpi) {
    return `<div class="en-kpi"><strong>${escapeHtml(kpi.value)}</strong><span>${escapeHtml(kpi.label)}</span></div>`;
  }).join('')}</div>`;
}

// A ranked list with its own "show more" button.
function rankedListBlock(title, rows, tipLabel) {
  var extra = Math.max(rows.length - ZOOM_TOP_ROWS, 0);
  return `<div class="en-more-scope">
      <h5 class="en-focus-sub">${escapeHtml(title)}</h5>
      <div class="vr-bars">${rankedBarsHtml(rows, tipLabel)}</div>
      ${extra ? `<button type="button" class="en-more" data-more="הצג עוד ${extra}" onclick="toggleExtraRows(this)">הצג עוד ${extra}</button>` : ''}
    </div>`;
}

function requestTopicPanelHtml(topic) {
  return `
    ${focusKpisHtml(topic.kpis)}
    <h5 class="en-focus-sub">לפי חודש</h5>
    ${columnsHtml(topic.months, MONTHS_SHORT, MONTHS_FULL)}
    <div class="en-focus-pair">
      <div><h5 class="en-focus-sub">לפי יום בשבוע</h5>${columnsHtml(topic.weekdays, WEEKDAYS_SHORT, WEEKDAYS_FULL)}</div>
      <div><h5 class="en-focus-sub">לפי שעות היום</h5>${columnsHtml(topic.hours, HOUR_BANDS_SHORT, HOUR_BANDS_FULL, 'en-cols-bands')}</div>
    </div>
    ${rankedListBlock(topic.areasTitle, topic.areas, topic.title + ' · ' + topic.areasTitle)}
    ${topic.streets ? rankedListBlock(topic.streetsTitle, topic.streets, topic.title + ' · ' + topic.streetsTitle) : ''}
    <p class="vr-source">מקור: ${escapeHtml(topic.source)}</p>`;
}

// Plain bars in the series colour, in the order given (statuses, stages).
function plainBarsHtml(rows, tipLabel) {
  var max = Math.max.apply(null, rows.map(function(row) { return row[1]; })) || 1;
  return rows.map(function(row) {
    return barRowHtml({
      label: row[0],
      share: row[1],
      maxShare: max,
      valueText: formatCount(row[1]),
      reserve: 52,
      color: 'var(--vr-accent)',
      marker: '',
      tipExtra: tipLabel
    });
  }).join('');
}

// ---------------------------------------------------------------------------
// Table dialog: a topic's rows in a wide modal, one line per row, with tabs,
// status filters, search, sortable columns and a CSV download.
// ---------------------------------------------------------------------------

// Every status gets a tone, shown with an icon and its text, never colour alone.
var ZOOM_STATUS_TONE = {
  'הריסה על ידי הוועדה': 'done', 'הריסה עצמית': 'done', 'הריסה עצמית חלקית': 'done',
  'הריסה בידי הרשות האוכפת': 'done', 'הריסה בידי המשטרה': 'done', 'פשרה – נסגר': 'done', 'שולם או נסגר': 'done',
  'פסק דין – בגבייה': 'progress', 'הוגשה – ממתינה להכרעה': 'progress', 'בתהליך הסדרה': 'progress',
  'נחתם – טרם בוצע': 'progress', 'לקראת הגשה': 'progress',
  'עיכוב ביצוע או ממתין לדיון': 'wait', 'ממתינה לתצהיר חתום': 'wait', 'נשלח לבדיקת התובעת': 'wait',
  'בבירור': 'wait', 'נחתם – לא בוצע ב-2025': 'wait',
  'מוקפא – פגמים בצו': 'stuck', 'הנתבע נפטר': 'stuck',
  'לא התקדם': 'stuck', 'הגשת כתב תביעה': 'progress', 'יצא מכתב דרישה': 'wait', 'בדיקת סטטוס': 'wait'
};
var ZOOM_TONE_ICON = { done: '✓', progress: '↻', wait: '⏳', stuck: '⚠', none: '–' };
var zoomTableState = null;

function zoomStatusBadge(status) {
  var tone = ZOOM_STATUS_TONE[status] || 'none';
  return `<span class="zm-badge zm-tone-${tone}"><span aria-hidden="true">${ZOOM_TONE_ICON[tone]}</span>${escapeHtml(status)}</span>`;
}

// "2026-02" → "02/2026", "2025-03-04" → "4.3.2025", "2025" stays.
function zoomFormatDate(value) {
  if (!value) return '';
  var parts = value.split('-');
  if (parts.length === 2) return parts[1] + '/' + parts[0];
  if (parts.length === 3) return Number(parts[2]) + '.' + Number(parts[1]) + '.' + parts[0];
  return value;
}

function zoomTableTabs(topicKey) {
  var topic = zoomReport.topics.find(function(item) { return item.key === topicKey; });
  var mapped = (topic.mapPoints || []).map(function(row) { return row[0]; });
  var place = { key: 'place', label: 'מקום', type: 'place' };
  var status = { key: 'status', label: 'סטטוס', type: 'status' };
  var note = { key: 'note', label: 'פירוט', type: 'text' };
  if (topic.claims) {
    // "23.06.26" → "2026-06-23", so the dates sort.
    var rows = topic.claims.map(function(claim) {
      var d = claim.date.split('.');
      return { date: '20' + d[2] + '-' + d[1] + '-' + d[0], place: claim.place, what: claim.what, cost: claim.amount,
        status: CLAIM_STAGE_SHORT[claim.stage], note: claim.blocker };
    });
    return { topic: topic, noun: 'תיקים', mapped: topic.claims.filter(function(claim) { return claim.lat; }).map(function(claim) { return claim.place; }), tabs: [{
      key: 'claims', label: 'תיקי הדרישה', kpis: topic.kpis, rows: rows,
      columns: [{ key: 'date', label: 'תאריך האירוע', type: 'date' }, place, { key: 'what', label: 'מה נפגע', type: 'text' },
        { key: 'cost', label: 'סכום הדרישה', type: 'money' }, status, { key: 'note', label: 'חסם', type: 'text' }],
      note: 'תיקים שהגיעו לשלב דרישה מתוך ' + topic.kpis[0].value + ' פניות המוקד · "–" בחסם: לא צוין חסם'
    }] };
  }
  if (topic.reimbursement) {
    var r = topic.reimbursement;
    var tabs = [{
      key: 'files', label: 'כל התיקים', kpis: topic.kpis, rows: r.files,
      columns: [place, { key: 'cost', label: 'עלות ההריסה', type: 'money' }, status, note, { key: 'filed', label: 'הוגשה', type: 'date' }],
      note: '"לא צוין": אין כתובת במסמכי התיק · הסכומים בעיגול לשקל · ' + r.asOf
    }];
    if (r.caseReviews) {
      var filingRows = r.caseReviews.map(function(row) {
        return { place: row.place, what: row.what, order: row.order, demolished: row.demolished, letter: row.letter,
          cost: row.cost, status: row.status, note: row.next + (row.demolishedNote ? ' · ההריסה ' + row.demolishedNote : '') };
      });
      var filingTotal = filingRows.reduce(function(sum, row) { return sum + row.cost; }, 0);
      tabs.push({
        key: 'filing', label: 'לקראת הגשה', rows: filingRows,
        kpis: [{ value: String(filingRows.length), label: 'תיקים לקראת הגשה' }, { value: formatShekels(filingTotal), label: 'עלות ההריסה לתביעה' }],
        columns: [place, { key: 'what', label: 'מה נהרס', type: 'text' }, { key: 'order', label: 'צו הריסה', type: 'date' },
          { key: 'demolished', label: 'ביצוע ההריסה', type: 'date' }, { key: 'letter', label: 'מכתב דרישה נמסר', type: 'date' },
          { key: 'cost', label: 'עלות ההריסה', type: 'money' }, status, { key: 'note', label: 'הצעד הבא', type: 'text' }],
        note: 'לפי מסמכי התיקים · מקום ברמת שכונה ותאריכים ברמת חודש · ' + r.asOf
      });
    }
    return { topic: topic, noun: 'תיקים', mapped: mapped, tabs: tabs };
  }
  var d = topic.demolition;
  return { topic: topic, noun: 'צווים', mapped: mapped, tabs: [{
    key: '2026', label: 'צווי 2026', kpis: topic.kpis, rows: d.orders2026,
    columns: [place, status, note, { key: 'cost', label: 'עלות הריסה בידי הוועדה', type: 'money' }],
    note: '"לא צוין": אין כתובת ברשימה · עלות רשומה רק להריסות בידי הוועדה'
  }, {
    key: '2025', label: 'צווי 2025', kpis: d.year2025.kpis, rows: d.year2025.orders,
    columns: [{ key: 'signed', label: 'נחתם', type: 'date' }, status, note],
    note: d.year2025.note
  }] };
}

function openZoomTable(topicKey, opener) {
  var config = zoomTableTabs(topicKey);
  zoomTableState = { config: config, tab: 0, filter: 'all', query: '', sortKey: null, sortDir: 1 };
  var dialog = document.getElementById('zmTableDialog');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'zmTableDialog';
    dialog.className = 'zm-dialog';
    dialog.setAttribute('aria-labelledby', 'zmTableTitle');
    // A click on the backdrop lands on the dialog itself, outside the box.
    dialog.addEventListener('click', function(event) { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', function() { if (dialog.zmOpener) dialog.zmOpener.focus(); });
    document.body.appendChild(dialog);
  }
  var topic = config.topic;
  var tabs = config.tabs.length > 1
    ? `<div class="zm-tabs" role="tablist" aria-label="בחירת רשימה">${config.tabs.map(function(tab, index) {
        return `<button type="button" role="tab" class="zm-tab" data-tab="${index}" onclick="setZoomTableTab(${index})">${escapeHtml(tab.label)} <span class="zm-tab-count">${tab.rows.length}</span></button>`;
      }).join('')}</div>`
    : '';
  dialog.innerHTML = `<div class="zm-dialog-box">
      <header class="zm-dialog-head">
        <span class="zm-dialog-icon" aria-hidden="true">${topic.icon}</span>
        <div class="zm-dialog-titles">
          <h3 id="zmTableTitle">${escapeHtml(zoomTopicHeading(topic))}</h3>
          <p>טבלה · מקום ברמת רחוב או שכונה</p>
        </div>
        <button type="button" class="zm-dialog-close" aria-label="סגירת הטבלה" onclick="this.closest('dialog').close()">✕</button>
      </header>
      ${tabs}
      <div class="zm-dialog-kpis" id="zmTableKpis"></div>
      <div class="zm-toolbar">
        <div class="zm-filter-chips" id="zmTableChips" role="group" aria-label="סינון לפי סטטוס"></div>
        <div class="zm-toolbar-actions">
          <label class="zm-table-search"><span aria-hidden="true">🔍</span>
            <input type="search" id="zmTableSearch" placeholder="חיפוש בכל העמודות" aria-label="חיפוש בטבלה" oninput="setZoomTableQuery(this.value)">
          </label>
          <button type="button" class="zm-csv" onclick="downloadZoomTable()" aria-label="הורדת הטבלה לאקסל">⬇️<span class="zm-csv-label"> הורדה לאקסל</span></button>
        </div>
      </div>
      <div class="zm-dialog-body" id="zmTableBody"></div>
      <footer class="zm-dialog-foot" id="zmTableFoot"></footer>
    </div>`;
  dialog.zmOpener = opener;
  dialog.showModal();
  renderZoomTable();
}

function setZoomTableTab(index) {
  zoomTableState.tab = index;
  zoomTableState.filter = 'all';
  zoomTableState.query = '';
  zoomTableState.sortKey = null;
  document.getElementById('zmTableSearch').value = '';
  renderZoomTable();
}

function setZoomTableFilter(status) {
  zoomTableState.filter = status;
  renderZoomTable();
}

function setZoomTableQuery(value) {
  zoomTableState.query = value.trim().toLowerCase();
  renderZoomTable();
}

function sortZoomTable(key) {
  if (zoomTableState.sortKey === key) zoomTableState.sortDir = -zoomTableState.sortDir;
  else { zoomTableState.sortKey = key; zoomTableState.sortDir = 1; }
  renderZoomTable();
}

function zoomTableMapped() {
  return zoomTableState.config.mapped;
}

// The active tab's rows after search, status filter and sort, each with its list position.
function zoomTableRows() {
  var state = zoomTableState;
  var tab = state.config.tabs[state.tab];
  var statusOrder = [];
  tab.rows.forEach(function(row) { if (statusOrder.indexOf(row.status) === -1) statusOrder.push(row.status); });
  var searched = tab.rows.map(function(row, index) { return { row: row, index: index }; }).filter(function(item) {
    if (!state.query) return true;
    return tab.columns.map(function(column) { return item.row[column.key] || ''; }).join(' ').toLowerCase().indexOf(state.query) !== -1;
  });
  var shown = searched.filter(function(item) { return state.filter === 'all' || item.row.status === state.filter; });
  if (state.sortKey) {
    var column = tab.columns.find(function(col) { return col.key === state.sortKey; });
    shown = shown.slice().sort(function(a, b) {
      var x = a.row[column.key], y = b.row[column.key];
      if (column.type === 'status') { x = statusOrder.indexOf(x); y = statusOrder.indexOf(y); }
      var emptyX = x === undefined || x === null || x === '', emptyY = y === undefined || y === null || y === '';
      if (emptyX || emptyY) return emptyX === emptyY ? a.index - b.index : (emptyX ? 1 : -1);
      if (x < y) return -state.sortDir;
      if (x > y) return state.sortDir;
      return a.index - b.index;
    });
  }
  return { tab: tab, statusOrder: statusOrder, searched: searched, shown: shown };
}

function zoomCellHtml(column, row, mapped) {
  var value = row[column.key];
  if (column.type === 'status') return zoomStatusBadge(value);
  if (column.type === 'money') return value ? formatShekels(value) : '<span class="zm-empty">–</span>';
  if (column.type === 'date') return value ? escapeHtml(zoomFormatDate(value)) : '<span class="zm-empty">–</span>';
  if (column.type === 'place') {
    var pin = mapped.indexOf(value) !== -1 ? '<span class="zm-pin" title="מסומן במפה" aria-label="מסומן במפה">📍</span>' : '';
    return value === 'לא צוין' ? '<span class="zm-empty">לא צוין</span>' : pin + escapeHtml(value);
  }
  return value ? escapeHtml(value) : '<span class="zm-empty">–</span>';
}

function renderZoomTable() {
  var state = zoomTableState;
  var data = zoomTableRows();
  var tab = data.tab;
  var mapped = zoomTableMapped();

  document.querySelectorAll('#zmTableDialog .zm-tab').forEach(function(button) {
    var active = Number(button.getAttribute('data-tab')) === state.tab;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.getElementById('zmTableKpis').innerHTML = tab.kpis.map(function(kpi) {
    return `<div class="zm-dialog-kpi"><strong>${escapeHtml(kpi.value)}</strong><span>${escapeHtml(kpi.label)}</span></div>`;
  }).join('');

  var counts = {};
  data.searched.forEach(function(item) { counts[item.row.status] = (counts[item.row.status] || 0) + 1; });
  var chip = function(value, label, count) {
    var pressed = state.filter === value;
    return `<button type="button" class="zm-filter-chip${pressed ? ' active' : ''}" aria-pressed="${pressed}" ${count ? '' : 'disabled'}
        onclick="setZoomTableFilter(${value === 'all' ? "'all'" : "this.dataset.status"})" data-status="${escapeHtml(value)}">${label} <span>${count}</span></button>`;
  };
  document.getElementById('zmTableChips').innerHTML = chip('all', 'הכל', data.searched.length) + data.statusOrder.map(function(status) {
    var tone = ZOOM_STATUS_TONE[status] || 'none';
    return chip(status, `<i class="zm-dot zm-tone-${tone}" aria-hidden="true">${ZOOM_TONE_ICON[tone]}</i>${escapeHtml(status)}`, counts[status] || 0);
  }).join('');

  var head = '<th scope="col" class="zm-col-index">#</th>' + tab.columns.map(function(column) {
    var sorted = state.sortKey === column.key;
    var aria = sorted ? (state.sortDir === 1 ? 'ascending' : 'descending') : 'none';
    var arrow = sorted ? (state.sortDir === 1 ? '▲' : '▼') : '↕';
    return `<th scope="col" aria-sort="${aria}" class="zm-col-${column.type}"><button type="button" onclick="sortZoomTable('${column.key}')">${escapeHtml(column.label)} <span class="zm-sort" aria-hidden="true">${arrow}</span></button></th>`;
  }).join('');
  var body = data.shown.length ? data.shown.map(function(item) {
    return `<tr><td class="zm-col-index">${item.index + 1}</td>${tab.columns.map(function(column) {
      return `<td class="zm-col-${column.type}">${zoomCellHtml(column, item.row, mapped)}</td>`;
    }).join('')}</tr>`;
  }).join('') : `<tr><td colspan="${tab.columns.length + 1}" class="zm-table-empty">אין שורות שמתאימות לחיפוש או לסינון</td></tr>`;
  document.getElementById('zmTableBody').innerHTML = `<table class="zm-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;

  var moneyColumn = tab.columns.find(function(column) { return column.type === 'money'; });
  var total = moneyColumn ? data.shown.reduce(function(sum, item) { return sum + (item.row[moneyColumn.key] || 0); }, 0) : 0;
  var hasPins = tab.columns.some(function(column) { return column.type === 'place'; });
  document.getElementById('zmTableFoot').innerHTML = `
    <div class="zm-foot-count"><strong>מציג ${data.shown.length} מתוך ${tab.rows.length} ${state.config.noun}</strong>${moneyColumn ? ` · ${escapeHtml(moneyColumn.label)}: <strong>${formatShekels(total)}</strong>` : ''}</div>
    <div class="zm-foot-note"><span class="zm-scroll-hint">↔ גוללים את הטבלה הצידה, או מסובבים את הטלפון · </span>${hasPins ? '📍 מסומן במפה · ' : ''}${escapeHtml(tab.note)}</div>`;
}

// The rows on screen (after filter, search and sort) as a CSV that Excel opens in Hebrew.
function downloadZoomTable() {
  var data = zoomTableRows();
  var columns = data.tab.columns;
  var cell = function(value) {
    var text = value === undefined || value === null ? '' : String(value);
    return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  };
  var lines = [['#'].concat(columns.map(function(column) { return column.label; })).map(cell).join(',')];
  data.shown.forEach(function(item) {
    lines.push([item.index + 1].concat(columns.map(function(column) {
      var value = item.row[column.key];
      return column.type === 'date' ? zoomFormatDate(value) : value;
    })).map(cell).join(','));
  });
  var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  var link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'zoom-2026-' + zoomTableState.config.topic.key + '-' + data.tab.key + '.csv';
  document.body.appendChild(link);
  link.click();
  setTimeout(function() { URL.revokeObjectURL(link.href); link.remove(); }, 0);
}

// A topic with an owner is headed "<topic> – <owner>", as the team names it.
function zoomTopicHeading(topic) {
  return topic.owner ? topic.tab + ' – ' + topic.owner : topic.title;
}

// The panel's call to action that opens a topic's table.
function zoomTableButtonHtml(topicKey, title, detail) {
  return `<button type="button" class="zm-open-table" onclick="openZoomTable('${topicKey}', this)">
      <span class="zm-open-icon" aria-hidden="true">📋</span>
      <span class="zm-open-text"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(detail)}</small></span>
      <span class="zm-open-arrow" aria-hidden="true">←</span>
    </button>`;
}

function demolitionPanelHtml(topic) {
  var d = topic.demolition;
  return `
    ${focusKpisHtml(topic.kpis)}
    ${zoomTableButtonHtml('demolition', 'טבלת הצווים', d.orders2026.length + ' צווי 2026 ו-' + d.year2025.orders.length + ' צווי 2025 · סינון, חיפוש, מיון והורדה')}
    <h5 class="en-focus-sub">צווי 2026 לפי סטטוס</h5>
    <div class="vr-bars">${plainBarsHtml(d.statuses, 'צווי הריסה 2026')}</div>
    <p class="vr-source">${escapeHtml(d.statusNote)}</p>
    <h5 class="en-focus-sub">עלות ההריסות בידי הוועדה</h5>
    ${focusKpisHtml(d.costs)}
    <h5 class="en-focus-sub">צווי 2026 לפי מקום</h5>
    <div class="vr-bars">${plainBarsHtml(d.locations, 'צווי הריסה 2026')}</div>
    <p class="vr-source">${escapeHtml(d.locationNote)}</p>
    <h5 class="en-focus-sub">צווי 2025</h5>
    ${focusKpisHtml(d.year2025.kpis)}
    <div class="vr-bars">${plainBarsHtml(d.year2025.statuses, 'צווי הריסה 2025')}</div>
    <p class="vr-source">${escapeHtml(d.year2025.note)}</p>
    <p class="vr-source">מקור: ${escapeHtml(topic.source)}</p>`;
}

// Files close to filing, as a compact table in the same style as the topic table.
// Two-line cells keep it narrow enough for the side panel.
function caseReviewTableHtml(rows) {
  var total = rows.reduce(function(sum, row) { return sum + (row.cost || 0); }, 0);
  var body = rows.map(function(row) {
    return `<tr>
        <td class="zm-col-place">${escapeHtml(row.place)}<small>${escapeHtml(row.what)}</small></td>
        <td class="zm-col-date">צו&nbsp;${escapeHtml(zoomFormatDate(row.order))}<small>הריסה&nbsp;${escapeHtml(zoomFormatDate(row.demolished))}</small>${row.demolishedNote ? `<small>${escapeHtml(row.demolishedNote)}</small>` : ''}</td>
        <td class="zm-col-money">${formatShekels(row.cost)}</td>
        <td>${zoomStatusBadge(row.status)}<small>${escapeHtml(row.next)}</small></td>
      </tr>`;
  }).join('');
  return `<div class="zm-mini-table" role="region" aria-label="תיקים לקראת הגשה" tabindex="0">
      <table class="zm-table">
        <thead><tr><th scope="col">מקום ומה נהרס</th><th scope="col">צו והריסה</th><th scope="col">עלות</th><th scope="col">סטטוס והצעד הבא</th></tr></thead>
        <tbody>${body}</tbody>
        <tfoot><tr><td colspan="2">סה״כ ${rows.length} תיקים</td><td class="zm-col-money">${formatShekels(total)}</td><td></td></tr></tfoot>
      </table>
    </div>`;
}

function reimbursementPanelHtml(topic) {
  var r = topic.reimbursement;
  return `
    ${focusKpisHtml(topic.kpis)}
    ${zoomTableButtonHtml('claims', 'טבלת התיקים', r.files.length + ' תיקים' + (r.caseReviews ? ', ולשונית ' + r.caseReviews.length + ' תיקים לקראת הגשה' : '') + ' · סינון, חיפוש, מיון והורדה')}
    <div class="vr-hazard-summary en-finding"><strong>ממצא:</strong> ${escapeHtml(r.finding)}</div>
    <h5 class="en-focus-sub">כל התיקים לפי סטטוס · ${escapeHtml(r.asOf)}</h5>
    <div class="vr-bars">${plainBarsHtml(r.statuses, 'תיקי השבת הוצאות הריסה')}</div>
    <p class="vr-source">${escapeHtml(r.statusNote)}</p>
    ${r.caseReviews ? `<h5 class="en-focus-sub">${r.caseReviews.length} תיקים לקראת הגשה</h5>
    ${caseReviewTableHtml(r.caseReviews)}
    <p class="vr-source">מכתבי הדרישה בשני התיקים נמסרו ב-11/2024. לפי מסמכי התיקים: מקום ברמת שכונה ותאריכים ברמת חודש, בלי שמות, מספרי צו או גוש וחלקה.</p>` : ''}
    <p class="vr-source">מקור: ${escapeHtml(topic.source)}</p>`;
}

// Municipal enforcement: exceptional events and updates on actions taken, as cards.
var ZOOM_EVENT_KIND = {
  exceptional: { label: 'אירוע חריג', color: '#6a4ce2' },
  update: { label: 'עדכון', color: '#2563eb' }
};

function zoomEventCardHtml(event) {
  var kind = ZOOM_EVENT_KIND[event.kind];
  var list = function(items) { return items.map(function(text) { return `<li>${escapeHtml(text)}</li>`; }).join(''); };
  var body = event.kind === 'update'
    ? `<div class="zm-event-update"><strong>🔄 עדכון${event.status ? ' · ' + escapeHtml(event.status) : ''}</strong><p>${escapeHtml(event.update)}</p></div>`
    : `<ul class="en-findings">${list(event.findings)}</ul>
       ${event.actions.length ? `<div class="en-actions"><strong>✓ טיפול שבוצע</strong><ul>${list(event.actions)}</ul></div>` : ''}`;
  return `<article class="en-card" style="--cat:${kind.color};">
      <div class="en-card-head">
        <span class="en-card-icon" aria-hidden="true">${event.icon}</span>
        <div class="en-card-copy">
          <h4>${escapeHtml(event.title)}</h4>
          <span class="en-card-loc">📍 ${escapeHtml(event.place)}</span>
        </div>
        <span class="en-cat-tag">${escapeHtml(kind.label)}</span>
      </div>
      ${body}
    </article>`;
}

function inspectionPanelHtml(topic) {
  var exceptional = topic.events.filter(function(event) { return event.kind === 'exceptional'; });
  var updates = topic.events.filter(function(event) { return event.kind === 'update'; });
  return `
    ${focusKpisHtml(topic.kpis)}
    ${exceptional.length ? `<h5 class="en-focus-sub">🚨 אירועים חריגים</h5><div class="en-cards">${exceptional.map(zoomEventCardHtml).join('')}</div>` : ''}
    ${updates.length ? `<h5 class="en-focus-sub">🔄 עדכונים לפעולות שבוצעו</h5><div class="en-cards">${updates.map(zoomEventCardHtml).join('')}</div>` : ''}
    <p class="vr-source">מקור: ${escapeHtml(topic.source)} · בלי שמות, ובעלי תפקידים לפי התפקיד</p>`;
}

function topicPanelHtml(topic) {
  if (topic.events) return inspectionPanelHtml(topic);
  if (topic.demolition) return demolitionPanelHtml(topic);
  if (topic.reimbursement) return reimbursementPanelHtml(topic);
  return topic.claims ? damagePanelHtml(topic) : requestTopicPanelHtml(topic);
}

function damagePanelHtml(topic) {
  var stageData = topic.stages.map(function(stage) {
    var claims = topic.claims.filter(function(claim) { return claim.stage === stage.key; });
    return {
      stage: stage,
      count: claims.length,
      sum: claims.reduce(function(total, claim) { return total + (claim.amount || 0); }, 0)
    };
  });
  var maxCount = Math.max.apply(null, stageData.map(function(item) { return item.count; })) || 1;
  var stageBars = stageData.map(function(item) {
    return barRowHtml({
      label: item.stage.label,
      share: item.count,
      maxShare: maxCount,
      valueText: item.count + ' · ' + formatShekels(item.sum),
      reserve: 104,
      color: CLAIM_STAGE_COLORS[item.stage.tone],
      marker: `<span class="vr-swatch" style="background:${CLAIM_STAGE_COLORS[item.stage.tone]};" aria-hidden="true"></span>`,
      tipExtra: item.count + ' תיקים בסכום ' + formatShekels(item.sum)
    });
  }).join('');
  var toneOf = {};
  topic.stages.forEach(function(stage) { toneOf[stage.key] = stage.tone; });
  var claims = topic.claims.map(function(claim) {
    var tone = toneOf[claim.stage];
    return `<article class="en-claim${claim.blocker ? ' has-blocker' : ''}" style="--stage:${CLAIM_STAGE_COLORS[tone]};">
        <div class="en-claim-head">
          <strong>${escapeHtml(claim.what)} – ${escapeHtml(claim.place)}</strong>
          <span class="en-claim-amount">${claim.amount ? formatShekels(claim.amount) : 'ללא סכום'}</span>
        </div>
        <div class="en-claim-meta">
          <span>📅 ${escapeHtml(claim.date)}</span>
          <span class="en-stage">${escapeHtml(CLAIM_STAGE_SHORT[claim.stage])}</span>
        </div>
        ${claim.blocker ? `<div class="en-claim-blocker"><strong>⚠️ חסם:</strong> ${escapeHtml(claim.blocker)}</div>` : ''}
      </article>`;
  }).join('');
  return `
    ${focusKpisHtml(topic.kpis)}
    ${zoomTableButtonHtml('damage', 'טבלת התיקים', topic.claims.length + ' תיקי דרישה · סינון, חיפוש, מיון והורדה')}
    <div class="vr-hazard-summary en-finding"><strong>ממצא:</strong> ${escapeHtml(topic.finding)}</div>
    <h5 class="en-focus-sub">תיקי דרישה לפי שלב</h5>
    <div class="vr-bars">${stageBars}</div>
    <h5 class="en-focus-sub">חסמים מרכזיים</h5>
    <ul class="vr-rule-list en-blockers">${topic.blockers.map(function(text) { return `<li>${escapeHtml(text)}</li>`; }).join('')}</ul>
    <h5 class="en-focus-sub">התיקים</h5>
    <div class="en-claims">${claims}</div>
    <p class="vr-source">מקור: ${escapeHtml(topic.source)}</p>`;
}

// ---------------------------------------------------------------------------
// Area
// ---------------------------------------------------------------------------

function zoomTopicSearchText(topic) {
  var parts = [topic.title, topic.tab, topic.owner || ''];
  (topic.areas || []).forEach(function(row) { parts.push(row[0]); });
  (topic.streets || []).forEach(function(row) { parts.push(row[0]); });
  (topic.claims || []).forEach(function(claim) { parts.push(claim.place, claim.what); });
  (topic.mapPoints || []).forEach(function(row) { parts.push(row[0]); });
  (topic.events || []).forEach(function(event) {
    parts.push(event.title, event.place, event.status || '', event.update || '');
    parts.push((event.findings || []).join(' '), (event.actions || []).join(' '));
  });
  if (topic.demolition) {
    var d = topic.demolition;
    [d.statuses, d.locations, d.year2025.statuses].forEach(function(rows) {
      rows.forEach(function(row) { parts.push(row[0]); });
    });
    parts.push('הריסה', 'הריסות');
  }
  if (topic.reimbursement) {
    topic.reimbursement.statuses.forEach(function(row) { parts.push(row[0]); });
    topic.reimbursement.files.forEach(function(file) { parts.push(file.place, file.status, file.note || ''); });
    (topic.reimbursement.caseReviews || []).forEach(function(review) {
      parts.push(review.place, review.what, review.status, review.next);
    });
    parts.push('הריסה', 'החזר הוצאות', 'השבת הוצאות', 'תביעה', 'תביעות', 'פסק דין', 'פשרה');
  }
  return parts.join(' ').toLowerCase();
}

function enterZoomModule() {
  var report = zoomReport;
  document.getElementById('headerTitle').innerText = report.title;
  document.getElementById('headerSubtitle').innerText = report.subtitle;
  document.getElementById('sidebarTitle').innerText = report.sidebarTitle;
  document.getElementById('sidebarHint').innerText = report.sidebarHint;
  document.getElementById('searchInput').placeholder = report.searchPlaceholder;
  document.getElementById('mobileEventsLabel').innerText = 'נושאים';
  document.title = 'עיריית לוד | ' + report.title;

  renderZoomChips();
  buildZoomReport();
  attachChartTooltip(document.getElementById('zoomReport'));
  renderZoomMap();
  updateZoomVisibility();
  document.getElementById('zoomReport').scrollTop = 0;
}

function leaveZoomModule() {
  if (zoomLayer) {
    zoomLayer.remove();
    zoomLayer = null;
  }
  zoomMarkers = [];
}

// ---------------------------------------------------------------------------
// Map: one pin per street (or neighbourhood) for the chosen topic; with every
// topic shown, one plain pin per street with the topics listed in its popup.
// Six topics are too many colours to tell apart on a map, so the pins share
// one colour and show one topic at a time.
// ---------------------------------------------------------------------------

function zoomTopicPoints(topic) {
  if (topic.mapPoints) {
    return topic.mapPoints.map(function(row) {
      return { name: row[0], count: row[1], lat: row[2], lng: row[3], statuses: row[4] };
    });
  }
  if (!topic.claims) return [];
  return topic.claims.filter(function(claim) { return claim.lat; }).map(function(claim) {
    return { name: claim.place, count: 1, lat: claim.lat, lng: claim.lng, claim: claim };
  });
}

function zoomPinIcon(size, text, name) {
  return L.divIcon({
    html: `<div class="vehicle-street-pin" style="--zone:${ZOOM_PIN_COLOR}; --zone-ink:#ffffff; --size:${size}px;">
        <span class="street-pin-dot">${text}</span>
        <span class="street-pin-label">${escapeHtml(name)}</span>
      </div>`,
    className: 'leaflet-incident-div-icon vehicle-street-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2 - 2]
  });
}

function zoomPlaceNote(name) {
  return zoomReport.mapAreas.indexOf(name) !== -1
    ? 'הסימון במרכז השכונה, לא כתובת מסוימת'
    : 'הסימון מציין את הרחוב, לא כתובת מסוימת';
}

function zoomPopupHtml(header, title, body, name) {
  return `
    <div class="popup-header vehicle-popup-header" style="--zone:${ZOOM_PIN_COLOR};">
      <span style="font-weight:900; font-size:12.5px;">${header}</span>
    </div>
    <div class="popup-body">
      <div class="popup-title">${escapeHtml(title)}</div>
      <div class="popup-desc">${body}</div>
      <div class="popup-loc">📍 ${escapeHtml(zoomPlaceNote(name))}</div>
    </div>`;
}

// "צו הריסה אחד" / "3 צווי הריסה", from the topic's own unit.
function unitLabel(topic, count) {
  return count === 1 ? topic.mapUnit[0] : count + ' ' + topic.mapUnit[1];
}

// Demolition points carry {status: count}; claim points carry [status, amount] per file.
function unitPopupBody(topic, point) {
  if (Array.isArray(point.statuses)) {
    var files = point.statuses.map(function(row) {
      return escapeHtml(row[0]) + ' · <strong>' + escapeHtml(row[1]) + '</strong>';
    }).join('<br>');
    return `<strong>${escapeHtml(unitLabel(topic, point.count))}</strong><br>${files}`;
  }
  var lines = Object.keys(point.statuses).map(function(status) {
    return escapeHtml(status) + ': <strong>' + point.statuses[status] + '</strong>';
  }).join('<br>');
  return `<strong>${escapeHtml(unitLabel(topic, point.count))}</strong> ברשימת 2026<br>${lines}`;
}

function claimPopupBody(claim) {
  return `<strong>${escapeHtml(claim.what)}</strong> · ${escapeHtml(claim.date)}<br>
    <strong>סכום דרישה:</strong> ${claim.amount ? formatShekels(claim.amount) : 'ללא סכום'}<br>
    <strong>שלב:</strong> ${escapeHtml(CLAIM_STAGE_SHORT[claim.stage])}
    ${claim.blocker ? `<br><strong>חסם:</strong> ${escapeHtml(claim.blocker)}` : ''}`;
}

function addZoomMarker(point, icon, popupHtml, topicKey, searchText) {
  var marker = L.marker([point.lat, point.lng], { icon: icon, title: point.name, riseOnHover: true, zIndexOffset: point.count * 10 });
  marker.zmTopic = topicKey;
  marker.zmSearch = searchText.toLowerCase();
  marker.bindPopup(popupHtml);
  zoomMarkers.push(marker);
}

function renderZoomMap() {
  if (zoomLayer) zoomLayer.remove();
  zoomLayer = L.layerGroup().addTo(map);
  zoomMarkers = [];
  if (!vehiclesZoomListenerReady) {
    vehiclesZoomListenerReady = true;
    map.on('zoomend', updateStreetLabels);
  }

  // One layer of pins per topic, sized against that topic's busiest street.
  var byPlace = {};
  zoomReport.topics.forEach(function(topic) {
    var points = zoomTopicPoints(topic);
    var max = Math.max.apply(null, points.map(function(point) { return point.count; })) || 1;
    points.forEach(function(point) {
      var size = Math.round(24 + 20 * Math.sqrt(point.count / max));
      var body = point.claim
        ? claimPopupBody(point.claim)
        : topic.mapUnit
        ? unitPopupBody(topic, point)
        : `<strong>${escapeHtml(countLabel(point.count))}</strong> ${topic.key === 'noise' ? 'ב-2026' : 'ברשימת 2026'}`;
      var header = topic.icon + ' ' + escapeHtml(topic.title);
      addZoomMarker(point, zoomPinIcon(size, point.claim ? '₪' : formatCount(point.count), point.name),
        zoomPopupHtml(header, point.name, body, point.name), topic.key, point.name + ' ' + topic.title);

      // Group by position: a claim's place and a request's street can be the same point.
      var key = point.lat.toFixed(5) + ',' + point.lng.toFixed(5);
      if (!byPlace[key]) byPlace[key] = { name: point.name, lat: point.lat, lng: point.lng, rows: [], names: [] };
      byPlace[key].names.push(point.name);
      if (!point.claim && byPlace[key].rows.every(function(row) { return row.claim; })) byPlace[key].name = point.name;
      byPlace[key].rows.push({ topic: topic, count: point.count, claim: point.claim });
    });
  });

  // "All topics": one plain pin per place, listing what was reported there.
  Object.values(byPlace).forEach(function(place) {
    var lines = place.rows.map(function(row) {
      var value = row.claim ? 'תיק דרישה · ' + (row.claim.amount ? formatShekels(row.claim.amount) : 'ללא סכום')
        : row.topic.mapUnit ? unitLabel(row.topic, row.count) : countLabel(row.count);
      return `${row.topic.icon} ${escapeHtml(row.topic.tab)}: <strong>${escapeHtml(value)}</strong>`;
    }).join('<br>');
    var search = place.names.join(' ') + ' ' + place.rows.map(function(row) { return row.topic.title; }).join(' ');
    addZoomMarker({ name: place.name, lat: place.lat, lng: place.lng, count: place.rows.length },
      zoomPinIcon(18, '', place.name), zoomPopupHtml('🔍 זום 2026 · ' + place.rows.length + (place.rows.length === 1 ? ' נושא' : ' נושאים'), place.name, lines, place.name),
      'all', search);
  });
  updateStreetLabels();
}

function renderZoomLegend(topic) {
  document.getElementById('legendTitle').innerText = 'מקרא – זום 2026';
  var html = topic && !topic.mapNote
    ? `<div class="legend-note">${escapeHtml(topic.tab)} – הנתונים מוצגים בפאנל, ללא סימונים במפה</div>`
    : topic
    ? `<div class="legend-line"><span>${topic.claims ? 'תיק דרישה' : topic.mapLegend ? topic.mapLegend : 'מספר הפניות ברחוב או בשכונה'}</span>
        <div class="legend-icon" style="background:${ZOOM_PIN_COLOR}; color:#ffffff; border:1px solid ${ZOOM_PIN_COLOR};">${topic.claims ? '₪' : '#'}</div></div>
       <div class="legend-note">${escapeHtml(topic.mapNote)}</div>`
    : `<div class="legend-line"><span>רחוב או שכונה עם פניות</span>
        <div class="legend-icon" style="background:${ZOOM_PIN_COLOR}; border:1px solid ${ZOOM_PIN_COLOR};"></div></div>
       <div class="legend-note">בחרו נושא כדי לראות את מספר הפניות בכל רחוב</div>`;
  var placeNote = topic && !topic.mapNote ? '' : '<div class="legend-note">הסימון מציין רחוב או שכונה, לא כתובת מסוימת</div>';
  document.getElementById('legendItems').innerHTML = html + placeNote;
  positionDesktopLegend();
}

function renderZoomChips() {
  var topics = zoomReport.topics;
  var chips = [`<button class="chip active" data-filter="all" onclick="applyFilter(this, 'all')">הכל · ${topics.length} נושאים</button>`];
  topics.forEach(function(topic) {
    chips.push(`<button class="chip" data-filter="topic:${topic.key}" onclick="applyFilter(this, 'topic:${topic.key}')">${topic.icon} ${escapeHtml(topic.owner ? zoomTopicHeading(topic) : topic.tab)} · ${escapeHtml(topic.kpis[0].value)}</button>`);
  });
  document.getElementById('filterChips').innerHTML = chips.join('');
}

// Picking a topic from the summary tiles works like its chip.
function selectZoomTopic(key) {
  var chip = document.querySelector('#filterChips .chip[data-filter="topic:' + key + '"]');
  applyFilter(chip, 'topic:' + key);
  document.getElementById('zoomReport').scrollTop = 0;
}

function buildZoomReport() {
  var report = zoomReport;
  var tiles = report.topics.map(function(topic) {
    return `<button type="button" class="zm-tile" data-topic="${topic.key}" onclick="selectZoomTopic('${topic.key}')">
        <span class="zm-tile-icon" aria-hidden="true">${topic.icon}</span>
        <strong>${escapeHtml(topic.kpis[0].value)}</strong>
        <span>${escapeHtml(topic.tab)}</span>
        <small>${escapeHtml(topic.kpis[0].label)}</small>
      </button>`;
  }).join('');
  var sections = report.topics.map(function(topic) {
    return `<section class="vr-section en-data zm-topic" id="zm-topic-${topic.key}">
        ${sectionHead(topic.icon, zoomTopicHeading(topic), topic.kpis[0].value)}
        ${topicPanelHtml(topic)}
      </section>`;
  }).join('');
  document.getElementById('zoomReport').innerHTML = `
    <section class="vr-section zm-summary" id="zmSummary">
      ${sectionHead('🔍', 'סיכום לפי נושא', '2026')}
      <div class="zm-tiles">${tiles}</div>
    </section>
    ${sections}
    <div class="no-results" id="zmNoResults"><span class="no-results-icon">🔎</span><strong>לא נמצא נושא מתאים</strong><br>נסו חיפוש אחר</div>`;
}

function updateZoomVisibility() {
  var topics = zoomReport.topics;
  var topicFilter = currentFilter.indexOf('topic:') === 0 ? currentFilter.slice(6) : null;
  var visible = 0;
  topics.forEach(function(topic) {
    var show = (!topicFilter || topic.key === topicFilter)
      && (!currentSearch || zoomTopicSearchText(topic).includes(currentSearch));
    var section = document.getElementById('zm-topic-' + topic.key);
    if (section) section.style.display = show ? '' : 'none';
    var tile = document.querySelector('.zm-tile[data-topic="' + topic.key + '"]');
    if (tile) tile.classList.toggle('active', topic.key === topicFilter);
    if (show) visible += 1;
  });
  var summary = document.getElementById('zmSummary');
  if (summary) summary.style.display = currentSearch ? 'none' : '';
  var empty = document.getElementById('zmNoResults');
  if (empty) empty.style.display = visible ? 'none' : 'block';
  var layerKey = topicFilter || 'all';
  var shownPins = [];
  zoomMarkers.forEach(function(marker) {
    var show = marker.zmTopic === layerKey && (!currentSearch || marker.zmSearch.includes(currentSearch));
    if (show) {
      if (!zoomLayer.hasLayer(marker)) marker.addTo(zoomLayer);
      shownPins.push(marker);
    } else {
      zoomLayer.removeLayer(marker);
    }
  });
  renderZoomLegend(topics.find(function(topic) { return topic.key === topicFilter; }));

  var pinsText = !shownPins.length ? 'ללא סימונים במפה'
    : shownPins.length === 1 ? 'סימון אחד במפה'
    : shownPins.length + (topicFilter === 'demolition' || topicFilter === 'claims' || topicFilter === 'inspection' ? ' מקומות במפה'
      : topicFilter && topicFilter !== 'damage' ? ' רחובות ושכונות במפה' : ' סימונים במפה');
  document.getElementById('visibleCounter').innerText = (topicFilter || currentSearch
    ? 'מציג ' + visible + ' מתוך ' + topics.length + ' נושאים'
    : topics.length + ' נושאים') + ' · ' + pinsText;

  if (shownPins.length && currentSearch) {
    map.fitBounds(L.featureGroup(shownPins).getBounds(), { padding: [80, 80], maxZoom: 16 });
  } else {
    fitLodBounds();
  }
}

function shareZoomWhatsApp() {
  var report = zoomReport;
  var lines = report.topics.map(function(topic) {
    return '• *' + zoomTopicHeading(topic) + '*: ' + topic.kpis.map(function(kpi) { return kpi.value + ' ' + kpi.label; }).join(' · ');
  }).join('\n');
  var damage = report.topics.find(function(topic) { return topic.finding; });
  var text = `📢 *${report.title} – עיריית לוד*\n${report.subtitle}\n\n${lines}\n\n` +
    (damage ? `💡 ${damage.finding}\n\n` : '') +
    `לצפייה בדשבורד: ${window.location.href}`;
  window.open('https://api.whatsapp.com/send?text=' + encodeURIComponent(text), '_blank');
}
