/**
 * Activates a tab and focuses its window.
 * @param {number} tabId - The ID of the tab to activate.
 * @param {number} windowId - The ID of the window to focus.
 */
export function activateTab(tabId, windowId) {
  chrome.tabs.update(tabId, { active: true });
  chrome.windows.update(windowId, { focused: true });
  // In popup view, this will also close the popup
  if (window.location.pathname.includes('sidebar.html')) {
    window.close();
  }
}

/**
 * Closes a tab and then executes a callback.
 * @param {number} tabId - The ID of the tab to close.
 * @param {function} callback - Function to call after the tab is closed.
 */
export function closeTab(tabId, callback) {
  chrome.tabs.remove(tabId, callback);
}

/**
 * Loads the set of pinned tab IDs from local storage.
 * @returns {Promise<Set<number>>} A promise that resolves with the set of pinned tabs.
 */
export function loadPinnedTabs() {
  return new Promise(resolve => {
    chrome.storage.local.get(['pinnedTabs'], result => {
      resolve(new Set(result.pinnedTabs || []));
    });
  });
}

/**
 * Saves the set of pinned tab IDs to local storage.
 * @param {Set<number>} pinnedTabs - The set of pinned tab IDs to save.
 */
export function savePinnedTabs(pinnedTabs) {
  chrome.storage.local.set({ pinnedTabs: Array.from(pinnedTabs) });
}

/**
 * Renames a tab group.
 * @param {number} groupId - The ID of the group to rename.
 * @param {function} callback - Function to call after renaming.
 */
export function renameGroup(groupId, callback) {
  const newName = prompt("Enter new group name:");
  if (newName !== null) {
    chrome.tabGroups.update(groupId, { title: newName }, callback);
  }
}

/**
 * Ungroups all tabs in a given group.
 * @param {number} groupId - The ID of the group to ungroup.
 * @param {function} callback - Function to call after ungrouping.
 */
export function ungroupAll(groupId, callback) {
  chrome.tabs.query({ groupId }, (tabs) => {
    const tabIds = tabs.map(t => t.id);
    chrome.tabs.ungroup(tabIds, callback);
  });
}

/**
 * Creates a new group from the currently active tab.
 * @param {function} callback - Function to call after creation.
 */
export function createNewGroupFromActiveTab(callback) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs.length > 0) {
      const tabId = tabs[0].id;
      chrome.tabs.group({ tabIds: [tabId] }, (groupId) => {
        const newName = prompt("Enter new group name:", "New Group");
        if (newName) {
          chrome.tabGroups.update(groupId, { title: newName }, callback);
        } else {
          callback();
        }
      });
    } else {
      alert("No active tab to create a group with.");
    }
  });
}

/**
 * Populates a context menu with tab group options.
 * @param {HTMLElement} menu - The menu element to populate.
 * @param {number[]} tabIds - The IDs of the tabs to be moved.
 * @param {function} callback - Function to call after an action.
 */
/**
 * Fetches all tabs, performs content search if needed, and returns them.
 * @param {string} query - The search query.
 * @param {boolean} searchInContent - Whether to search in page content.
 * @returns {Promise<{all: object[], filtered: object[], contentMatches: Set<number>}>}
 */
export async function getAllTabs(query, searchInContent) {
  let hasCollapsedGroups = false;
  let contentMatches = new Set();

  if (searchInContent && query) {
    const allGroups = await chrome.tabGroups.query({});
    const collapsedGroupIds = new Set(allGroups.filter(g => g.collapsed).map(g => g.id));

    const windows = await chrome.windows.getAll({ populate: true });
    let activeTabs = [];
    windows.forEach(win => {
      if (win.tabs) {
                const nonDiscarded = win.tabs.filter(t => !t.discarded);
        activeTabs = activeTabs.concat(nonDiscarded);

        // Check if any tabs that *could* be searched are in a collapsed group
        if (nonDiscarded.some(t => collapsedGroupIds.has(t.groupId))) {
          hasCollapsedGroups = true;
        }
      }
    });

    const searchPromises = activeTabs.map(tab =>
      chrome.tabs.sendMessage(tab.id, { type: 'search-content', query })
        .then(response => {
          if (response && response.found) {
            contentMatches.add(tab.id);
          }
        })
        .catch(() => { /* Ignore errors */ })
    );
    await Promise.all(searchPromises);
  }

  return new Promise(resolve => {
    chrome.windows.getAll({ populate: true }, (windows) => {
      let all = [];
      windows.forEach(win => {
        if (win.tabs) all = all.concat(win.tabs);
      });
            resolve({ all, contentMatches, hasCollapsedGroups });
    });
  });
}

export function getDontRemindPreference() {
  return new Promise(resolve => {
    chrome.storage.sync.get(['dontRemindCollapsed'], result => {
      resolve(result.dontRemindCollapsed || false);
    });
  });
}

export function setDontRemindPreference(value) {
  chrome.storage.sync.set({ dontRemindCollapsed: value });
}

/**
 * Finds all but the first occurrence of tabs with the same URL.
 * @param {object[]} tabs - The list of all open tabs.
 * @returns {Set<number>} A set of tab IDs that are duplicates.
 */
export function findDuplicateTabs(tabs) {
  const urlMap = new Map();
  const duplicates = new Set();
  const duplicateURLs = new Set();

  tabs.forEach(tab => {
    if (!tab.url || tab.url.startsWith('chrome://')) return;

    if (urlMap.has(tab.url)) {
      urlMap.get(tab.url).push(tab.id);
    } else {
      urlMap.set(tab.url, [tab.id]);
    }
  });

  for (const [url, ids] of urlMap.entries()) {
    if (ids.length > 1) {
      duplicateURLs.add(url);
      // Keep the first one, mark the rest as duplicates
      ids.slice(1).forEach(id => duplicates.add(id));
    }
  }

  return { duplicates, duplicateURLs };
}

/**
 * Session Management Functions
 */

export function getSessions() {
  return new Promise(resolve => {
    chrome.storage.local.get(['sessions'], result => {
      resolve(result.sessions || {});
    });
  });
}

export async function saveSession(name) {
  const windows = await chrome.windows.getAll({ populate: true });
  const allGroups = await chrome.tabGroups.query({});
  
  const groupMap = new Map(allGroups.map(g => [g.id, g]));

  const sessionData = {
    windows: windows.map(win => {
      const windowTabs = win.tabs
        .filter(t => t.url && !t.url.startsWith('chrome://'))
        .map(t => ({ url: t.url, pinned: t.pinned, groupId: t.groupId }));
      
      const windowGroupIds = new Set(windowTabs.map(t => t.groupId));
      const windowGroups = Array.from(windowGroupIds)
        .filter(id => id !== -1 && groupMap.has(id))
        .map(id => {
          const group = groupMap.get(id);
          return { id: group.id, title: group.title, color: group.color };
        });

      return { tabs: windowTabs, groups: windowGroups };
    })
  };

  const sessions = await getSessions();
  sessions[name] = sessionData;
  
  return new Promise(resolve => {
    chrome.storage.local.set({ sessions }, resolve);
  });
}

export async function deleteSession(name) {
  const sessions = await getSessions();
  delete sessions[name];
  return new Promise(resolve => {
    chrome.storage.local.set({ sessions }, resolve);
  });
}

export async function restoreSession(session) {
  const allCurrentTabs = await chrome.tabs.query({});
  const currentUrls = new Set(allCurrentTabs.map(t => t.url));
  const currentWindow = await chrome.windows.getCurrent();

  // A map to hold { oldGroupId: [newTabId, newTabId, ...] }
  const groupRestoreMap = new Map();
  let missingTabsCount = 0;

  // 1. Create all missing tabs first and collect their new IDs
  for (const windowData of session.windows) {
    for (const tab of windowData.tabs) {
      if (!currentUrls.has(tab.url)) {
        const newTab = await chrome.tabs.create({
          url: tab.url,
          pinned: tab.pinned,
          windowId: currentWindow.id,
          active: false // Create in the background
        });

        missingTabsCount++;
        if (tab.groupId !== -1) {
          if (!groupRestoreMap.has(tab.groupId)) {
            groupRestoreMap.set(tab.groupId, []);
          }
          groupRestoreMap.get(tab.groupId).push(newTab.id);
        }
      }
    }
  }

  // If no tabs were missing, inform the user and exit.
  if (missingTabsCount === 0) {
    alert('All tabs from this session are already open.');
    return;
  }

  // 2. Now, create or find the groups using the new tab IDs
  const existingGroups = await chrome.tabGroups.query({});
  for (const windowData of session.windows) {
    for (const group of windowData.groups) {
      const newTabIdsForGroup = groupRestoreMap.get(group.id);
      if (newTabIdsForGroup && newTabIdsForGroup.length > 0) {
        // Check if a group with the same title and color already exists
        const existingGroup = existingGroups.find(eg => eg.title === group.title && eg.color === group.color);

        if (existingGroup) {
          // Add tabs to the existing group
          await chrome.tabs.group({ tabIds: newTabIdsForGroup, groupId: existingGroup.id });
        } else {
          // Create a new group
          const newGroupId = await chrome.tabs.group({ tabIds: newTabIdsForGroup });
          await chrome.tabGroups.update(newGroupId, { title: group.title, color: group.color });
        }
      }
    }
  }
}

export function buildGroupContextMenu(menu, tabIds, callback) {
  menu.innerHTML = '';

  const newGroupOption = document.createElement('div');
  newGroupOption.className = 'context-menu-item';
  newGroupOption.textContent = 'New Group';
  newGroupOption.addEventListener('click', () => {
    chrome.tabs.group({ tabIds }, (groupId) => {
      const newName = prompt("Enter new group name:", "New Group");
      if (newName) {
        chrome.tabGroups.update(groupId, { title: newName }, callback);
      }
      menu.style.display = 'none';
    });
  });
  menu.appendChild(newGroupOption);

  chrome.tabGroups.query({}, (groups) => {
    groups.forEach(group => {
      const groupOption = document.createElement('div');
      groupOption.className = 'context-menu-item';
      groupOption.textContent = group.title || `Group ${group.id}`;
      groupOption.addEventListener('click', () => {
        chrome.tabs.group({ tabIds, groupId: group.id }, callback);
        menu.style.display = 'none';
      });
      menu.appendChild(groupOption);
    });
  });
}
