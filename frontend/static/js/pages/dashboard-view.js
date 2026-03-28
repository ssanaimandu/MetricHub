/**
 * Dashboard View Page — renders live dashboard with widgets
 */
let _dashboardRefreshTimer = null;

async function renderDashboardViewPage(dashboardId) {
    // Clear any existing timer
    if (_dashboardRefreshTimer) {
        clearInterval(_dashboardRefreshTimer);
        _dashboardRefreshTimer = null;
    }
    destroyAllCharts();

    const container = document.getElementById('page-container');
    const isEmbed = new URLSearchParams(window.location.search).get('embed') === 'true';

    if (isEmbed) {
        document.body.classList.add('embed-mode');
    } else {
        document.body.classList.remove('embed-mode');
    }

    container.innerHTML = `
    ${!isEmbed ? `
      <div class="page-header">
        <div>
          <h1 class="page-title" id="dash-view-title">Loading...</h1>
          <p class="page-subtitle" id="dash-view-subtitle"></p>
        </div>
        <div style="display: flex; gap: 8px; align-items: center;">
          <span id="dash-last-update" style="font-size: 12px; color: var(--text-muted);"></span>
          <button class="btn btn-secondary btn-sm" id="btn-refresh-dash" title="Refresh Now">🔄 Refresh</button>
          <button class="btn btn-ghost btn-sm" onclick="showDashboardUrls(${dashboardId}, '')">🔗 URLs</button>
          <a href="/dashboards/${dashboardId}/edit" class="btn btn-ghost btn-sm" data-link>✏️ Edit</a>
        </div>
      </div>
    ` : ''}
    <div class="page-body">
      <div id="dashboard-widgets" class="widget-grid">${renderLoading()}</div>
    </div>
  `;

    if (!isEmbed) {
        document.getElementById('btn-refresh-dash')?.addEventListener('click', () => loadDashboardData(dashboardId));
        container.querySelectorAll('[data-link]').forEach(el => {
            el.addEventListener('click', e => { e.preventDefault(); navigateTo(el.getAttribute('href')); });
        });
    }

    await loadDashboardData(dashboardId);
}

async function loadDashboardData(dashboardId) {
    try {
        const result = await API.getDashboardData(dashboardId);
        const dash = result.dashboard;
        const widgets = result.widgets;

        // Update header
        const titleEl = document.getElementById('dash-view-title');
        const subtitleEl = document.getElementById('dash-view-subtitle');
        const updateEl = document.getElementById('dash-last-update');
        if (titleEl) titleEl.textContent = dash.name;
        if (subtitleEl) subtitleEl.textContent = `Slug: ${dash.slug} · ${widgets.length} widgets`;
        if (updateEl) updateEl.textContent = `Last updated: ${new Date().toLocaleTimeString('ko-KR')}`;

        // Render widgets
        const grid = document.getElementById('dashboard-widgets');
        if (widgets.length === 0) {
            grid.innerHTML = renderEmpty('📦', 'No widgets', 'Edit this dashboard to add widgets.',
                `<a href="/dashboards/${dashboardId}/edit" class="btn btn-primary btn-sm" data-link>✏️ Edit Dashboard</a>`);
            grid.querySelectorAll('[data-link]').forEach(el => {
                el.addEventListener('click', e => { e.preventDefault(); navigateTo(el.getAttribute('href')); });
            });
            return;
        }

        grid.className = 'widget-grid';
        grid.innerHTML = widgets.map(w => {
            const g = w.grid || { x: 0, y: 0, w: 4, h: 3 };
            return `
        <div class="widget-container" style="grid-column: ${g.x + 1} / span ${g.w}; grid-row: ${g.y + 1} / span ${g.h};">
          <div class="widget-header">
            <span class="widget-title">${w.name}</span>
            <span class="badge badge-muted">${getWidgetTypeIcon(w.type)} ${w.type}</span>
          </div>
          <div class="widget-body" id="widget-body-${w.widget_id}"></div>
        </div>
      `;
        }).join('');

        // Render each widget's data
        widgets.forEach(w => {
            renderWidget(`widget-body-${w.widget_id}`, w.type, w.data || { columns: [], rows: [] }, w.display_config || {});
        });

        // Setup auto-refresh
        if (dash.refresh_interval > 0) {
            if (_dashboardRefreshTimer) clearInterval(_dashboardRefreshTimer);
            _dashboardRefreshTimer = setInterval(() => loadDashboardData(dashboardId), dash.refresh_interval * 1000);
        }
    } catch (err) {
        const grid = document.getElementById('dashboard-widgets');
        if (grid) {
            grid.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-title">Failed to load</div><div class="empty-state-desc">${err.message}</div></div>`;
        }
    }
}

function getWidgetTypeIcon(type) {
    const icons = { number_card: '🔢', line_chart: '📈', bar_chart: '📊', pie_chart: '🥧', table: '📋', gauge: '🎯' };
    return icons[type] || '📦';
}
