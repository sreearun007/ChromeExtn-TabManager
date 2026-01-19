/**
 * Extracts the hostname from a URL.
 * @param {object} tab - The tab object from Chrome's API.
 * @returns {string} The hostname or "Other" if not found.
 */
export function getBaseURL(tab) {
  if (!tab.url) return "Other";
  try {
    return new URL(tab.url).hostname;
  } catch (e) {
    return "Other";
  }
}

/**
 * Categorizes a tab into a time bucket based on its last access time.
 * @param {object} tab - The tab object.
 * @returns {string} "Today", "This Week", or "Earlier".
 */
export function filterTabs(query, tabs, contentSearchMatches, searchInContent) {
  const lowerQuery = query.toLowerCase();

  return tabs.filter(tab => {
    const title = (tab.title || "").toLowerCase();
    const url = (tab.url || "").toLowerCase();
    if (title.includes(lowerQuery) || url.includes(lowerQuery)) {
      return true;
    }

    if (searchInContent && contentSearchMatches.has(tab.id)) {
      return true;
    }

    return false;
  });
}

export function getTimeBucket(tab) {
  if (!tab.lastAccessed) return "Earlier";
  const tabDate = new Date(tab.lastAccessed);
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const oneDay = 24 * 60 * 60 * 1000;

  if (tabDate >= todayMidnight) {
    return "Today";
  } else if (now - tabDate < 7 * oneDay) {
    return "This Week";
  } else {
    return "Earlier";
  }
}
