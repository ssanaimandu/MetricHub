/**
 * Home Page — Dashboard overview
 */
async function renderHomePage() {
    const container = document.getElementById('page-container');
    container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Dashboard Overview</h1>
        <p class="page-subtitle">All dashboards and data sources at a glance</p>
      </div>
      <a href="/dashboards/new" class="btn btn-primary" data-link>➕ New Dashboard</a>
    </div>
    <div class="page-body" id="home-body">${renderLoading()}</div>
  `;

    try {
        const summary = await API.getHomeSummary();
        const body = document.getElementById('home-body');

        body.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card purple">
          <div class="stat-icon purple">📊</div>
          <div class="stat-value">${summary.total_dashboards}</div>
          <div class="stat-label">Total Dashboards</div>
        </div>
        <div class="stat-card cyan">
          <div class="stat-icon cyan">✅</div>
          <div class="stat-value">${summary.active_dashboards}</div>
          <div class="stat-label">Active Dashboards</div>
        </div>
        <div class="stat-card green">
          <div class="stat-icon green">🔗</div>
          <div class="stat-value">${summary.total_datasources}</div>
          <div class="stat-label">Data Sources</div>
        </div>
        <div class="stat-card warm">
          <div class="stat-icon warm">📦</div>
          <div class="stat-value">${summary.total_widgets}</div>
          <div class="stat-label">Total Widgets</div>
        </div>
      </div>

      ${summary.total_datasources > 0 ? `
        <h2 class="section-title">Data Source Types</h2>
        <div class="stats-grid" style="margin-bottom: var(--space-xl);">
          ${Object.entries(summary.datasource_types).map(([type, count]) => `
            <div class="card" style="display: flex; align-items: center; gap: var(--space-md);">
              <span class="badge badge-info" style="font-size: 14px; padding: 6px 14px;">
                ${type === 'dbms' ? '🗄️' : type === 'rest_api' ? '🌐' : '📡'} ${type.toUpperCase()}
              </span>
              <span style="font-size: 24px; font-weight: 700;">${count}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <h2 class="section-title">Dashboards</h2>
      ${summary.dashboards.length > 0 ? `
        <div class="dashboard-grid">
          ${summary.dashboards.map(d => `
            <div class="dashboard-card" onclick="navigateTo('/dashboard/${d.id}')">
              <div class="dashboard-card-header">
                <span class="dashboard-card-name">${d.name}</span>
                <span class="dashboard-card-status">
                  <span class="status-dot ${d.is_active ? 'active' : 'inactive'}"></span>
                  ${d.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div class="dashboard-card-desc">${d.description || 'No description'}</div>
              <div class="dashboard-card-meta">
                <span class="meta-item">📦 ${d.widget_count} widgets</span>
                <span class="meta-item">🔄 ${d.refresh_interval}s</span>
                <span class="meta-item">📅 ${formatDate(d.updated_at)}</span>
              </div>
              <div class="dashboard-card-actions">
                <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation(); navigateTo('/dashboard/${d.id}')">🔍 View</button>
                <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation(); navigateTo('/dashboards/${d.id}/edit')">✏️ Edit</button>
                <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation(); showDashboardUrls(${d.id}, '${d.slug}')">🔗 URLs</button>
                <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation(); deleteDashboard(${d.id})" style="color: var(--danger);">🗑️</button>
              </div>
            </div>
          `).join('')}
        </div>
      ` : renderEmpty('📊', 'No dashboards yet', 'Create your first dashboard to start visualizing data.',
            '<a href="/dashboards/new" class="btn btn-primary" data-link>➕ Create Dashboard</a>')}
    `;

        // Re-bind data-link clicks
        body.querySelectorAll('[data-link]').forEach(el => {
            el.addEventListener('click', e => { e.preventDefault(); navigateTo(el.getAttribute('href')); });
        });
    } catch (err) {
        document.getElementById('home-body').innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">⚠️</div>
        <div class="empty-state-title">Failed to load</div>
        <div class="empty-state-desc">${err.message}</div>
      </div>
    `;
    }
}

function showDashboardUrls(id, slug) {
    const base = getBaseUrl();
    showModal('Dashboard URLs', `
    <div class="form-group">
      <label class="form-label">Full Dashboard View</label>
      <div class="url-display">
        <span class="url-text" id="url-view">${base}/dashboard/${id}</span>
        <button class="copy-btn" onclick="copyToClipboard('${base}/dashboard/${id}')">📋</button>
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Embed (iframe) URL</label>
      <div class="url-display">
        <span class="url-text" id="url-embed">${base}/dashboard/${id}?embed=true</span>
        <button class="copy-btn" onclick="copyToClipboard('${base}/dashboard/${id}?embed=true')">📋</button>
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">API Data Endpoint</label>
      <div class="url-display">
        <span class="url-text" id="url-api">${base}/api/dashboards/${id}/data</span>
        <button class="copy-btn" onclick="copyToClipboard('${base}/api/dashboards/${id}/data')">📋</button>
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">iframe Example</label>
      <div class="form-textarea" style="background: var(--bg-input); padding: 12px; border-radius: var(--radius-md); font-size: 12px; word-break: break-all;">&lt;iframe src="${base}/dashboard/${id}?embed=true" width="100%" height="600" frameborder="0"&gt;&lt;/iframe&gt;</div>
    </div>
  `);
}

async function deleteDashboard(id) {
    if (!confirm('Are you sure you want to delete this dashboard?')) return;
    try {
        await API.deleteDashboard(id);
        showToast('Dashboard deleted', 'success');
        renderHomePage();
    } catch (err) {
        showToast('Failed to delete: ' + err.message, 'error');
    }
}
