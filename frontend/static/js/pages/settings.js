/**
 * Settings Page — Data source management
 */
async function renderSettingsPage() {
    const container = document.getElementById('page-container');
    container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Settings</h1>
        <p class="page-subtitle">Manage data source connections</p>
      </div>
      <button class="btn btn-primary" id="btn-add-ds">➕ Add Data Source</button>
    </div>
    <div class="page-body" id="settings-body">${renderLoading()}</div>
  `;

    document.getElementById('btn-add-ds').addEventListener('click', () => openDataSourceModal());

    try {
        const datasources = await API.getDataSources();
        renderDataSourceList(datasources);
    } catch (err) {
        document.getElementById('settings-body').innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">⚠️</div>
        <div class="empty-state-title">Failed to load data sources</div>
        <div class="empty-state-desc">${err.message}</div>
      </div>
    `;
    }
}

function renderDataSourceList(datasources) {
    const body = document.getElementById('settings-body');

    if (datasources.length === 0) {
        body.innerHTML = renderEmpty('🔗', 'No data sources', 'Add your first data source to connect to databases, APIs, or exporters.',
            '<button class="btn btn-primary" onclick="openDataSourceModal()">➕ Add Data Source</button>');
        return;
    }

    body.innerHTML = `
    <div class="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Type</th>
            <th>Details</th>
            <th>Status</th>
            <th>Last Tested</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${datasources.map(ds => `
            <tr>
              <td><strong>${ds.name}</strong><br><span style="font-size:12px; color:var(--text-muted);">${ds.description || ''}</span></td>
              <td><span class="badge badge-info">${ds.type === 'dbms' ? '🗄️ DBMS' : ds.type === 'rest_api' ? '🌐 REST' : '📡 Exporter'}</span></td>
              <td style="font-family: var(--font-mono); font-size: 12px; color: var(--text-secondary);">
                ${getDataSourceDetail(ds)}
              </td>
              <td>
                ${ds.last_test_success === true
            ? '<span class="badge badge-success">✓ OK</span>'
            : ds.last_test_success === false
                ? '<span class="badge badge-danger">✕ Failed</span>'
                : '<span class="badge badge-muted">Not tested</span>'}
              </td>
              <td style="font-size: 12px; color: var(--text-muted);">${formatDate(ds.last_tested)}</td>
              <td>
                <div style="display: flex; gap: 4px;">
                  <button class="btn btn-ghost btn-sm btn-success" onclick="testDataSource(${ds.id})" title="Test Connection">🔌 Test</button>
                  <button class="btn btn-ghost btn-sm" onclick="openDataSourceModal(${ds.id})" title="Edit">✏️</button>
                  <button class="btn btn-ghost btn-sm" onclick="deleteDataSource(${ds.id})" title="Delete" style="color:var(--danger)">🗑️</button>
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function getDataSourceDetail(ds) {
    if (ds.type === 'dbms') return `${ds.db_driver || ''}://${ds.db_host || ''}:${ds.db_port || ''}/${ds.db_name || ''}`;
    if (ds.type === 'rest_api') return `${ds.api_method || 'GET'} ${ds.api_url || ''}`;
    if (ds.type === 'exporter') return `${ds.exporter_url || ''}${ds.exporter_metrics_path || '/metrics'}`;
    return '—';
}

async function testDataSource(id) {
    showToast('Testing connection...', 'info');
    try {
        const result = await API.testDataSource(id);
        if (result.success) {
            showToast(`Connection OK (${result.latency_ms}ms)`, 'success');
        } else {
            showToast(`Connection failed: ${result.message}`, 'error');
        }
        // Refresh list
        const datasources = await API.getDataSources();
        renderDataSourceList(datasources);
    } catch (err) {
        showToast('Test failed: ' + err.message, 'error');
    }
}

async function deleteDataSource(id) {
    if (!confirm('Delete this data source?')) return;
    try {
        await API.deleteDataSource(id);
        showToast('Data source deleted', 'success');
        const datasources = await API.getDataSources();
        renderDataSourceList(datasources);
    } catch (err) {
        showToast('Failed: ' + err.message, 'error');
    }
}

async function openDataSourceModal(editId = null) {
    let ds = null;
    if (editId) {
        try { ds = await API.getDataSource(editId); } catch { }
    }

    const isEdit = !!ds;
    const title = isEdit ? 'Edit Data Source' : 'Add Data Source';

    showModal(title, `
    <form id="ds-form">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Name</label>
          <input class="form-input" id="ds-name" value="${ds?.name || ''}" placeholder="My Database" required>
        </div>
        <div class="form-group">
          <label class="form-label">Type</label>
          <select class="form-select" id="ds-type" onchange="toggleDsFields()">
            <option value="dbms" ${ds?.type === 'dbms' ? 'selected' : ''}>🗄️ DBMS</option>
            <option value="rest_api" ${ds?.type === 'rest_api' ? 'selected' : ''}>🌐 REST API</option>
            <option value="exporter" ${ds?.type === 'exporter' ? 'selected' : ''}>📡 Exporter</option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Description</label>
        <input class="form-input" id="ds-desc" value="${ds?.description || ''}" placeholder="Optional description">
      </div>

      <!-- DBMS Fields -->
      <div id="ds-fields-dbms">
        <div class="form-row-3">
          <div class="form-group">
            <label class="form-label">Driver</label>
            <select class="form-select" id="ds-db-driver">
              <option value="postgresql" ${ds?.db_driver === 'postgresql' ? 'selected' : ''}>PostgreSQL</option>
              <option value="mysql" ${ds?.db_driver === 'mysql' ? 'selected' : ''}>MySQL</option>
              <option value="sqlite" ${ds?.db_driver === 'sqlite' ? 'selected' : ''}>SQLite</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Host</label>
            <input class="form-input" id="ds-db-host" value="${ds?.db_host || ''}" placeholder="localhost">
          </div>
          <div class="form-group">
            <label class="form-label">Port</label>
            <input class="form-input" id="ds-db-port" type="number" value="${ds?.db_port || ''}" placeholder="5432">
          </div>
        </div>
        <div class="form-row-3">
          <div class="form-group">
            <label class="form-label">Database</label>
            <input class="form-input" id="ds-db-name" value="${ds?.db_name || ''}" placeholder="mydb">
          </div>
          <div class="form-group">
            <label class="form-label">Username</label>
            <input class="form-input" id="ds-db-user" value="${ds?.db_user || ''}" placeholder="user">
          </div>
          <div class="form-group">
            <label class="form-label">Password</label>
            <input class="form-input" id="ds-db-password" type="password" value="${ds?.db_password || ''}">
          </div>
        </div>
      </div>

      <!-- REST API Fields -->
      <div id="ds-fields-rest_api" style="display:none;">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">URL</label>
            <input class="form-input" id="ds-api-url" value="${ds?.api_url || ''}" placeholder="https://api.example.com/data">
          </div>
          <div class="form-group">
            <label class="form-label">Method</label>
            <select class="form-select" id="ds-api-method">
              <option value="GET" ${ds?.api_method === 'GET' ? 'selected' : ''}>GET</option>
              <option value="POST" ${ds?.api_method === 'POST' ? 'selected' : ''}>POST</option>
              <option value="PUT" ${ds?.api_method === 'PUT' ? 'selected' : ''}>PUT</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Headers (JSON)</label>
          <textarea class="form-textarea" id="ds-api-headers" rows="2">${ds?.api_headers || '{}'}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Body</label>
          <textarea class="form-textarea" id="ds-api-body" rows="2">${ds?.api_body || ''}</textarea>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Auth Type</label>
            <select class="form-select" id="ds-api-auth-type">
              <option value="none" ${ds?.api_auth_type === 'none' ? 'selected' : ''}>None</option>
              <option value="bearer" ${ds?.api_auth_type === 'bearer' ? 'selected' : ''}>Bearer Token</option>
              <option value="basic" ${ds?.api_auth_type === 'basic' ? 'selected' : ''}>Basic Auth</option>
              <option value="api_key" ${ds?.api_auth_type === 'api_key' ? 'selected' : ''}>API Key</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Auth Value</label>
            <input class="form-input" id="ds-api-auth-value" value="${ds?.api_auth_value || ''}" placeholder="Token or user:pass">
          </div>
        </div>
      </div>

      <!-- Exporter Fields -->
      <div id="ds-fields-exporter" style="display:none;">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Exporter URL</label>
            <input class="form-input" id="ds-exp-url" value="${ds?.exporter_url || ''}" placeholder="http://exporter:9090">
          </div>
          <div class="form-group">
            <label class="form-label">Metrics Path</label>
            <input class="form-input" id="ds-exp-path" value="${ds?.exporter_metrics_path || '/metrics'}" placeholder="/metrics">
          </div>
        </div>
      </div>
    </form>
  `, `
    <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    <button class="btn btn-primary" onclick="saveDataSource(${editId || 'null'})">💾 ${isEdit ? 'Update' : 'Create'}</button>
  `);

    toggleDsFields();
}

function toggleDsFields() {
    const type = document.getElementById('ds-type').value;
    ['dbms', 'rest_api', 'exporter'].forEach(t => {
        const el = document.getElementById(`ds-fields-${t}`);
        if (el) el.style.display = t === type ? 'block' : 'none';
    });
}

async function saveDataSource(editId) {
    const type = document.getElementById('ds-type').value;
    const data = {
        name: document.getElementById('ds-name').value,
        type,
        description: document.getElementById('ds-desc').value,
    };

    if (type === 'dbms') {
        data.db_driver = document.getElementById('ds-db-driver').value;
        data.db_host = document.getElementById('ds-db-host').value;
        data.db_port = parseInt(document.getElementById('ds-db-port').value) || null;
        data.db_name = document.getElementById('ds-db-name').value;
        data.db_user = document.getElementById('ds-db-user').value;
        data.db_password = document.getElementById('ds-db-password').value;
    } else if (type === 'rest_api') {
        data.api_url = document.getElementById('ds-api-url').value;
        data.api_method = document.getElementById('ds-api-method').value;
        data.api_headers = document.getElementById('ds-api-headers').value;
        data.api_body = document.getElementById('ds-api-body').value;
        data.api_auth_type = document.getElementById('ds-api-auth-type').value;
        data.api_auth_value = document.getElementById('ds-api-auth-value').value;
    } else if (type === 'exporter') {
        data.exporter_url = document.getElementById('ds-exp-url').value;
        data.exporter_metrics_path = document.getElementById('ds-exp-path').value;
    }

    try {
        if (editId) {
            await API.updateDataSource(editId, data);
            showToast('Data source updated', 'success');
        } else {
            await API.createDataSource(data);
            showToast('Data source created', 'success');
        }
        closeModal();
        const datasources = await API.getDataSources();
        renderDataSourceList(datasources);
    } catch (err) {
        showToast('Failed: ' + err.message, 'error');
    }
}
