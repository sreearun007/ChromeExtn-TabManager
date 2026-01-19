/**
 * Creates and returns a DOM element for a single tab.
 * @param {object} tab - The tab object from Chrome's API.
 * @param {Set<number>} pinnedTabs - A Set of pinned tab IDs.
 * @param {Set<number>} selectedTabs - A Set of selected tab IDs.
 * @param {function} showContextMenu - Function to show the context menu.
 * @param {function} handleTabSelection - Function to handle checkbox selection.
 * @param {function} togglePinTab - Function to pin/unpin a tab.
 * @param {function} updateTabsList - Function to refresh the tab list.
 * @returns {HTMLElement} The created tab element.
 */
export function handleNotification(show, onDismiss) {
  const notificationBar = document.getElementById('notification-bar');
  if (!notificationBar) return;

  if (show) {
    notificationBar.classList.remove('is-hidden');
  } else {
    notificationBar.classList.add('is-hidden');
  }

  const dismissBtn = document.getElementById('dismiss-notification');
  const dontRemindCheckbox = document.getElementById('dont-remind-again');

  dismissBtn.onclick = () => {
    onDismiss(dontRemindCheckbox.checked);
    notificationBar.classList.add('is-hidden');
  };
}

export function showConfirmationModal(tabsToClose, onConfirm) {
  const dialog = document.getElementById('confirm-dialog');
  if (!dialog) return;

  const countSpan = document.getElementById('confirm-count');
  const list = document.getElementById('confirm-list');
  const confirmBtn = document.getElementById('confirm-close-btn');
  const cancelBtn = document.getElementById('cancel-close-btn');

  // Populate the list
  list.innerHTML = '';
  tabsToClose.forEach(tab => {
    const li = document.createElement('li');
    li.textContent = tab.title || tab.url;
    li.title = tab.url;
    list.appendChild(li);
  });

  countSpan.textContent = tabsToClose.length;

  // Show the dialog
  dialog.classList.remove('is-hidden');

  // Handle button clicks
  confirmBtn.onclick = () => {
    onConfirm(true);
    dialog.classList.add('is-hidden');
  };

  cancelBtn.onclick = () => {
    onConfirm(false);
    dialog.classList.add('is-hidden');
  };
}

export function createTabElement(tab, { pinnedTabs, selectedTabs, duplicateTabIds }, { onTabClick, onTabClose, onPinToggle, onContextMenu, onCheckboxChange }) {
  const tabElement = document.createElement("div");
  tabElement.className = "tab";
  tabElement.dataset.tabId = tab.id;
    tabElement.draggable = true;

  if (duplicateTabIds.has(tab.id)) {
    tabElement.classList.add('is-duplicate');
  }

    tabElement.addEventListener('contextmenu', (e) => onContextMenu(e, tab));

  if (window.location.pathname.includes('tab.html')) {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'selection-checkbox';
    checkbox.checked = selectedTabs.has(tab.id);
        checkbox.addEventListener('click', (e) => {
      e.stopPropagation();
      onCheckboxChange(tab.id, checkbox.checked);
    });
    tabElement.appendChild(checkbox);
  }

  const favicon = document.createElement("img");
  favicon.src = tab.favIconUrl || "";
  favicon.alt = "";
  tabElement.appendChild(favicon);

  const tabInfo = document.createElement("div");
  tabInfo.className = "tab-info";

  const titleDiv = document.createElement("div");
  titleDiv.className = "tab-title";
  titleDiv.textContent = tab.title || "Untitled Tab " + tab.id;
    titleDiv.addEventListener("click", () => onTabClick(tab.id, tab.windowId));
  tabInfo.appendChild(titleDiv);

  const urlDiv = document.createElement("div");
  urlDiv.className = "tab-url";
  urlDiv.textContent = tab.url || "";
  urlDiv.title = tab.url || "";
  tabInfo.appendChild(urlDiv);

  tabElement.appendChild(tabInfo);

  const pinButton = document.createElement("button");
  pinButton.className = "pin-btn";
  pinButton.textContent = "📌";
  pinButton.title = "Pin tab";
  if (pinnedTabs.has(tab.id)) {
    pinButton.classList.add('pinned');
  }
    pinButton.addEventListener('click', e => {
    e.stopPropagation();
    onPinToggle(tab.id);
  });
  tabElement.appendChild(pinButton);

  const closeButton = document.createElement("button");
  closeButton.textContent = "×";
  closeButton.title = "Close tab";
    closeButton.addEventListener("click", (e) => {
    e.stopPropagation();
    onTabClose(tab.id);
  });
  tabElement.appendChild(closeButton);

  return tabElement;
}
