// Enforcement HQ – hotspots (חמ"ל אכיפה – נקודות חמות לוד).
// A standalone area: the city-watch center's hotspots and handling, and its
// request-distribution figures. Loaded after vehicles.js (shared helpers) and
// before app.js; everything here runs only after app.js has set up the map.

var enforcementLayer = null;
var enforcementMarkers = {};
var enforcementPeriod = 'a';
var enforcementUnit = 'inspection';
var ENFORCEMENT_TOP_ROWS = 15;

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
  var section = button.closest('section');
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
