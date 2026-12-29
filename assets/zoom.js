// ---------------------------------------------------------------------------
// Zoom 2026 – topics in focus, a separate area built like the enforcement HQ.
// Data: zoomReport in assets/data.js. Shared helpers (escapeHtml, sectionHead,
// barRowHtml, formatCount) come from assets/vehicles.js and assets/enforcement.js.
// ---------------------------------------------------------------------------

var ZOOM_TOP_ROWS = 15;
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
  var parts = [topic.title, topic.tab];
  (topic.areas || []).forEach(function(row) { parts.push(row[0]); });
  (topic.streets || []).forEach(function(row) { parts.push(row[0]); });
  (topic.claims || []).forEach(function(claim) { parts.push(claim.place, claim.what); });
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
  document.getElementById('legendTitle').innerText = 'מקרא – זום 2026';
  document.getElementById('legendItems').innerHTML = report.topics.map(function(topic) {
    return `<div class="legend-line"><span>${escapeHtml(topic.tab)}</span><div class="legend-icon">${topic.icon}</div></div>`;
  }).join('') + '<div class="legend-note">הנתונים מוצגים בפאנל לפי נושא</div>';
  positionDesktopLegend();

  buildZoomReport();
  attachChartTooltip(document.getElementById('zoomReport'));
  updateZoomVisibility();
  document.getElementById('zoomReport').scrollTop = 0;
  // The data lives in the panel, so phones open on it.
  if (window.innerWidth <= 992) switchTab('list');
}

function leaveZoomModule() {}

function renderZoomChips() {
  var topics = zoomReport.topics;
  var chips = [`<button class="chip active" data-filter="all" onclick="applyFilter(this, 'all')">הכל · ${topics.length} נושאים</button>`];
  topics.forEach(function(topic) {
    chips.push(`<button class="chip" data-filter="topic:${topic.key}" onclick="applyFilter(this, 'topic:${topic.key}')">${topic.icon} ${escapeHtml(topic.tab)} · ${escapeHtml(topic.kpis[0].value)}</button>`);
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
        ${sectionHead(topic.icon, topic.title, topic.kpis[0].value)}
        ${topic.claims ? damagePanelHtml(topic) : requestTopicPanelHtml(topic)}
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
  document.getElementById('visibleCounter').innerText = topicFilter || currentSearch
    ? 'מציג ' + visible + ' מתוך ' + topics.length + ' נושאים'
    : topics.length + ' נושאים';
  fitLodBounds();
}

function shareZoomWhatsApp() {
  var report = zoomReport;
  var lines = report.topics.map(function(topic) {
    return '• *' + topic.title + '*: ' + topic.kpis.map(function(kpi) { return kpi.value + ' ' + kpi.label; }).join(' · ');
  }).join('\n');
  var damage = report.topics.find(function(topic) { return topic.finding; });
  var text = `📢 *${report.title} – עיריית לוד*\n${report.subtitle}\n\n${lines}\n\n` +
    (damage ? `💡 ${damage.finding}\n\n` : '') +
    `לצפייה בדשבורד: ${window.location.href}`;
  window.open('https://api.whatsapp.com/send?text=' + encodeURIComponent(text), '_blank');
}
