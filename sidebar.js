import { getBaseURL, getTimeBucket, filterTabs } from './utils.js';
import { createTabElement, handleNotification, showConfirmationModal } from './dom.js';
import { activateTab, closeTab, loadPinnedTabs, savePinnedTabs, renameGroup, ungroupAll, createNewGroupFromActiveTab, buildGroupContextMenu, getAllTabs, getDontRemindPreference, setDontRemindPreference, findDuplicateTabs, getSessions, saveSession, deleteSession, restoreSession } from './api.js';

document.addEventListener('DOMContentLoaded', function() {
  let allTabs = [];
  let collapsedGroups = {}; // Stores individual group collapse states
  let pinnedTabs = new Set(); // Stores pinned tab IDs
  let contentSearchMatches = new Set(); // Stores tab IDs that match content search
  let selectedTabs = new Set(); // Stores selected tab IDs for bulk actions
      let lastSelectedTabId = null; // For shift-click selection
    let duplicateTabIds = new Set();
  let activeFilter = 'none'; // 'none', 'active', 'sleeping', 'duplicates'
  // filterTabs is now imported from utils.js

  // Helper functions (getBaseURL, getTimeBucket) are now imported from utils.js

  // Show and populate the context menu.
  function showContextMenu(e, tab) {
    e.preventDefault();
    const menu = document.getElementById('contextMenu');
    menu.style.display = 'block';
    menu.style.left = `${e.pageX}px`;
    menu.style.top = `${e.pageY}px`;

    const moveToGroupItem = document.getElementById('moveToGroup');
    const submenu = moveToGroupItem.querySelector('.context-submenu') || document.createElement('div');
    submenu.className = 'context-submenu';

    buildGroupContextMenu(submenu, [tab.id], updateTabsList);
    if (!submenu.parentNode) {
      moveToGroupItem.appendChild(submenu);
    }

    const hideMenu = () => {
      menu.style.display = 'none';
      document.removeEventListener('click', hideMenu);
    };
    setTimeout(() => document.addEventListener('click', hideMenu), 0);
  }

  // Show a context menu for moving a set of tabs
  function showBulkMoveContextMenu(e, tabIds) {
    e.preventDefault();
    e.stopPropagation();

    const menu = document.getElementById('bulkActionsMenu');
    buildGroupContextMenu(menu, tabIds, updateTabsList);
    
    // Position the menu at a fixed position near the top of the screen
    // This ensures it's always visible regardless of button position
    menu.style.position = 'fixed';
    menu.style.top = '50px';
    menu.style.right = '350px'; // Position it away from the right sidebar
    menu.style.display = 'block';
    menu.style.maxHeight = '80vh'; // Limit height to ensure it fits on screen
    menu.style.overflowY = 'auto'; // Add scrolling if needed
    menu.style.zIndex = '1000'; // Ensure it's above other elements
    
    const hideMenu = () => {
      menu.style.display = 'none';
      document.removeEventListener('click', hideMenu);
    };
    setTimeout(() => document.addEventListener('click', hideMenu), 0);
  }

  // --- API Wrappers ---
  // These functions will be passed to the DOM layer.
  const onTabClick = (tabId, windowId) => {
    activateTab(tabId, windowId);
  };

  const onTabClose = (tabId) => {
    closeTab(tabId, updateTabsList);
  };

  const onPinToggle = (tabId) => {
    if (pinnedTabs.has(tabId)) {
      pinnedTabs.delete(tabId);
    } else {
      pinnedTabs.add(tabId);
    }
    savePinnedTabs(pinnedTabs);
    updateTabsList();
  };

  const onContextMenu = (e, tab) => {
    showContextMenu(e, tab);
  };

  const onCheckboxChange = (tabId, isChecked) => {
    handleTabSelection(tabId, isChecked);
  };


  // Render tabs based on the current grouping mode.
  function renderTabs(tabs) {
    const pinnedContainer = document.getElementById("pinnedTabsContainer");
    const container = document.getElementById("tabsContainer");
    pinnedContainer.innerHTML = "";
    container.innerHTML = "";

    const regularTabs = [];
    tabs.forEach(tab => {
      if (pinnedTabs.has(tab.id)) {
                            const tabElement = createTabElement(tab, 
        { pinnedTabs, selectedTabs, duplicateTabIds }, 
        { onTabClick, onTabClose, onPinToggle, onContextMenu, onCheckboxChange }
      );
      pinnedContainer.appendChild(tabElement);
      } else {
        regularTabs.push(tab);
      }
    });

    const groupingMode = document.getElementById("groupSelect").value;
    let groups = {};

    if (groupingMode === "chrome") {
      regularTabs.forEach(tab => {
        // Use "Ungrouped" if no group is assigned.
        let key = (typeof tab.groupId === "undefined" || tab.groupId === -1) 
                    ? "Ungrouped" 
                    : ("Group " + tab.groupId);
        groups[key] = groups[key] || [];
        groups[key].push(tab);
      });
      // Sort group keys: show "Ungrouped" first; then sort by numeric id.
      let sortedGroupKeys = Object.keys(groups).sort((a, b) => {
        if (a === "Ungrouped") return -1;
        if (b === "Ungrouped") return 1;
        const numA = parseInt(a.split(" ")[1]);
        const numB = parseInt(b.split(" ")[1]);
        return numA - numB;
      });
      renderGroupSections(sortedGroupKeys, groups, groupingMode);
      updateGroupHeaderTitles(); // Update group headers with real titles.
    } else if (groupingMode === "site") {
      regularTabs.forEach(tab => {
        const key = getBaseURL(tab);
        groups[key] = groups[key] || [];
        groups[key].push(tab);
      });
      let sortedGroupKeys = Object.keys(groups).sort((a, b) => a.localeCompare(b));
      renderGroupSections(sortedGroupKeys, groups, groupingMode);
    } else if (groupingMode === "window") {
      // First, group tabs by windowId
      regularTabs.forEach(tab => {
        const key = tab.windowId;
        groups[key] = groups[key] || [];
        groups[key].push(tab);
      });

      // Get window names and then render sections
      const windowIds = Object.keys(groups).map(id => parseInt(id));
      const promises = windowIds.map(id => chrome.windows.get(id).catch(() => ({ id: id, title: null })));

      Promise.all(promises).then(windows => {
        const windowNames = {};
        windows.forEach(win => {
          windowNames[win.id] = win.title || `Window ${win.id}`;
        });

        // Create a new groups object with names as keys
        const namedGroups = {};
        for (const id in groups) {
          const name = windowNames[id];
          namedGroups[name] = groups[id];
        }

        let sortedGroupKeys = Object.keys(namedGroups).sort((a, b) => a.localeCompare(b));
        renderGroupSections(sortedGroupKeys, namedGroups, groupingMode);
        updateToggleButtonText(); // Update button text after rendering
      });
    } else if (groupingMode === "time") {
      regularTabs.forEach(tab => {
        const key = getTimeBucket(tab);
        groups[key] = groups[key] || [];
        groups[key].push(tab);
      });
      const bucketOrder = ["Today", "This Week", "Earlier"];
      let sortedGroupKeys = bucketOrder.filter(key => groups[key]);
      renderGroupSections(sortedGroupKeys, groups, groupingMode);
    }

    updateToggleButtonText();

    const noResults = document.getElementById("noResults");
    noResults.style.display = tabs.length === 0 ? "block" : "none";
  }

  // Render individual group sections.
  function renderGroupSections(sortedGroupKeys, groups, groupingMode) {
    const container = document.getElementById("tabsContainer");
    sortedGroupKeys.forEach(groupKey => {
      let isCollapsed = collapsedGroups[groupKey] === true;
      const groupHeader = document.createElement("div");
      groupHeader.className = "group-header";

      const groupTitle = document.createElement("span");
      groupTitle.className = "group-title";

      // For Chrome Groups mode, add controls.
      if (groupingMode === "chrome" && groupKey !== "Ungrouped") {
        const groupId = parseInt(groupKey.split(" ")[1]);
        groupHeader.dataset.groupId = groupId;
        groupHeader.dataset.count = groups[groupKey].length;
        groupTitle.textContent = `Group ${groupId} (${groups[groupKey].length})`;

        const groupControls = document.createElement("div");
        groupControls.className = "group-controls";

        const renameBtn = document.createElement("button");
        renameBtn.textContent = "✏️";
        renameBtn.title = "Rename group";
        renameBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          handleRenameGroup(groupId);
        });

        const ungroupBtn = document.createElement("button");
        ungroupBtn.textContent = "❌";
        ungroupBtn.title = "Ungroup all tabs";
        ungroupBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          handleUngroup(groupId);
        });

        groupControls.appendChild(renameBtn);
        groupControls.appendChild(ungroupBtn);
        groupHeader.appendChild(groupTitle);
        groupHeader.appendChild(groupControls);

      } else {
        groupTitle.textContent = `${groupKey} (${groups[groupKey].length})`;
        groupHeader.appendChild(groupTitle);
      }
      
      groupHeader.addEventListener("click", function() {
        // Don't collapse/expand when clicking controls
        if (event.target.tagName === 'BUTTON') return;
        collapsedGroups[groupKey] = !isCollapsed;
        updateTabsList();
      });
      container.appendChild(groupHeader);

      if (!isCollapsed) {
        let sortOrder = document.getElementById("sortSelect").value;
        let groupTabs = groups[groupKey].slice();
        if (sortOrder === "title") {
          groupTabs.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
        } else if (sortOrder === "date") {
          groupTabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
        }
        groupTabs.forEach(tab => {
                                    const tabElement = createTabElement(tab, 
          { pinnedTabs, selectedTabs, duplicateTabIds }, 
          { onTabClick, onTabClose, onPinToggle, onContextMenu, onCheckboxChange }
        );
        container.appendChild(tabElement);
        });
      }
    });
  }

  // Group management functions are now in api.js
  const handleRenameGroup = (groupId) => renameGroup(groupId, updateTabsList);
  const handleUngroup = (groupId) => ungroupAll(groupId, updateTabsList);
    const handleNewGroup = () => createNewGroupFromActiveTab(updateTabsList);

  // --- Session Management --- 
  async function renderSessions() {
    const sessions = await getSessions();
    const listContainer = document.getElementById('savedSessionsList');
    if (!listContainer) return;

    listContainer.innerHTML = '';
    for (const name in sessions) {
      const session = sessions[name];
      const item = document.createElement('div');
      item.className = 'saved-session-item';
      
      const nameEl = document.createElement('span');
      nameEl.className = 'session-name';
      nameEl.textContent = name;
      nameEl.title = `${session.length} tabs`;

      const controls = document.createElement('div');
      controls.className = 'session-item-controls';

      const restoreBtn = document.createElement('button');
      restoreBtn.textContent = 'Restore';
      restoreBtn.className = 'session-restore-btn';
      restoreBtn.onclick = () => restoreSession(session);

      const deleteBtn = document.createElement('button');
      deleteBtn.textContent = 'Delete';
      deleteBtn.className = 'session-delete-btn';
      deleteBtn.onclick = async () => {
        if (confirm(`Are you sure you want to delete the "${name}" session?`)) {
          await deleteSession(name);
          renderSessions();
        }
      };

      controls.appendChild(restoreBtn);
      controls.appendChild(deleteBtn);
      item.appendChild(nameEl);
      item.appendChild(controls);
      listContainer.appendChild(item);
    }
  }

  // Update group headers (in Chrome Groups mode) using chrome.tabGroups.query.
  function updateGroupHeaderTitles() {
    const groupingMode = document.getElementById("groupSelect").value;
    if (groupingMode !== "chrome") return;
    if (!(chrome.tabGroups && typeof chrome.tabGroups.query === 'function')) {
      return; // Cannot update if API not available.
    }
    chrome.tabGroups.query({}, function(allGroups) {
      // Build a dictionary: key = group id (number), value = group object.
      let groupsDict = {};
      allGroups.forEach(g => { groupsDict[g.id] = g; });
      // Find all group headers that have a dataset.groupId.
      const headers = document.querySelectorAll(".group-header");
      headers.forEach(header => {
        if (header.dataset.groupId) {
          const groupTitleSpan = header.querySelector('.group-title');
          if (!groupTitleSpan) return;

          let groupId = parseInt(header.dataset.groupId);
          let count = header.dataset.count;

          if (groupsDict[groupId]) {
            let title = groupsDict[groupId].title;
            if (!title || title.trim() === "") {
              title = "Unnamed Group";
            }
            groupTitleSpan.textContent = `${title} (${count})`;
            header.style.backgroundColor = groupsDict[groupId].color || "#4a90e2";
          } else {
            groupTitleSpan.textContent = `Group ${groupId} (${count})`;
          }
        }
      });
    });
  }

  // Update the toggle-all button text.
  function updateToggleButtonText() {
    const btn = document.getElementById("toggleAll");
    if (!btn) return;

    const headers = document.querySelectorAll(".group-header");
    if (headers.length === 0) {
      btn.textContent = "Collapse All";
      return;
    }

    let allCollapsed = true;
    headers.forEach(header => {
      // Extract group key from the header text (before the parentheses)
      const headerText = header.querySelector('.group-title') ? 
        header.querySelector('.group-title').textContent : 
        header.textContent;
      const groupKey = headerText.split(' (')[0];
      
      if (!collapsedGroups[groupKey]) {
        allCollapsed = false;
      }
    });
    btn.textContent = allCollapsed ? "Expand All" : "Collapse All";
  }

  // Toggle collapse/expand state for all groups.
  async function toggleAllGroups() {
    const groupingMode = document.getElementById("groupSelect").value;
    let groupKeys = [];

    // Determine all possible group keys for the current mode
    if (groupingMode === 'time') {
      groupKeys = ["Today", "This Week", "Earlier"];
    } else {
      const groups = {};
      allTabs.forEach(tab => {
        let key;
        if (groupingMode === 'site') {
          key = getBaseURL(tab);
        } else if (groupingMode === 'chrome') {
          key = (typeof tab.groupId === "undefined" || tab.groupId === -1) ? "Ungrouped" : `Group ${tab.groupId}`;
        } else if (groupingMode === 'window') {
          key = tab.windowId; // Use ID temporarily
        }
        if (key) {
          groups[key] = true;
        }
      });

      if (groupingMode === 'window') {
        const windowIds = Object.keys(groups).map(id => parseInt(id));
        const windows = await Promise.all(windowIds.map(id => chrome.windows.get(id)));
        groupKeys = windows.map(win => win.title || `Window ${win.id}`);
      } else {
        groupKeys = Object.keys(groups);
      }
    }

    // Check if all are currently collapsed
    const allCollapsed = groupKeys.every(key => collapsedGroups[key]);

    // Set the new state
    const shouldCollapse = !allCollapsed;
    groupKeys.forEach(key => {
      collapsedGroups[key] = shouldCollapse;
    });

    await updateTabsList();
  }

  // Handle tab selection via checkboxes
  function handleTabSelection(tabId, isChecked) {
    if (isChecked) {
      selectedTabs.add(tabId);
      
      // Auto-expand the Bulk Actions accordion when a tab is selected
      expandBulkActionsAccordion();
    } else {
      selectedTabs.delete(tabId);
    }
    updateSelectionUI();
  }
  
  // Expands the Bulk Actions accordion section
  function expandBulkActionsAccordion() {
    // Only in the full tab page view
    if (!window.location.pathname.includes('tab.html')) return;
    
    // Find the Bulk Actions accordion header
    const bulkActionsHeader = Array.from(document.querySelectorAll('.accordion-header'))
      .find(header => header.textContent === 'Bulk Actions');
      
    if (bulkActionsHeader && !bulkActionsHeader.classList.contains('active')) {
      // Simulate a click on the header to expand it
      bulkActionsHeader.click();
    }
  }
  
  // Select all currently visible tabs
  function selectAllVisibleTabs() {
    if (!window.currentlyFilteredTabs) return;
    
    // First check if all visible tabs are already selected
    const visibleTabIds = new Set(window.currentlyFilteredTabs.map(tab => tab.id));
    const allAlreadySelected = Array.from(visibleTabIds).every(id => selectedTabs.has(id));
    
    if (allAlreadySelected) {
      // If all are selected, deselect them (toggle behavior)
      visibleTabIds.forEach(id => selectedTabs.delete(id));
    } else {
      // Otherwise select all visible tabs
      visibleTabIds.forEach(id => selectedTabs.add(id));
      
      // Make sure the Bulk Actions accordion is expanded
      expandBulkActionsAccordion();
    }
    
    updateSelectionUI();
  }

  // Update UI elements related to multi-selection
  function updateSelectionUI() {
    // Update visual state of tabs and checkboxes
    document.querySelectorAll('.tab').forEach(el => {
      const tabId = parseInt(el.dataset.tabId);
      const isSelected = selectedTabs.has(tabId);
            el.classList.toggle('selected', isSelected);
            const checkbox = el.querySelector('.selection-checkbox');
      if (checkbox) {
        checkbox.checked = isSelected;
      }
    });

    // Update count and button state
    const selectedCountEl = document.getElementById('selectedCount');
    const moveSelectedBtn = document.getElementById('moveSelectedBtn');
    const selectAllBtn = document.getElementById('selectAllBtn');
    
    if (selectedCountEl) {
      selectedCountEl.textContent = selectedTabs.size;
      moveSelectedBtn.disabled = selectedTabs.size === 0;
      
      // Update Select All button text based on selection state
      if (selectAllBtn && window.currentlyFilteredTabs) {
        const visibleTabIds = window.currentlyFilteredTabs.map(tab => tab.id);
        const allSelected = visibleTabIds.length > 0 && 
                          visibleTabIds.every(id => selectedTabs.has(id));
        selectAllBtn.textContent = allSelected ? 'Deselect All' : 'Select All Visible';
      }
    }
  }

  // Main update function: orchestrates fetching, filtering, and rendering.
  async function updateTabsList() {
    if (window.location.pathname.includes('tab.html')) {
      selectedTabs.clear();
      updateSelectionUI();
    }

    const query = document.getElementById("searchBar").value;
    const searchInContent = document.getElementById('searchInContent').checked;

        const { all, contentMatches: matches, hasCollapsedGroups } = await getAllTabs(query, searchInContent);

    if (searchInContent && hasCollapsedGroups) {
      const shouldRemind = !(await getDontRemindPreference());
      if (shouldRemind) {
        handleNotification(true, (dontRemind) => {
          if (dontRemind) {
            setDontRemindPreference(true);
          }
        });
      }
    } else {
      handleNotification(false, () => {});
    }
    allTabs = all;
    contentSearchMatches = matches;

                let tabsToRender = filterTabs(query, allTabs, contentSearchMatches, searchInContent);

    // Apply active filter if one is set
    if (activeFilter === 'active') {
      tabsToRender = tabsToRender.filter(t => !t.discarded);
    } else if (activeFilter === 'sleeping') {
      tabsToRender = tabsToRender.filter(t => t.discarded);
    } else if (activeFilter === 'duplicates') {
      tabsToRender = tabsToRender.filter(t => duplicateTabIds.has(t.id));
    }
    
    // Store currently filtered tabs for Select All functionality
    window.currentlyFilteredTabs = tabsToRender;

    
    renderTabs(tabsToRender);

    if (window.location.pathname.includes('tab.html')) {
      // --- Deduplication ---
      const { duplicates } = findDuplicateTabs(allTabs);
      duplicateTabIds = duplicates;

      const duplicatesSummary = document.getElementById('duplicates-summary');
      const duplicateTabsCount = document.getElementById('duplicateTabs');
      if (duplicatesSummary && duplicateTabsCount) {
        const hasDuplicates = duplicateTabIds.size > 0;
        duplicatesSummary.classList.toggle('is-hidden', !hasDuplicates);
        duplicateTabsCount.textContent = duplicateTabIds.size;
      }

      const total = allTabs.length;
      const sleeping = allTabs.filter(t => t.discarded).length;
      
      // Update totalTabs if it exists (classic UI), otherwise update totalTabsStatus
      const totalTabsEl = document.getElementById('totalTabs');
      const totalTabsStatusEl = document.getElementById('totalTabsStatus');
      if (totalTabsEl) {
        totalTabsEl.textContent = total;
      }
      if (totalTabsStatusEl) {
        totalTabsStatusEl.textContent = total;
      }
      
      document.getElementById('activeTabs').textContent = total - sleeping;
      document.getElementById('sleepingTabs').textContent = sleeping;

      // Update active filter UI
      document.querySelectorAll('.filter-link').forEach(link => {
        const filterType = link.id.split('-')[1];
        link.parentElement.classList.toggle('active-filter', activeFilter === filterType);
      });

      // Update control bar filter button UI
      document.querySelectorAll('.stat-filter-btn').forEach(button => {
        const filterType = button.id.split('-')[1];
        button.classList.toggle('active', activeFilter === filterType);
      });
    }
  }

  // --- Event Listeners ---
  document.getElementById("searchBar").addEventListener("input", updateTabsList);
  document.getElementById("sortSelect").addEventListener("change", updateTabsList);
  document.getElementById("groupSelect").addEventListener("change", function() {
    collapsedGroups = {}; // Reset collapse states on mode change.
    updateTabsList();
  });
  document.getElementById("toggleAll").addEventListener("click", toggleAllGroups);
  document.getElementById("searchInContent").addEventListener("change", updateTabsList);
  document.getElementById("newGroupBtn").addEventListener("click", handleNewGroup);

  // Add listener for the expand button, if it exists
  const expandBtn = document.getElementById('expandViewBtn');
  if (expandBtn) {
    expandBtn.addEventListener('click', () => {
      chrome.tabs.create({ url: 'tab.html' });
    });
  }

  // Add listener for the move selected button, if it exists
  const moveSelectedBtn = document.getElementById('moveSelectedBtn');
  if (moveSelectedBtn) {
    moveSelectedBtn.addEventListener('click', (e) => {
      if (selectedTabs.size > 0) {
        showBulkMoveContextMenu(e, Array.from(selectedTabs));
      }
    });
  }
  
  // Select All button handler
  const selectAllBtn = document.getElementById('selectAllBtn');
  if (selectAllBtn) {
    selectAllBtn.addEventListener('click', selectAllVisibleTabs);
  }

  // --- Deduplication Event Listener ---
    // --- Filter Link Event Listeners ---
  document.querySelectorAll('.filter-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const filterType = e.currentTarget.id.split('-')[1];
      
      // Toggle filter off if clicking the active one
      if (activeFilter === filterType) {
        activeFilter = 'none';
      } else {
        activeFilter = filterType;
      }
      updateTabsList();
    });
  });

  // --- Filter Button Event Listeners (for new control bar buttons) ---
  document.querySelectorAll('.stat-filter-btn').forEach(button => {
    button.addEventListener('click', (e) => {
      e.preventDefault();
      const filterType = e.currentTarget.id.split('-')[1];
      
      // Toggle filter off if clicking the active one
      if (activeFilter === filterType) {
        activeFilter = 'none';
      } else {
        activeFilter = filterType;
      }
      updateTabsList();
    });
  });

    // --- Accordion Logic ---
  const accordionHeaders = document.querySelectorAll('.accordion-header');
  accordionHeaders.forEach(header => {
    header.addEventListener('click', () => {
      const currentlyActive = document.querySelector('.accordion-header.active');
      if (currentlyActive && currentlyActive !== header) {
        currentlyActive.classList.remove('active');
        currentlyActive.nextElementSibling.style.maxHeight = 0;
        currentlyActive.nextElementSibling.style.padding = '0 15px';
      }

      header.classList.toggle('active');
      const content = header.nextElementSibling;
      if (header.classList.contains('active')) {
        content.style.maxHeight = content.scrollHeight + 'px';
        content.style.padding = '0 15px'; // Keep padding consistent
      } else {
        content.style.maxHeight = 0;
        content.style.padding = '0 15px';
      }
    });
  });

  // Open the first accordion item by default
  if (accordionHeaders.length > 0) {
    accordionHeaders[0].click();
  }

  const closeDuplicatesBtn = document.getElementById('closeDuplicatesBtn');
  if (closeDuplicatesBtn) {
    closeDuplicatesBtn.addEventListener('click', () => {
      if (duplicateTabIds.size === 0) return;

      const tabsToClose = allTabs.filter(t => duplicateTabIds.has(t.id));
      
      showConfirmationModal(tabsToClose, (confirmed) => {
        if (confirmed) {
          chrome.tabs.remove(Array.from(duplicateTabIds), () => {
            // The list will refresh automatically via the onRemoved listener
          });
        }
      });
    });
  }

  chrome.tabs.onCreated.addListener(updateTabsList);
  chrome.tabs.onRemoved.addListener(updateTabsList);
  chrome.tabs.onUpdated.addListener(updateTabsList);
  chrome.tabs.onMoved.addListener(updateTabsList);
  chrome.tabs.onAttached.addListener(updateTabsList);
  chrome.tabs.onDetached.addListener(updateTabsList);
  chrome.tabs.onActivated.addListener(updateTabsList);

  // Listen for window events to keep window names up-to-date
  chrome.windows.onFocusChanged.addListener(updateTabsList);
  chrome.windows.onCreated.addListener(updateTabsList);
  chrome.windows.onRemoved.addListener(updateTabsList);

  // --- Drag and Drop Logic ---
  let draggedTab = null;
  let placeholder = null;

  function createDropPlaceholder() {
    const el = document.createElement("div");
    el.className = "drop-placeholder";
    return el;
  }

  document.getElementById('tabsContainer').addEventListener('dragstart', e => {
    if (e.target.classList.contains('tab')) {
      draggedTab = e.target;
      e.dataTransfer.setData('text/plain', e.target.dataset.tabId);
      e.target.classList.add('dragging');
      placeholder = createDropPlaceholder();
    }
  });

  document.getElementById('tabsContainer').addEventListener('dragover', e => {
    e.preventDefault();
    if (!draggedTab) return;

    const overElement = e.target.closest('.tab, .group-header');
    if (overElement) {
      const rect = overElement.getBoundingClientRect();
      const isAfter = e.clientY > rect.top + rect.height / 2;

      if (isAfter) {
        overElement.parentNode.insertBefore(placeholder, overElement.nextSibling);
      } else {
        overElement.parentNode.insertBefore(placeholder, overElement);
      }
    }
  });

  document.getElementById('tabsContainer').addEventListener('dragleave', e => {
    if (e.relatedTarget === null || !e.currentTarget.contains(e.relatedTarget)) {
      if (placeholder && placeholder.parentNode) {
        placeholder.parentNode.removeChild(placeholder);
        placeholder = null;
      }
    }
  });

  document.getElementById('tabsContainer').addEventListener('drop', e => {
    e.preventDefault();
    if (!draggedTab || !placeholder || !placeholder.parentNode) return;

    const tabId = parseInt(draggedTab.dataset.tabId, 10);
    const dropTarget = placeholder.previousElementSibling;
    const dropGroupHeader = e.target.closest('.group-header');

    let newIndex = -1;
    if (dropTarget && dropTarget.dataset.tabId) {
      const targetTabId = parseInt(dropTarget.dataset.tabId, 10);
      const targetTab = allTabs.find(t => t.id === targetTabId);
      if (targetTab) {
        newIndex = targetTab.index + 1;
      }
    }

    if (dropGroupHeader && dropGroupHeader.dataset.groupId) {
      const groupId = parseInt(dropGroupHeader.dataset.groupId, 10);
      chrome.tabs.group({ tabIds: [tabId], groupId: groupId }, () => {
        if (newIndex !== -1) {
          chrome.tabs.move(tabId, { index: newIndex }, updateTabsList);
        } else {
          updateTabsList();
        }
      });
    } else {
      chrome.tabs.move(tabId, { index: newIndex }, updateTabsList);
    }

    draggedTab.classList.remove('dragging');
    if (placeholder && placeholder.parentNode) {
      placeholder.parentNode.removeChild(placeholder);
    }
    draggedTab = null;
    placeholder = null;
  });

  document.getElementById('tabsContainer').addEventListener('dragend', e => {
    if (draggedTab) {
      draggedTab.classList.remove('dragging');
    }
    if (placeholder && placeholder.parentNode) {
      placeholder.parentNode.removeChild(placeholder);
    }
    draggedTab = null;
    placeholder = null;
  });

  // Pinning logic is now handled by onPinToggle and api.js

  // Initial load.
    // --- Session Management Event Listeners ---
  const saveSessionBtn = document.getElementById('saveSessionBtn');
  const sessionNameInput = document.getElementById('sessionNameInput');

  if (saveSessionBtn && sessionNameInput) {
    saveSessionBtn.addEventListener('click', async () => {
      const name = sessionNameInput.value.trim();
      if (!name) {
        alert('Please enter a name for the session.');
        return;
      }
      await saveSession(name);
      sessionNameInput.value = '';
      renderSessions();
    });
  }

  // Initial load.
  loadPinnedTabs().then(loadedPins => {
    pinnedTabs = loadedPins;
    updateTabsList();
    renderSessions();
  });
});
