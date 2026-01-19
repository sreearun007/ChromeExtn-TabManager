// UI Enhancement utilities for the enhanced classic view

document.addEventListener('DOMContentLoaded', function() {
  // Clean up any old modern UI preferences
  localStorage.removeItem('preferred-ui');
  localStorage.removeItem('panel-collapsed');
  
  // Add version indicator
  const versionIndicator = document.createElement('div');
  versionIndicator.style.cssText = `
    position: fixed;
    bottom: 10px;
    right: 10px;
    background: rgba(0,0,0,0.7);
    color: white;
    padding: 5px 10px;
    border-radius: 15px;
    font-size: 11px;
    z-index: 1000;
    transition: opacity 0.3s;
    pointer-events: none;
  `;
  
  if (window.location.pathname.includes('tab.html')) {
    versionIndicator.textContent = 'Enhanced UI';
  } else {
    versionIndicator.textContent = 'Sidebar View';
  }
  
  document.body.appendChild(versionIndicator);
  
  // Auto-hide version indicator after 3 seconds
  setTimeout(() => {
    versionIndicator.style.opacity = '0.3';
  }, 3000);
  
  // Enhanced classic UI functionality
  if (window.location.pathname.includes('tab.html')) {
    // Density toggle functionality
    const viewDensity = document.getElementById('viewDensity');
    if (viewDensity) {
      viewDensity.addEventListener('click', () => {
        document.body.classList.toggle('dense');
        localStorage.setItem('view-dense', document.body.classList.contains('dense'));
      });
      
      // Restore density
      const wasDense = localStorage.getItem('view-dense') === 'true';
      if (wasDense) {
        document.body.classList.add('dense');
      }
    }
    
    // Update visible tabs count for enhanced UI status bar
    function updateTabsCount() {
      const visibleTabs = document.querySelectorAll('.tab:not([style*="display: none"])').length;
      const visibleCountElement = document.getElementById('visibleTabsCount');
      if (visibleCountElement) {
        visibleCountElement.textContent = visibleTabs;
      }
      
      // Also update total tabs status from main total
      const mainTotal = document.getElementById('totalTabs');
      const statusTotal = document.getElementById('totalTabsStatus');
      if (mainTotal && statusTotal && mainTotal.textContent) {
        statusTotal.textContent = mainTotal.textContent;
      }
    }
    
    // Observer for enhanced UI
    const observer = new MutationObserver(updateTabsCount);
    const tabsContainer = document.getElementById('tabsContainer');
    if (tabsContainer) {
      observer.observe(tabsContainer, { childList: true, subtree: true });
    }
    
    // Initial count update
    setTimeout(updateTabsCount, 100);
  }
});
