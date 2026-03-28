/**
 * Chart / Widget rendering
 */

const CHART_COLORS = [
    '#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ef4444',
    '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#3b82f6',
];

const chartInstances = {};

function destroyAllCharts() {
    Object.keys(chartInstances).forEach(key => {
        if (chartInstances[key]) {
            chartInstances[key].destroy();
            delete chartInstances[key];
        }
    });
}

function renderWidget(containerId, widgetType, data, displayConfig = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (data.metadata && data.metadata.error) {
        container.innerHTML = `<div style="color: var(--danger); font-size: 13px; text-align: center; padding: 16px;">⚠ ${data.metadata.error}</div>`;
        return;
    }

    switch (widgetType) {
        case 'number_card':
            renderNumberCard(container, data, displayConfig);
            break;
        case 'line_chart':
            renderLineChart(containerId, data, displayConfig);
            break;
        case 'bar_chart':
            renderBarChart(containerId, data, displayConfig);
            break;
        case 'pie_chart':
            renderPieChart(containerId, data, displayConfig);
            break;
        case 'table':
            renderTableWidget(container, data, displayConfig);
            break;
        case 'gauge':
            renderGauge(container, data, displayConfig);
            break;
        default:
            container.innerHTML = `<div style="color: var(--text-muted); text-align: center;">Unknown widget type: ${widgetType}</div>`;
    }
}

function renderNumberCard(container, data, config) {
    let value = '—';
    let unit = config.unit || '';

    if (data.rows && data.rows.length > 0) {
        const col = config.value_column ? data.columns.indexOf(config.value_column) : 0;
        value = data.rows[0][col >= 0 ? col : 0];
        if (typeof value === 'number') {
            value = value.toLocaleString();
        }
    }

    container.innerHTML = `
    <div style="text-align: center;">
      <div class="number-card-value">${value}</div>
      ${unit ? `<div class="number-card-unit">${unit}</div>` : ''}
    </div>
  `;
}

function renderLineChart(containerId, data, config) {
    const container = document.getElementById(containerId);
    container.innerHTML = '<canvas></canvas>';
    const canvas = container.querySelector('canvas');

    if (!data.rows || data.rows.length === 0) {
        container.innerHTML = '<div style="color: var(--text-muted); text-align: center;">No data</div>';
        return;
    }

    const labelCol = config.label_column ? data.columns.indexOf(config.label_column) : 0;
    const labels = data.rows.map(r => r[labelCol >= 0 ? labelCol : 0]);

    const dataCols = config.data_columns
        ? config.data_columns.map(c => data.columns.indexOf(c)).filter(i => i >= 0)
        : data.columns.map((_, i) => i).filter(i => i !== labelCol);

    const datasets = dataCols.map((colIdx, i) => ({
        label: data.columns[colIdx],
        data: data.rows.map(r => Number(r[colIdx])),
        borderColor: CHART_COLORS[i % CHART_COLORS.length],
        backgroundColor: CHART_COLORS[i % CHART_COLORS.length] + '20',
        borderWidth: 2,
        tension: 0.4,
        fill: true,
        pointRadius: 3,
        pointHoverRadius: 5,
    }));

    if (chartInstances[containerId]) chartInstances[containerId].destroy();
    chartInstances[containerId] = new Chart(canvas, {
        type: 'line',
        data: { labels, datasets },
        options: chartDefaultOptions(config),
    });
}

function renderBarChart(containerId, data, config) {
    const container = document.getElementById(containerId);
    container.innerHTML = '<canvas></canvas>';
    const canvas = container.querySelector('canvas');

    if (!data.rows || data.rows.length === 0) {
        container.innerHTML = '<div style="color: var(--text-muted); text-align: center;">No data</div>';
        return;
    }

    const labelCol = config.label_column ? data.columns.indexOf(config.label_column) : 0;
    const labels = data.rows.map(r => r[labelCol >= 0 ? labelCol : 0]);

    const dataCols = config.data_columns
        ? config.data_columns.map(c => data.columns.indexOf(c)).filter(i => i >= 0)
        : data.columns.map((_, i) => i).filter(i => i !== labelCol);

    const datasets = dataCols.map((colIdx, i) => ({
        label: data.columns[colIdx],
        data: data.rows.map(r => Number(r[colIdx])),
        backgroundColor: CHART_COLORS[i % CHART_COLORS.length] + 'cc',
        borderColor: CHART_COLORS[i % CHART_COLORS.length],
        borderWidth: 1,
        borderRadius: 6,
    }));

    if (chartInstances[containerId]) chartInstances[containerId].destroy();
    chartInstances[containerId] = new Chart(canvas, {
        type: 'bar',
        data: { labels, datasets },
        options: chartDefaultOptions(config),
    });
}

function renderPieChart(containerId, data, config) {
    const container = document.getElementById(containerId);
    container.innerHTML = '<canvas></canvas>';
    const canvas = container.querySelector('canvas');

    if (!data.rows || data.rows.length === 0) {
        container.innerHTML = '<div style="color: var(--text-muted); text-align: center;">No data</div>';
        return;
    }

    const labelCol = config.label_column ? data.columns.indexOf(config.label_column) : 0;
    const valueCol = config.value_column ? data.columns.indexOf(config.value_column) : 1;

    const labels = data.rows.map(r => r[labelCol >= 0 ? labelCol : 0]);
    const values = data.rows.map(r => Number(r[valueCol >= 0 ? valueCol : 1]));

    if (chartInstances[containerId]) chartInstances[containerId].destroy();
    chartInstances[containerId] = new Chart(canvas, {
        type: 'doughnut',
        data: {
            labels,
            datasets: [{
                data: values,
                backgroundColor: CHART_COLORS.map(c => c + 'cc'),
                borderColor: CHART_COLORS,
                borderWidth: 2,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#94a3b8', padding: 12, font: { size: 12 } },
                },
            },
        },
    });
}

function renderTableWidget(container, data, config) {
    if (!data.rows || data.rows.length === 0) {
        container.innerHTML = '<div style="color: var(--text-muted); text-align: center;">No data</div>';
        return;
    }

    let html = '<div class="table-wrapper" style="width: 100%; overflow: auto;"><table><thead><tr>';
    data.columns.forEach(col => { html += `<th>${col}</th>`; });
    html += '</tr></thead><tbody>';
    data.rows.forEach(row => {
        html += '<tr>';
        row.forEach(cell => { html += `<td>${cell ?? '—'}</td>`; });
        html += '</tr>';
    });
    html += '</tbody></table></div>';
    container.innerHTML = html;
}

function renderGauge(container, data, config) {
    let value = 0;
    const min = config.min || 0;
    const max = config.max || 100;
    const unit = config.unit || '%';

    if (data.rows && data.rows.length > 0) {
        const col = config.value_column ? data.columns.indexOf(config.value_column) : 0;
        value = Number(data.rows[0][col >= 0 ? col : 0]) || 0;
    }

    const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
    const angle = (pct / 100) * 180;

    let color = '#10b981';
    if (config.thresholds) {
        for (const t of config.thresholds) {
            if (value >= t.value) color = t.color;
        }
    } else {
        if (pct > 80) color = '#ef4444';
        else if (pct > 60) color = '#f59e0b';
    }

    container.innerHTML = `
    <div class="gauge-container">
      <svg viewBox="0 0 200 120" width="180" height="110">
        <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="16" stroke-linecap="round"/>
        <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="${color}" stroke-width="16" stroke-linecap="round"
          stroke-dasharray="${(pct / 100) * 251.2} 251.2" style="transition: stroke-dasharray 0.8s ease;"/>
        <text x="100" y="90" text-anchor="middle" fill="${color}" font-size="28" font-weight="800" font-family="Inter">${value}</text>
        <text x="100" y="110" text-anchor="middle" fill="#64748b" font-size="12" font-family="Inter">${unit}</text>
      </svg>
    </div>
  `;
}

function chartDefaultOptions(config = {}) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        scales: {
            x: {
                grid: { color: 'rgba(255,255,255,0.04)' },
                ticks: { color: '#64748b', font: { size: 11 } },
            },
            y: {
                grid: { color: 'rgba(255,255,255,0.04)' },
                ticks: { color: '#64748b', font: { size: 11 } },
            },
        },
        plugins: {
            legend: {
                labels: { color: '#94a3b8', padding: 12, font: { size: 12 } },
            },
            tooltip: {
                backgroundColor: '#1e293b',
                titleColor: '#f1f5f9',
                bodyColor: '#94a3b8',
                borderColor: 'rgba(255,255,255,0.1)',
                borderWidth: 1,
                cornerRadius: 8,
                padding: 10,
            },
        },
    };
}
