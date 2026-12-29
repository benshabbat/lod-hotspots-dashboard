// ---------------------------------------------------------------------------
// Zoom 2026 – topics in focus, a separate area built like the enforcement HQ.
// Data: zoomReport in assets/data.js. The topic panels reuse the renderers in
// assets/enforcement.js (requestTopicPanelHtml, damagePanelHtml).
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
        ${topic.claims ? damagePanelHtml(topic, false) : requestTopicPanelHtml(topic, false)}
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
