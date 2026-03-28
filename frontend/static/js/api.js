/**
 * MetricHub API Client
 */
const API = {
    base: '/api',

    async request(path, options = {}) {
        const url = `${this.base}${path}`;
        const config = {
            headers: { 'Content-Type': 'application/json', ...options.headers },
            ...options,
        };
        if (config.body && typeof config.body === 'object') {
            config.body = JSON.stringify(config.body);
        }
        try {
            const response = await fetch(url, config);
            if (response.status === 204) return null;
            if (!response.ok) {
                const err = await response.json().catch(() => ({ detail: response.statusText }));
                throw new Error(err.detail || 'Request failed');
            }
            return await response.json();
        } catch (error) {
            console.error(`API ${options.method || 'GET'} ${path}:`, error);
            throw error;
        }
    },

    // ─── DataSources ───
    getDataSources() { return this.request('/datasources'); },
    getDataSource(id) { return this.request(`/datasources/${id}`); },
    createDataSource(data) { return this.request('/datasources', { method: 'POST', body: data }); },
    updateDataSource(id, data) { return this.request(`/datasources/${id}`, { method: 'PUT', body: data }); },
    deleteDataSource(id) { return this.request(`/datasources/${id}`, { method: 'DELETE' }); },
    testDataSource(id) { return this.request(`/datasources/${id}/test`, { method: 'POST' }); },
    queryDataSource(id, config) { return this.request(`/datasources/${id}/query`, { method: 'POST', body: config }); },

    // ─── Dashboards ───
    getDashboards() { return this.request('/dashboards'); },
    getDashboard(id) { return this.request(`/dashboards/${id}`); },
    createDashboard(data) { return this.request('/dashboards', { method: 'POST', body: data }); },
    updateDashboard(id, data) { return this.request(`/dashboards/${id}`, { method: 'PUT', body: data }); },
    deleteDashboard(id) { return this.request(`/dashboards/${id}`, { method: 'DELETE' }); },
    getDashboardData(id) { return this.request(`/dashboards/${id}/data`); },

    // ─── Widgets ───
    addWidget(dashId, data) { return this.request(`/dashboards/${dashId}/widgets`, { method: 'POST', body: data }); },
    updateWidget(dashId, widgetId, data) { return this.request(`/dashboards/${dashId}/widgets/${widgetId}`, { method: 'PUT', body: data }); },
    deleteWidget(dashId, widgetId) { return this.request(`/dashboards/${dashId}/widgets/${widgetId}`, { method: 'DELETE' }); },

    // ─── Home ───
    getHomeSummary() { return this.request('/home/summary'); },

    // ─── Health ───
    getHealth() { return this.request('/health'); },
};
