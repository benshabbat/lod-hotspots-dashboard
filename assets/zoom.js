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

// The claims table opens in a wide dialog: one line per file, every column side by side.
function reimbursementTableHtml(files) {
  var total = files.reduce(function(sum, file) { return sum + (file.cost || 0); }, 0);
  var rows = files.map(function(file, index) {
    return `<tr>
        <td class="zm-num">${index + 1}</td>
        <th scope="row">${file.mapped ? '<span aria-label="במפה">📍</span> ' : ''}${escapeHtml(file.place)}</th>
        <td class="zm-num">${file.cost ? formatShekels(file.cost) : '–'}</td>
        <td><strong>${escapeHtml(file.status)}</strong></td>
        <td>${escapeHtml(file.note || '–')}</td>
        <td class="zm-num">${escapeHtml(file.filed || '–')}</td>
      </tr>`;
  }).join('');
  return `<table class="vr-sol-table zm-claims-table">
      <thead><tr><th scope="col">#</th><th scope="col">מקום</th><th scope="col">עלות ההריסה</th><th scope="col">סטטוס</th><th scope="col">פירוט</th><th scope="col">הוגשה</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td></td><th scope="row">סה״כ ${files.length} תיקים</th><td class="zm-num">${formatShekels(total)}</td><td colspan="3"></td></tr></tfoot>
    </table>`;
}

function openClaimsTable(button) {
  var topic = zoomReport.topics.find(function(item) { return item.key === 'claims'; });
  var dialog = document.getElementById('zmClaimsDialog');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'zmClaimsDialog';
    dialog.className = 'zm-dialog';
    dialog.setAttribute('aria-labelledby', 'zmClaimsDialogTitle');
    dialog.innerHTML = `<div class="zm-dialog-box">
        <header class="zm-dialog-head">
          <div>
            <h3 id="zmClaimsDialogTitle">${topic.icon} ${escapeHtml(topic.title)} – טבלת התיקים</h3>
            <p>${topic.reimbursement.files.length} תיקים · ${escapeHtml(topic.reimbursement.asOf)} · ללא פרטים מזהים</p>
          </div>
          <button type="button" class="zm-dialog-close" aria-label="סגירת הטבלה" onclick="this.closest('dialog').close()">✕</button>
        </header>
        <div class="zm-dialog-body">${reimbursementTableHtml(topic.reimbursement.files)}</div>
        <p class="zm-dialog-foot"><span class="zm-scroll-hint">↔ גוללים את הטבלה הצידה לשאר העמודות, או מסובבים את הטלפון</span>📍 מסומן במפה · "לא צוין": אין כתובת במסמכי התיק · הסכומים בעיגול לשקל</p>
      </div>`;
    // A click on the backdrop lands on the dialog itself, outside the box.
    dialog.addEventListener('click', function(event) { if (event.target === dialog) dialog.close(); });
    document.body.appendChild(dialog);
  }
  dialog.zmOpener = button;
  dialog.onclose = function() { if (dialog.zmOpener) dialog.zmOpener.focus(); };
  dialog.showModal();
}

function demolitionPanelHtml(topic) {
  var d = topic.demolition;
  return `
    ${focusKpisHtml(topic.kpis)}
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
    <div class="vr-bars">${plainBarsHtml(d.year2025.statuses, 'מתוך 17 הצווים שנחתמו ב-2025')}</div>
    <p class="vr-source">הפילוח מתוך 17 הצווים שנחתמו.</p>
    <p class="vr-source">מקור: ${escapeHtml(topic.source)}</p>`;
}

function reimbursementPanelHtml(topic) {
  var r = topic.reimbursement;
  return `
    ${focusKpisHtml(topic.kpis)}
    <div class="vr-hazard-summary en-finding"><strong>ממצא:</strong> ${escapeHtml(r.finding)}</div>
    <h5 class="en-focus-sub">כל התיקים לפי סטטוס · ${escapeHtml(r.asOf)}</h5>
    <div class="vr-bars">${plainBarsHtml(r.statuses, 'תיקי השבת הוצאות הריסה')}</div>
    <p class="vr-source">${escapeHtml(r.statusNote)}</p>
    <button type="button" class="zm-open-table" onclick="openClaimsTable(this)">📋 פתיחת טבלת התיקים · ${r.files.length} תיקים</button>
    <p class="vr-source">מקור: ${escapeHtml(topic.source)}</p>`;
}

function topicPanelHtml(topic) {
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
  (topic.mapPoints || []).forEach(function(row) { parts.push(row[0]); });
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
    : shownPins.length + (topicFilter === 'demolition' || topicFilter === 'claims' ? ' מקומות במפה'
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
    return '• *' + topic.title + '*: ' + topic.kpis.map(function(kpi) { return kpi.value + ' ' + kpi.label; }).join(' · ');
  }).join('\n');
  var damage = report.topics.find(function(topic) { return topic.finding; });
  var text = `📢 *${report.title} – עיריית לוד*\n${report.subtitle}\n\n${lines}\n\n` +
    (damage ? `💡 ${damage.finding}\n\n` : '') +
    `לצפייה בדשבורד: ${window.location.href}`;
  window.open('https://api.whatsapp.com/send?text=' + encodeURIComponent(text), '_blank');
}
