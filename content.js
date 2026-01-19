chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'search-content') {
    const query = request.query.toLowerCase();
    const content = document.body.innerText.toLowerCase();
    const found = content.includes(query);
    sendResponse({ found: found });
  }
  // Return true to indicate you wish to send a response asynchronously
  return true;
});
