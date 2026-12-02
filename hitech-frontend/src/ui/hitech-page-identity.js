// Presentation-only route marker. Does not change navigation or application state.
const knownPages = new Set([
  'login', 'dashboard', 'patients', 'appointments', 'consultation',
  'doctors', 'departments', 'invoices', 'daily-report', 'medicines',
  'dispensing', 'lab-requests', 'radiology-requests', 'physiotherapy',
  'staff', 'hospital-settings', 'cashier-daily-report'
]);
function synchronizeHitechPage() {
  const page = window.location.pathname.split('/').filter(Boolean)[0] || 'dashboard';
  const value = knownPages.has(page) ? page : 'other';
  if (document.documentElement.dataset.hitechPage !== value) {
    document.documentElement.dataset.hitechPage = value;
  }
}
synchronizeHitechPage();
window.addEventListener('popstate', synchronizeHitechPage);
const root = document.getElementById('root');
if (root) {
  new MutationObserver(synchronizeHitechPage).observe(root, {childList: true, subtree: true});
}
