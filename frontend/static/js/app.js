/**
 * MetricHub SPA Router
 */

const routes = [
    { path: '/', handler: renderHomePage },
    { path: '/settings', handler: renderSettingsPage },
    { path: '/dashboards/new', handler: () => renderDashboardEditorPage(null) },
    { path: '/dashboards/:id/edit', handler: (params) => renderDashboardEditorPage(params.id) },
    { path: '/dashboard/:id', handler: (params) => renderDashboardViewPage(params.id) },
];

function matchRoute(path) {
    // Strip query string
    const pathname = path.split('?')[0];

    for (const route of routes) {
        const pattern = route.path.replace(/:(\w+)/g, '(?<$1>[^/]+)');
        const regex = new RegExp(`^${pattern}$`);
        const match = pathname.match(regex);
        if (match) {
            return { handler: route.handler, params: match.groups || {} };
        }
    }
    return null;
}

function navigateTo(path) {
    history.pushState(null, '', path);
    handleRoute();
}

function handleRoute() {
    const path = window.location.pathname;

    // Clear dashboard refresh timer
    if (typeof _dashboardRefreshTimer !== 'undefined' && _dashboardRefreshTimer) {
        clearInterval(_dashboardRefreshTimer);
        _dashboardRefreshTimer = null;
    }

    // Reset embed mode
    document.body.classList.remove('embed-mode');

    // Check embed
    if (new URLSearchParams(window.location.search).get('embed') === 'true') {
        document.body.classList.add('embed-mode');
    }

    // Update active nav
    document.querySelectorAll('.nav-item').forEach(item => {
        const href = item.getAttribute('href');
        item.classList.toggle('active', href === path || (href !== '/' && path.startsWith(href)));
    });

    const matched = matchRoute(path);
    if (matched) {
        matched.handler(matched.params);
    } else {
        document.getElementById('page-container').innerHTML = `
      <div class="page-header">
        <h1 class="page-title">404</h1>
      </div>
      <div class="page-body">
        ${renderEmpty('🔍', 'Page not found', 'The page you are looking for does not exist.',
            '<a href="/" class="btn btn-primary" data-link>← Go Home</a>')}
      </div>
    `;
    }

    // Refresh sidebar dashboard list
    loadSidebarDashboards();
}

async function loadSidebarDashboards() {
    try {
        const dashboards = await API.getDashboards();
        const list = document.getElementById('dashboard-nav-list');
        if (!list) return;

        if (dashboards.length > 0) {
            list.innerHTML = `
        <div style="padding: 0 var(--space-md); margin-bottom: var(--space-xs);">
          <span style="font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 1px;">Dashboards</span>
        </div>
        ${dashboards.map(d => `
          <a href="/dashboard/${d.id}" class="nav-item ${window.location.pathname === `/dashboard/${d.id}` ? 'active' : ''}" data-link>
            <span class="nav-icon" style="font-size: 14px;">📊</span>
            <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${d.name}</span>
          </a>
        `).join('')}
      `;
            list.querySelectorAll('[data-link]').forEach(el => {
                el.addEventListener('click', e => { e.preventDefault(); navigateTo(el.getAttribute('href')); });
            });
        } else {
            list.innerHTML = '';
        }
    } catch (e) {
        // Sidebar dashboard list is non-critical
    }
}

// ─── Initialize ───

document.addEventListener('DOMContentLoaded', () => {
    // SPA link handling
    document.addEventListener('click', (e) => {
        const link = e.target.closest('[data-link]');
        if (link) {
            e.preventDefault();
            navigateTo(link.getAttribute('href'));
        }
    });

    // Back/forward
    window.addEventListener('popstate', handleRoute);

    // Close modal on overlay click
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
        if (e.target === e.currentTarget) closeModal();
    });

    // Start
    handleRoute();
});
