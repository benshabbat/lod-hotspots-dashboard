// Enforcement HQ – hotspots (חמ"ל אכיפה – נקודות חמות לוד).
// A standalone area: the city-watch center's hotspots and handling, and its
// request-distribution figures. Loaded after vehicles.js (shared helpers) and
// before app.js; everything here runs only after app.js has set up the map.

var enforcementLayer = null;
var enforcementMarkers = {};
var enforcementPeriod = 'a';
var enforcementUnit = 'inspection';
var ENFORCEMENT_TOP_ROWS = 15;
var enforcementFocus = 'fireworks';
var MONTHS_SHORT = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
var MONTHS_FULL = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
var WEEKDAYS_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
var WEEKDAYS_FULL = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת'];
// Time ranges use a plain hyphen so the numbers keep their order inside Hebrew text.
var HOUR_BANDS_SHORT = ['בוקר\n05-12', 'צהריים\n12-17', 'ערב\n17-21', 'לילה\n21-05'];
var HOUR_BANDS_FULL = ['בוקר, 05:00-12:00', 'צהריים, 12:00-17:00', 'ערב, 17:00-21:00', 'לילה, 21:00-05:00'];
var CLAIM_STAGE_COLORS = { stuck: '#c2410c', progress: '#6a4ce2', follow: '#257de0' };
var CLAIM_STAGE_SHORT = { stuck: 'לא התקדם', lawsuit: 'הגשת כתב תביעה', letter: 'יצא מכתב דרישה', check: 'בדיקת סטטוס' };

function formatCount(value) {
  return Number(value).toLocaleString('en-US');
}

function enforcementCategory(key) {
  return enforcementReport.categories[key];
}

function findHotspot(id) {
  return enforcementReport.hotspots.find(function(item) { return item.id === id; });
}

function hotspotSearchText(item) {
  return [item.title, item.location, enforcementCategory(item.category).title]
    .concat(item.findings, item.actions, [item.recommendation]).join(' ').toLowerCase();
}

function hotspotMapsUrl(item) {
  return 'https://www.google.com/maps/search/?api=1&query=' + item.lat + ',' + item.lng;
}

// ---------------------------------------------------------------------------
// Enter / leave
// ---------------------------------------------------------------------------

function enterEnforcementModule() {
  var report = enforcementReport;
  document.getElementById('headerTitle').innerText = report.title;
  document.getElementById('headerSubtitle').innerText = report.subtitle;
  document.getElementById('sidebarTitle').innerText = report.sidebarTitle;
  document.getElementById('sidebarHint').innerText = report.sidebarHint;
  document.getElementById('searchInput').placeholder = report.searchPlaceholder;
  document.getElementById('mobileEventsLabel').innerText = 'נקודות חמות';
  document.title = 'עיריית לוד | ' + report.title;

  renderEnforcementChips();
  renderEnforcementLegend();
  renderEnforcementMap();
  buildEnforcementReport();
  attachChartTooltip(document.getElementById('enforcementReport'));
  updateEnforcementVisibility();
  document.getElementById('enforcementReport').scrollTop = 0;
}

function leaveEnforcementModule() {
  if (enforcementLayer) {
    enforcementLayer.remove();
    enforcementLayer = null;
  }
  enforcementMarkers = {};
}

// ---------------------------------------------------------------------------
// Map: one labelled pin per hotspot that has a location
// ---------------------------------------------------------------------------

function renderEnforcementMap() {
  leaveEnforcementModule();
  enforcementLayer = L.layerGroup().addTo(map);
  var isMobile = window.innerWidth <= 600;

  enforcementReport.hotspots.forEach(function(item) {
    if (item.lat === null) return;
    var category = enforcementCategory(item.category);
    var iconHtml = `
      <div class="custom-incident-pin en-pin" style="--cat:${category.color};">
        <div class="pin-radar-ring"></div>
        <div class="pin-badge-container">
          <div class="pin-icon-circle">${item.icon}</div>
          <div class="pin-texts">
            <div class="pin-title-row">
              <span class="pin-day-badge en-cat-badge">${escapeHtml(category.title)}</span>
              <span class="pin-title-text">${escapeHtml(item.pinTitle || item.title)}</span>
            </div>
            <div class="pin-event-text">${escapeHtml(item.location)}</div>
          </div>
        </div>
      </div>`;
    var icon = L.divIcon({
      html: iconHtml,
      className: 'leaflet-incident-div-icon en-marker-icon',
      iconSize: isMobile ? [36, 36] : [200, 44],
      iconAnchor: isMobile ? [18, 18] : [100, 22],
      popupAnchor: [0, -22]
    });

    var details = item.findings.map(function(text) { return '• ' + escapeHtml(text); }).join('<br>');
    if (item.actions.length) {
      details += '<br><strong>טיפול:</strong> ' + escapeHtml(item.actions.join(' '));
    }
    var popupHtml = `
      <div class="popup-header en-popup-header" style="--cat:${category.color};">
        <span style="font-weight:900; font-size:12.5px;">${category.icon} ${escapeHtml(category.title)}</span>
        <span style="font-size:16px;">${item.icon}</span>
      </div>
      <div class="popup-body">
        <div class="popup-title">${escapeHtml(item.title)}</div>
        <div class="popup-loc">📍 ${escapeHtml(item.location)}</div>
        <div class="popup-desc">${details}</div>
        <div class="popup-actions">
          <a href="${hotspotMapsUrl(item)}" target="_blank" rel="noopener" class="popup-btn">📍 Google Maps</a>
        </div>
      </div>`;

    var marker = L.marker([item.lat, item.lng], { icon: icon, title: item.title, riseOnHover: true });
    marker.on('click', function(clickEvent) {
      L.DomEvent.stopPropagation(clickEvent);
      selectHotspot(item.id, 'map');
    });
    marker.bindPopup(popupHtml, { maxWidth: 320 });
    marker.addTo(enforcementLayer);
    enforcementMarkers[item.id] = marker;
  });
}

function selectHotspot(id, source) {
  var item = findHotspot(id);
  if (!item) return;
  clearActiveRow();
  var card = document.getElementById('en-card-' + id);
  if (card) {
    card.classList.add('vr-active');
    if (source === 'map') card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  var marker = enforcementMarkers[id];
  if (!marker) return;
  if (!enforcementLayer.hasLayer(marker)) {
    currentFilter = 'all';
    currentSearch = '';
    document.getElementById('searchInput').value = '';
    document.getElementById('searchClear').style.display = 'none';
    document.querySelectorAll('.chip').forEach(function(chip) {
      chip.classList.toggle('active', chip.getAttribute('data-filter') === 'all');
    });
    updateEnforcementVisibility({ keepView: true });
  }
  var pinElement = marker.getElement();
  if (pinElement) pinElement.classList.add('selected-pin');
  map.setView(marker.getLatLng(), 16, { animate: true });

  if (window.innerWidth <= 992) {
    openHotspotDrawer(item);
    if (source === 'table') switchTab('map');
  } else {
    marker.openPopup();
  }
}

function openHotspotDrawer(item) {
  var category = enforcementCategory(item.category);
  document.getElementById('drawerTitle').textContent = item.icon + ' ' + item.title;
  document.getElementById('drawerLoc').textContent = '📍 ' + item.location + ' · ' + category.title;
  var desc = item.findings.map(function(text) { return '• ' + escapeHtml(text); }).join('<br>');
  if (item.actions.length) desc += '<br><strong>טיפול:</strong> ' + escapeHtml(item.actions.join(' '));
  document.getElementById('drawerDesc').innerHTML = desc;
  document.getElementById('drawerGmapsBtn').href = hotspotMapsUrl(item);
  document.getElementById('drawerWazeBtn').style.display = 'none';
  document.getElementById('mobileDrawer').style.display = 'block';
}

// ---------------------------------------------------------------------------
// Filter chips & legend
// ---------------------------------------------------------------------------

function renderEnforcementChips() {
  var report = enforcementReport;
  var chips = [`<button class="chip active" data-filter="all" onclick="applyFilter(this, 'all')">הכל · ${report.hotspots.length}</button>`];
  Object.keys(report.categories).forEach(function(key) {
    var count = report.hotspots.filter(function(item) { return item.category === key; }).length;
    if (!count) return;
    var category = report.categories[key];
    chips.push(`<button class="chip" data-filter="cat:${key}" onclick="applyFilter(this, 'cat:${key}')">
      <span class="chip-dot" style="background:${category.color};" aria-hidden="true"></span>${category.icon} ${escapeHtml(category.title)} · ${count}</button>`);
  });
  document.getElementById('filterChips').innerHTML = chips.join('');
  positionDesktopLegend();
}

function renderEnforcementLegend() {
  document.getElementById('legendTitle').innerText = 'מקרא – חמ״ל אכיפה';
  var report = enforcementReport;
  var html = Object.keys(report.categories).map(function(key) {
    var category = report.categories[key];
    return `<div class="legend-line"><span>${escapeHtml(category.title)}</span>
      <div class="legend-icon" style="background:${category.color}; color:#ffffff; border:1px solid ${category.color};">${category.icon}</div></div>`;
  }).join('');
  html += '<div class="legend-note">הסימון מציין רחוב או אזור, לא כתובת מסוימת</div>';
  document.getElementById('legendItems').innerHTML = html;
  positionDesktopLegend();
}

// ---------------------------------------------------------------------------
// Sidebar report
// ---------------------------------------------------------------------------

function hotspotCardHtml(item) {
  var category = enforcementCategory(item.category);
  var located = item.lat !== null;
  var interactive = located
    ? ` tabindex="0" role="button" onclick="selectHotspot('${item.id}', 'table')"
        onkeydown="if(event.key === 'Enter' || event.key === ' '){ event.preventDefault(); selectHotspot('${item.id}', 'table'); }"`
    : '';
  var findings = item.findings.map(function(text) { return `<li>${escapeHtml(text)}</li>`; }).join('');
  var actions = item.actions.length
    ? `<div class="en-actions"><strong>✓ טיפול שבוצע</strong><ul>${item.actions.map(function(text) { return `<li>${escapeHtml(text)}</li>`; }).join('')}</ul></div>`
    : '';
  var recommendation = item.recommendation
    ? `<div class="en-recommendation"><strong>המלצה להמשך טיפול:</strong> ${escapeHtml(item.recommendation)}</div>`
    : '';
  return `
    <article class="en-card${located ? ' is-clickable' : ''}" id="en-card-${item.id}" data-category="${item.category}"
      data-search="${escapeHtml(hotspotSearchText(item))}" style="--cat:${category.color};"${interactive}>
      <div class="en-card-head">
        <span class="en-card-icon" aria-hidden="true">${item.icon}</span>
        <div class="en-card-copy">
          <h4>${escapeHtml(item.title)}</h4>
          <span class="en-card-loc">📍 ${escapeHtml(item.location)}${located ? '' : ' · ללא סימון במפה'}</span>
        </div>
        <span class="en-cat-tag">${escapeHtml(category.title)}</span>
      </div>
      <ul class="en-findings">${findings}</ul>
      ${actions}
      ${recommendation}
    </article>`;
}

function segmentedControl(name, options, active) {
  return `<div class="en-seg" role="group">${options.map(function(option) {
    var isActive = option.value === active;
    return `<button type="button" class="en-seg-btn${isActive ? ' active' : ''}" aria-pressed="${isActive}"
      onclick="setEnforcementOption('${name}', '${option.value}')">${escapeHtml(option.label)}</button>`;
  }).join('')}</div>`;
}

function setEnforcementOption(name, value) {
  if (name === 'focus') {
    enforcementFocus = value;
    renderFocusPanel();
    return;
  }
  if (name === 'period') enforcementPeriod = value;
  if (name === 'unit') enforcementUnit = value;
  renderEnforcementCharts();
}

function changeLabel(current, previous) {
  if (!previous) return { text: 'חדש', cls: 'flat' };
  var change = Math.round((current - previous) / previous * 100);
  if (change === 0) return { text: 'ללא שינוי', cls: 'flat' };
  return { text: (change > 0 ? '▲ ' : '▼ ') + Math.abs(change) + '%', cls: change > 0 ? 'up' : 'down' };
}

// Paired bars per topic: this year (accent) against last year (gray), same scale.
function topicComparisonHtml(rows) {
  var sorted = rows.slice().sort(function(a, b) { return b[1] - a[1]; });
  var max = Math.max.apply(null, sorted.map(function(row) { return Math.max(row[1], row[2]); }));
  return sorted.map(function(row) {
    var change = changeLabel(row[1], row[2]);
    var r1 = (row[1] / max).toFixed(4), r2 = (row[2] / max).toFixed(4);
    return `<div class="vr-bar-row en-cmp-row" tabindex="0"
        data-tip-value="${formatCount(row[1])} ב-2026" data-tip-label="${escapeHtml(row[0])}"
        data-tip-extra="2025: ${formatCount(row[2])} · ${escapeHtml(change.text)}"
        aria-label="${escapeHtml(row[0])}: 2026 ${formatCount(row[1])}, 2025 ${formatCount(row[2])}">
        <div class="vr-bar-head"><span class="vr-bar-name">${escapeHtml(row[0])}</span><span class="en-delta ${change.cls}">${escapeHtml(change.text)}</span></div>
        <div class="en-bar-line"><span class="en-bar y-now" style="width:calc((100% - 60px) * ${r1});"></span><span class="en-bar-value">${formatCount(row[1])}</span></div>
        <div class="en-bar-line"><span class="en-bar y-prev" style="width:calc((100% - 60px) * ${r2});"></span><span class="en-bar-value muted">${formatCount(row[2])}</span></div>
      </div>`;
  }).join('');
}

function rankedBarsHtml(rows, label) {
  var max = rows[0] ? rows[0][1] : 1;
  return rows.map(function(row, index) {
    return barRowHtml({
      className: index >= ENFORCEMENT_TOP_ROWS ? 'en-extra' : '',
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
  var section = button.closest('.en-more-scope') || button.closest('section');
  var expanded = section.classList.toggle('show-all');
  button.textContent = expanded ? 'הצג פחות' : button.getAttribute('data-more');
}

function renderEnforcementCharts() {
  var report = enforcementReport;
  var period = report.periods[enforcementPeriod];
  var unit = report.topics[enforcementUnit];
  var rows = unit[enforcementPeriod];
  var totalNow = rows.reduce(function(sum, row) { return sum + row[1]; }, 0);
  var totalPrev = rows.reduce(function(sum, row) { return sum + row[2]; }, 0);
  var totalChange = changeLabel(totalNow, totalPrev);

  document.getElementById('enPeriodControl').innerHTML = segmentedControl('period',
    Object.keys(report.periods).map(function(key) { return { value: key, label: report.periods[key].label }; }), enforcementPeriod);
  document.getElementById('enUnitControl').innerHTML = segmentedControl('unit',
    Object.keys(report.topics).map(function(key) { return { value: key, label: report.topics[key].title }; }), enforcementUnit);

  document.getElementById('enTopicTotals').innerHTML = `
    <div class="en-total"><span>2026</span><strong>${formatCount(totalNow)}</strong></div>
    <div class="en-total prev"><span>2025</span><strong>${formatCount(totalPrev)}</strong></div>
    <div class="en-total change"><span>שינוי</span><strong class="en-delta ${totalChange.cls}">${escapeHtml(totalChange.text)}</strong></div>`;
  document.getElementById('enTopicBars').innerHTML = topicComparisonHtml(rows);
  document.getElementById('enTopicSub').textContent = 'פניות ' + unit.title + ' לפי נושא · ' + period.label + ' · 2026 מול 2025';

  [['neighborhoods', 'enNeighborhoodBars', 'שכונות', 'פניות פיקוח בשכונה'], ['streets', 'enStreetBars', 'רחובות', 'פניות פיקוח ברחוב']].forEach(function(spec) {
    var list = report[spec[0]][enforcementPeriod];
    var container = document.getElementById(spec[1]);
    container.innerHTML = rankedBarsHtml(list, spec[3] + ' · ' + period.label);
    var section = container.closest('section');
    section.classList.remove('show-all');
    var more = section.querySelector('.en-more');
    var extra = Math.max(list.length - ENFORCEMENT_TOP_ROWS, 0);
    more.style.display = extra ? '' : 'none';
    more.setAttribute('data-more', 'הצג עוד ' + extra + ' ' + spec[2]);
    more.textContent = more.getAttribute('data-more');
    section.querySelector('.en-period-note').textContent = period.label + ' · 2026';
  });
}

// ---------------------------------------------------------------------------
// Topics in focus: fireworks, violence, damage to municipal property
// ---------------------------------------------------------------------------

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
  var extra = Math.max(rows.length - ENFORCEMENT_TOP_ROWS, 0);
  return `<div class="en-more-scope">
      <h5 class="en-focus-sub">${escapeHtml(title)}</h5>
      <div class="vr-bars">${rankedBarsHtml(rows, tipLabel)}</div>
      ${extra ? `<button type="button" class="en-more" data-more="הצג עוד ${extra}" onclick="toggleExtraRows(this)">הצג עוד ${extra}</button>` : ''}
    </div>`;
}

function requestTopicPanelHtml(topic) {
  return `
    <h4 class="en-focus-title">${topic.icon} ${escapeHtml(topic.title)}</h4>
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
    <h4 class="en-focus-title">${topic.icon} ${escapeHtml(topic.title)}</h4>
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

function renderFocusPanel() {
  var topics = enforcementReport.focusTopics || [];
  var topic = topics.find(function(item) { return item.key === enforcementFocus; }) || topics[0];
  if (!topic) return;
  enforcementFocus = topic.key;
  document.getElementById('enFocusControl').innerHTML = segmentedControl('focus', topics.map(function(item) {
    return { value: item.key, label: item.icon + ' ' + item.tab + ' · ' + item.kpis[0].value };
  }), topic.key);
  var panel = document.getElementById('enFocusPanel');
  panel.closest('section').classList.remove('show-all');
  panel.innerHTML = topic.claims ? damagePanelHtml(topic) : requestTopicPanelHtml(topic);
}

function buildEnforcementReport() {
  var report = enforcementReport;
  var routine = report.routine;
  var container = document.getElementById('enforcementReport');

  container.innerHTML = `
    <section class="vr-section en-routine">
      ${sectionHead('🎥', routine.title, 'מוקד רואה')}
      <p class="vr-hazard-lead">${escapeHtml(routine.lead)}</p>
      <ul class="vr-rule-list en-routine-list">${routine.items.map(function(text) { return `<li>${escapeHtml(text)}</li>`; }).join('')}</ul>
      <div class="vr-solutions-summary"><strong>דגש מרכזי:</strong> ${escapeHtml(routine.focus)}</div>
    </section>

    <section class="vr-section en-hotspots">
      ${sectionHead('🔥', 'נקודות חמות / אירועים חריגים', report.hotspots.length + ' דיווחים')}
      <div class="en-cards">${report.hotspots.map(hotspotCardHtml).join('')}</div>
      <div class="no-results" id="enNoResults"><span class="no-results-icon">🔎</span><strong>לא נמצאו נקודות חמות</strong><br>נסו חיפוש או מסנן אחר</div>
    </section>

    <section class="vr-section en-data">
      ${sectionHead('📊', 'פניות לפי נושא', 'נתוני המוקד')}
      <div class="en-controls">
        <div id="enPeriodControl"></div>
        <div id="enUnitControl"></div>
      </div>
      <p class="vr-section-sub" id="enTopicSub"></p>
      <div class="en-totals" id="enTopicTotals"></div>
      <div class="vr-legend">
        <span><i class="en-key y-now" aria-hidden="true"></i>2026</span>
        <span><i class="en-key y-prev" aria-hidden="true"></i>2025</span>
      </div>
      <div class="vr-bars" id="enTopicBars"></div>
    </section>

    <section class="vr-section en-data en-focus">
      ${sectionHead('🎯', 'נושאים בפוקוס – 2026', 'נתוני המוקד')}
      <div class="en-controls"><div id="enFocusControl"></div></div>
      <div id="enFocusPanel"></div>
    </section>

    <section class="vr-section en-data">
      ${sectionHead('🏘️', 'פניות פיקוח לפי שכונה', 'נתוני המוקד')}
      <p class="vr-section-sub en-period-note"></p>
      <div class="vr-bars" id="enNeighborhoodBars"></div>
      <button type="button" class="en-more" onclick="toggleExtraRows(this)"></button>
    </section>

    <section class="vr-section en-data">
      ${sectionHead('📍', 'פניות פיקוח לפי רחוב', 'נתוני המוקד')}
      <p class="vr-section-sub en-period-note"></p>
      <div class="vr-bars" id="enStreetBars"></div>
      <button type="button" class="en-more" onclick="toggleExtraRows(this)"></button>
    </section>
  `;
  renderEnforcementCharts();
  renderFocusPanel();
}

// ---------------------------------------------------------------------------
// Filtering (category chips + search) for cards and pins
// ---------------------------------------------------------------------------

function updateEnforcementVisibility(options) {
  var keepView = options && options.keepView;
  var categoryFilter = currentFilter.indexOf('cat:') === 0 ? currentFilter.slice(4) : null;
  var visible = 0;
  var visibleMarkers = [];

  enforcementReport.hotspots.forEach(function(item) {
    var show = (!categoryFilter || item.category === categoryFilter)
      && (!currentSearch || hotspotSearchText(item).includes(currentSearch));
    var card = document.getElementById('en-card-' + item.id);
    if (card) card.style.display = show ? '' : 'none';
    if (show) visible += 1;
    var marker = enforcementMarkers[item.id];
    if (!marker) return;
    if (show) {
      if (!enforcementLayer.hasLayer(marker)) marker.addTo(enforcementLayer);
      visibleMarkers.push(marker);
    } else {
      enforcementLayer.removeLayer(marker);
    }
  });

  var total = enforcementReport.hotspots.length;
  var located = Object.keys(enforcementMarkers).length;
  document.getElementById('enNoResults').style.display = visible ? 'none' : 'block';
  document.getElementById('visibleCounter').innerText = categoryFilter || currentSearch
    ? 'מציג ' + visible + ' מתוך ' + total + ' דיווחים'
    : total + ' דיווחים · ' + located + ' במפה';

  if (keepView) return;
  if (visibleMarkers.length && (categoryFilter || currentSearch)) {
    map.fitBounds(L.featureGroup(visibleMarkers).getBounds(), { padding: [80, 80], maxZoom: 16 });
  } else if (!categoryFilter && !currentSearch) {
    fitLodBounds();
  }
}

// ---------------------------------------------------------------------------
// WhatsApp summary
// ---------------------------------------------------------------------------

function shareEnforcementWhatsApp() {
  var report = enforcementReport;
  var lines = report.hotspots.map(function(item) {
    return '• *' + item.title + '* (' + item.location + ')';
  }).join('\n');
  var stadium = findHotspot('stadium');
  var text = `📢 *${report.title} – עיריית לוד*\n${report.subtitle}\n\n` +
    `🔥 *נקודות חמות / אירועים חריגים:*\n${lines}\n\n` +
    (stadium && stadium.recommendation ? `💡 המלצה – האצטדיון העירוני: ${stadium.recommendation}\n\n` : '') +
    `לצפייה בדשבורד: ${window.location.href}`;
  window.open('https://api.whatsapp.com/send?text=' + encodeURIComponent(text), '_blank');
}
