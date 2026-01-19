# Vertical Tabs Enhanced Chrome Extension

This is a feature-rich Chrome extension that provides a powerful vertical tab management sidebar, including a full-page view with advanced tools for power users.

## Features

A comprehensive suite of tools to manage your tabs efficiently.

### Core Tab Management

*   **Vertical Tab List**: View all your open tabs in a clear, vertical list.
*   **Search**: 
    *   Instantly filter tabs by title.
    *   In the full-page view, you can also search within the content of each page.
*   **Sorting**: Organize your tabs by default order, title (A-Z), or date (newest first).
*   **Grouping**: Automatically group tabs by their native Chrome Tab Group, by website, by window, or by time (Today, This Week, Earlier).
*   **Group Management**: Collapse/expand groups, rename Chrome groups, and ungroup tabs.
*   **Pinned Tabs**: Pin frequently used tabs to the top of the sidebar for quick access.
*   **Drag & Drop**: Easily reorder your tabs within and between groups.

### Full-Page View & Advanced Features

Open the extension in a full-page view for access to a powerful, unified interface designed for advanced tab management.

*   **Unified Control Bar**: A single, comprehensive bar located directly above the tab list provides access to all key stats and actions.
    *   **Interactive Stats**: Get a quick overview of your visible, total, active, and sleeping tabs. Click on any category (active, sleeping, duplicates) to instantly filter the main list.
    *   **Quick Actions**: Includes buttons to toggle compact view, select/deselect all visible tabs, and collapse/expand all groups.
*   **Automatic Duplicate Detection**:
    *   Duplicate tabs are automatically detected.
    *   The control bar shows a count of all duplicate tabs and provides a button to close them all with a single click (after confirmation).
*   **Session Snapshots** (in right-side accordion):
    *   Save your entire set of open tabs as a named session (e.g., "Work Project," "Morning Reading").
    *   View a list of all saved sessions with vertical scrolling.
    *   **Restore** a session at any time to reopen all its tabs.
    *   **Delete** sessions you no longer need.
*   **Bulk Actions** (in right-side accordion):
    *   Select multiple tabs to move them to a new or existing group all at once.

## How to Use

1.  **Open the Sidebar**: Click the extension icon in your Chrome toolbar to open the vertical tabs sidebar.
2.  **Full-Page View**: In the popup sidebar, click the "expand" icon to open the full-page management view.
3.  **Use the Tools**: 
    *   Use the **header controls** for searching, sorting, and grouping.
    *   Use the **unified control bar** (below the header) to see stats, filter tabs, and perform quick actions.
    *   Use the **accordion panel** on the right to access Session Management and Bulk Actions.

## Installation

To install and test this extension locally:

1.  Clone or download this repository to your local machine.
2.  Open Google Chrome and navigate to `chrome://extensions`.
3.  Enable **"Developer mode"** using the toggle in the top-right corner.
4.  Click the **"Load unpacked"** button.
5.  Select the directory where you saved the extension files.
6.  The extension will now be active.

## Files Overview

*   `manifest.json`: The core configuration file for the Chrome extension.
*   `sidebar.html`: The HTML structure for the popup sidebar.
*   `tab.html`: The HTML structure for the full-page view.
*   `sidebar.css`: Contains all the styling for both the popup and full-page views.
*   `sidebar.js`: The main JavaScript file that controls all UI logic, event handling, and state management.
*   `ui-enhancements.js`: A script that adds UI enhancements like density toggle and tab counting to the full-page view.
*   `api.js`: A module that handles all communication with the Chrome Extension API (e.g., fetching tabs, managing groups, storing data).
*   `dom.js`: A module responsible for creating and manipulating DOM elements, keeping the main script cleaner.
*   `utils.js`: A module containing helper and utility functions used across the application.
*   `content.js`: A content script injected into web pages to enable searching within page content.
