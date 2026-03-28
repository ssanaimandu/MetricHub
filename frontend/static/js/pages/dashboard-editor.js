/**
 * Dashboard Editor Page
 */
async function renderDashboardEditorPage(dashboardId = null) {
    const isEdit = !!dashboardId;
    const container = document.getElementById('page-container');

    container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">${isEdit ? 'Edit Dashboard' : 'New Dashboard'}</h1>
        <p class="page-subtitle">${isEdit ? 'Modify dashboard configuration and widgets' : 'Create a new dashboard with data widgets'}</p>
      </div>
      <div style="display: flex; gap: 8px;">
        ${isEdit ? `<a href="/dashboard/${dashboardId}" class="btn btn-secondary" data-link>🔍 Preview</a>` : ''}
        <button class="btn btn-primary" id="btn-save-dash">💾 Save Dashboard</button>
      </div>
    </div>
    <div class="page-body" id="editor-body">${renderLoading()}</div>
  `;

    let dashboard = null;
    let datasources = [];

    try {
        datasources = await API.getDataSources();
        if (isEdit) {
            dashboard = await API.getDashboard(dashboardId);
        }
    } catch (err) {
        document.getElementById('editor-body').innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-title">${err.message}</div></div>`;
        return;
    }

    const body = document.getElementById('editor-body');
    body.innerHTML = `
    <div class="card" style="margin-bottom: var(--space-xl);">
      <h3 class="card-title">Dashboard Info</h3>
      <div class="form-row" style="margin-top: var(--space-md);">
        <div class="form-group">
          <label class="form-label">Name</label>
          <input class="form-input" id="dash-name" value="${dashboard?.name || ''}" placeholder="My Dashboard"
            oninput="if(!document.getElementById('dash-slug-manual').checked) document.getElementById('dash-slug').value = slugify(this.value)">
        </div>
        <div class="form-group">
          <label class="form-label">Slug (URL-safe identifier)</label>
          <div style="display:flex; gap: 8px; align-items:center;">
            <input class="form-input" id="dash-slug" value="${dashboard?.slug || ''}" placeholder="my-dashboard" style="flex:1">
            <label style="font-size:12px; color:var(--text-muted); white-space: nowrap;"><input type="checkbox" id="dash-slug-manual"> Manual</label>
          </div>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Description</label>
          <input class="form-input" id="dash-desc" value="${dashboard?.description || ''}" placeholder="Dashboard description">
        </div>
        <div class="form-group">
          <label class="form-label">Refresh Interval (seconds, 0 = manual)</label>
          <input class="form-input" id="dash-refresh" type="number" value="${dashboard?.refresh_interval ?? 60}" min="0">
        </div>
      </div>
    </div>

    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: var(--space-md);">
      <h3 class="section-title" style="margin-bottom: 0;">Widgets</h3>
      <button class="btn btn-primary btn-sm" id="btn-add-widget">➕ Add Widget</button>
    </div>

    <div id="widgets-list"></div>
  `;

    // Render existing widgets
    renderWidgetsList(dashboard?.widgets || [], datasources);

    document.getElementById('btn-add-widget').addEventListener('click', () => {
        openWidgetModal(null, datasources, dashboardId);
    });

    document.getElementById('btn-save-dash').addEventListener('click', () => {
        saveDashboardForm(dashboardId);
    });

    // Rebind data-link
    body.querySelectorAll('[data-link]').forEach(el => {
        el.addEventListener('click', e => { e.preventDefault(); navigateTo(el.getAttribute('href')); });
    });
}

function renderWidgetsList(widgets, datasources) {
    const list = document.getElementById('widgets-list');
    if (widgets.length === 0) {
        list.innerHTML = renderEmpty('📦', 'No widgets yet', 'Add widgets to display data on your dashboard.',
            '<button class="btn btn-primary btn-sm" onclick="openWidgetModal(null, window._editorDatasources)">➕ Add Widget</button>');
        window._editorDatasources = datasources;
        return;
    }
    window._editorDatasources = datasources;
    window._editorWidgets = widgets;

    list.innerHTML = widgets.map((w, i) => `
    <div class="card" style="margin-bottom: var(--space-sm); display: flex; align-items: center; justify-content: space-between;">
      <div style="display: flex; align-items: center; gap: var(--space-md);">
        <span class="badge badge-info">${getWidgetTypeIcon(w.type)} ${w.type}</span>
        <strong>${w.name}</strong>
        <span style="font-size: 12px; color: var(--text-muted);">
          Grid: ${w.grid_x},${w.grid_y} (${w.grid_w}×${w.grid_h})
        </span>
      </div>
      <div style="display: flex; gap: 4px;">
        <button class="btn btn-ghost btn-sm" onclick="openWidgetModal(${i}, window._editorDatasources, ${w.dashboard_id || 'null'})">✏️</button>
        <button class="btn btn-ghost btn-sm" onclick="removeWidget(${i})" style="color:var(--danger);">🗑️</button>
      </div>
    </div>
  `).join('');
}

function getWidgetTypeIcon(type) {
    const icons = { number_card: '🔢', line_chart: '📈', bar_chart: '📊', pie_chart: '🥧', table: '📋', gauge: '🎯' };
    return icons[type] || '📦';
}

function openWidgetModal(widgetIndex, datasources, dashboardId = null) {
    const isEdit = widgetIndex !== null && widgetIndex !== undefined;
    const w = isEdit ? window._editorWidgets[widgetIndex] : null;

    const dsOptions = (datasources || []).map(ds =>
        `<option value="${ds.id}" ${w?.datasource_id === ds.id ? 'selected' : ''}>${ds.name} (${ds.type})</option>`
    ).join('');

    showModal(isEdit ? 'Edit Widget' : 'Add Widget', `
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Name</label>
        <input class="form-input" id="wgt-name" value="${w?.name || ''}" placeholder="Widget Name">
      </div>
      <div class="form-group">
        <label class="form-label">Type</label>
        <select class="form-select" id="wgt-type">
          <option value="number_card" ${w?.type === 'number_card' ? 'selected' : ''}>🔢 Number Card</option>
          <option value="line_chart" ${w?.type === 'line_chart' ? 'selected' : ''}>📈 Line Chart</option>
          <option value="bar_chart" ${w?.type === 'bar_chart' ? 'selected' : ''}>📊 Bar Chart</option>
          <option value="pie_chart" ${w?.type === 'pie_chart' ? 'selected' : ''}>🥧 Pie Chart</option>
          <option value="table" ${w?.type === 'table' ? 'selected' : ''}>📋 Table</option>
          <option value="gauge" ${w?.type === 'gauge' ? 'selected' : ''}>🎯 Gauge</option>
        </select>
      </div>
    </div>

    <div class="form-group">
      <label class="form-label">Data Source</label>
      <select class="form-select" id="wgt-datasource">
        <option value="">— None —</option>
        ${dsOptions}
      </select>
    </div>

    <div class="form-group">
      <label class="form-label">Query Config (JSON)</label>
      <textarea class="form-textarea" id="wgt-query" rows="3" placeholder='{"sql": "SELECT COUNT(*) as total FROM users"}'>${w?.query_config || '{}'}</textarea>
    </div>

    <div class="form-group">
      <label class="form-label">Display Config (JSON)</label>
      <textarea class="form-textarea" id="wgt-display" rows="3" placeholder='{"unit": "users", "color": "#6366f1"}'>${w?.display_config || '{}'}</textarea>
    </div>

    <h4 style="margin: var(--space-md) 0 var(--space-sm); color: var(--text-secondary); font-size: 14px;">Grid Position</h4>
    <div style="display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: var(--space-sm);">
      <div class="form-group">
        <label class="form-label">X</label>
        <input class="form-input" id="wgt-gx" type="number" value="${w?.grid_x ?? 0}" min="0" max="11">
      </div>
      <div class="form-group">
        <label class="form-label">Y</label>
        <input class="form-input" id="wgt-gy" type="number" value="${w?.grid_y ?? 0}" min="0">
      </div>
      <div class="form-group">
        <label class="form-label">Width</label>
        <input class="form-input" id="wgt-gw" type="number" value="${w?.grid_w ?? 4}" min="1" max="12">
      </div>
      <div class="form-group">
        <label class="form-label">Height</label>
        <input class="form-input" id="wgt-gh" type="number" value="${w?.grid_h ?? 3}" min="1" max="12">
      </div>
    </div>
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveWidget(${widgetIndex ?? 'null'}, ${dashboardId || 'null'})">${isEdit ? '✏️ Update' : '➕ Add'}</button>
  `);
}

async function saveWidget(widgetIndex, dashboardId) {
    const data = {
        name: document.getElementById('wgt-name').value,
        type: document.getElementById('wgt-type').value,
        datasource_id: parseInt(document.getElementById('wgt-datasource').value) || null,
        query_config: document.getElementById('wgt-query').value || '{}',
        display_config: document.getElementById('wgt-display').value || '{}',
        grid_x: parseInt(document.getElementById('wgt-gx').value) || 0,
        grid_y: parseInt(document.getElementById('wgt-gy').value) || 0,
        grid_w: parseInt(document.getElementById('wgt-gw').value) || 4,
        grid_h: parseInt(document.getElementById('wgt-gh').value) || 3,
    };

    if (!data.name) { showToast('Widget name is required', 'warning'); return; }

    // If editing an existing dashboard with saved widgets, use API
    if (dashboardId && widgetIndex !== null && window._editorWidgets[widgetIndex]?.id) {
        try {
            await API.updateWidget(dashboardId, window._editorWidgets[widgetIndex].id, data);
            showToast('Widget updated', 'success');
            closeModal();
            // Reload
            const dash = await API.getDashboard(dashboardId);
            renderWidgetsList(dash.widgets, window._editorDatasources);
        } catch (err) { showToast('Failed: ' + err.message, 'error'); }
    } else if (dashboardId && widgetIndex === null) {
        try {
            await API.addWidget(dashboardId, data);
            showToast('Widget added', 'success');
            closeModal();
            const dash = await API.getDashboard(dashboardId);
            renderWidgetsList(dash.widgets, window._editorDatasources);
        } catch (err) { showToast('Failed: ' + err.message, 'error'); }
    } else {
        // New dashboard, local widgets
        if (!window._editorWidgets) window._editorWidgets = [];
        if (widgetIndex !== null) {
            window._editorWidgets[widgetIndex] = { ...window._editorWidgets[widgetIndex], ...data };
        } else {
            window._editorWidgets.push(data);
        }
        renderWidgetsList(window._editorWidgets, window._editorDatasources);
        closeModal();
    }
}

async function removeWidget(index) {
    if (!confirm('Remove this widget?')) return;
    const w = window._editorWidgets[index];
    if (w?.id && w?.dashboard_id) {
        try {
            await API.deleteWidget(w.dashboard_id, w.id);
            showToast('Widget deleted', 'success');
            const dash = await API.getDashboard(w.dashboard_id);
            renderWidgetsList(dash.widgets, window._editorDatasources);
        } catch (err) { showToast('Failed: ' + err.message, 'error'); }
    } else {
        window._editorWidgets.splice(index, 1);
        renderWidgetsList(window._editorWidgets, window._editorDatasources);
    }
}

async function saveDashboardForm(editId) {
    const name = document.getElementById('dash-name').value;
    const slug = document.getElementById('dash-slug').value;

    if (!name || !slug) {
        showToast('Name and slug are required', 'warning');
        return;
    }

    const data = {
        name,
        slug,
        description: document.getElementById('dash-desc').value,
        refresh_interval: parseInt(document.getElementById('dash-refresh').value) || 0,
    };

    try {
        if (editId) {
            await API.updateDashboard(editId, data);
            showToast('Dashboard updated', 'success');
            navigateTo(`/dashboards/${editId}/edit`);
        } else {
            // Include widgets for new dashboard
            data.widgets = (window._editorWidgets || []).map(w => ({
                name: w.name,
                type: w.type,
                datasource_id: w.datasource_id,
                query_config: w.query_config,
                display_config: w.display_config,
                grid_x: w.grid_x,
                grid_y: w.grid_y,
                grid_w: w.grid_w,
                grid_h: w.grid_h,
            }));
            const created = await API.createDashboard(data);
            showToast('Dashboard created!', 'success');
            navigateTo(`/dashboard/${created.id}`);
        }
    } catch (err) {
        showToast('Failed: ' + err.message, 'error');
    }
}
