// ---------------------------------------------------------------------------
// Zoom 2026 – a separate area of the dashboard, built like the enforcement HQ.
// Data: zoomReport in assets/data.js.
// ---------------------------------------------------------------------------

function enterZoomModule() {
  var report = zoomReport;
  document.getElementById('headerTitle').innerText = report.title;
  document.getElementById('headerSubtitle').innerText = report.subtitle;
  document.getElementById('sidebarTitle').innerText = report.sidebarTitle;
  document.getElementById('sidebarHint').innerText = report.sidebarHint;
  document.getElementById('searchInput').placeholder = report.searchPlaceholder;
  document.getElementById('mobileEventsLabel').innerText = 'זום 2026';
  document.title = 'עיריית לוד | ' + report.title;

  document.getElementById('filterChips').innerHTML =
    '<button class="chip active" data-filter="all" onclick="applyFilter(this, \'all\')">הכל</button>';
  document.getElementById('legendTitle').innerText = 'מקרא – זום 2026';
  document.getElementById('legendItems').innerHTML = '<div class="legend-note">אין עדיין סימונים במפה</div>';
  positionDesktopLegend();

  buildZoomReport();
  updateZoomVisibility();
  document.getElementById('zoomReport').scrollTop = 0;
}

function leaveZoomModule() {}

function buildZoomReport() {
  var report = zoomReport;
  var container = document.getElementById('zoomReport');
  if (!report.sections.length) {
    container.innerHTML = `
      <section class="vr-section zm-empty">
        ${sectionHead('🔍', report.title, 'בהכנה')}
        <p class="vr-hazard-lead">${escapeHtml(report.emptyText)}</p>
      </section>`;
    return;
  }
  container.innerHTML = report.sections.map(function(section) {
    return `<section class="vr-section">
        ${sectionHead(section.icon || '📌', section.title, section.pill || '')}
        ${section.lead ? `<p class="vr-hazard-lead">${escapeHtml(section.lead)}</p>` : ''}
        ${section.items ? `<ul class="vr-rule-list">${section.items.map(function(text) { return `<li>${escapeHtml(text)}</li>`; }).join('')}</ul>` : ''}
      </section>`;
  }).join('');
}

function updateZoomVisibility() {
  var count = zoomReport.sections.length;
  document.getElementById('visibleCounter').innerText = count ? count + ' נושאים' : 'בהכנה';
  fitLodBounds();
}

function shareZoomWhatsApp() {
  var report = zoomReport;
  var text = `📢 *${report.title} – עיריית לוד*\n${report.subtitle}\n\nלצפייה בדשבורד: ${window.location.href}`;
  window.open('https://api.whatsapp.com/send?text=' + encodeURIComponent(text), '_blank');
}
