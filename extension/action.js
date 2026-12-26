// Open an extension-owned tab. No host, tabs or storage permissions required.
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({url: chrome.runtime.getURL('workbench.html')});
});
