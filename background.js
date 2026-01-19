// Inject content script into all existing tabs when the extension is installed or updated.
chrome.runtime.onInstalled.addListener(() => {
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach(tab => {
      // Ignore chrome:// URLs as scripting is not allowed
      if (tab.url && !tab.url.startsWith('chrome://')) {
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js']
        }).catch(err => console.error(`Failed to inject script into tab ${tab.id}:`, err));
      }
    });
  });
});

// Inject content script into new tabs as they are created.
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url && !tab.url.startsWith('chrome://')) {
    chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ['content.js']
    }).catch(err => console.error(`Failed to inject script into updated tab ${tabId}:`, err));
  }
});

console.log("Background service worker loaded and listeners registered.");
