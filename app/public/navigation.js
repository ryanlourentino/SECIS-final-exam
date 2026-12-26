const page = document.documentElement;
const compactScreen = window.matchMedia('(max-width: 960px)');
const preference = 'top500.sidebar';

try {
  page.classList.toggle('collapsed', localStorage.getItem(preference) === 'collapsed');
} catch {
  // The sidebar also works when browser storage is disabled.
}

function updateSidebar() {
  const toggle = document.getElementById('toggle-nav');
  const overlay = compactScreen.matches && page.classList.contains('drawer-open');
  const expanded = compactScreen.matches ? overlay : !page.classList.contains('collapsed');
  toggle.setAttribute('aria-expanded', String(expanded));
  toggle.setAttribute('aria-label', expanded ? 'Collapse sidebar' : 'Expand sidebar');
  document.querySelector('main').inert = overlay;
  document.querySelector('footer').inert = overlay;
  document.querySelectorAll('#reports a').forEach(link => {
    if (expanded) link.removeAttribute('title');
    else link.title = link.textContent.trim();
  });
}

function closeDrawer() {
  page.classList.remove('drawer-open');
  updateSidebar();
}

document.addEventListener('click', event => {
  if (event.target.closest('#toggle-nav')) {
    if (compactScreen.matches) {
      page.classList.toggle('drawer-open');
    } else {
      const collapsed = page.classList.toggle('collapsed');
      try {
        localStorage.setItem(preference, collapsed ? 'collapsed' : 'expanded');
      } catch {
        // Retain the current setting for this page.
      }
    }
    updateSidebar();
  } else if (event.target.closest('.nav-backdrop')) {
    closeDrawer();
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && page.classList.contains('drawer-open')) {
    closeDrawer();
    document.getElementById('toggle-nav').focus();
  }
});

// HTMX replaces the body during navigation but keeps the document element.
document.addEventListener('htmx:afterSwap', event => {
  if (event.detail.target === document.body) closeDrawer();
});
document.addEventListener('htmx:historyRestore', closeDrawer);
compactScreen.addEventListener('change', closeDrawer);
updateSidebar();
