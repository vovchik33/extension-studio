chrome.runtime.onMessage.addListener(listener);
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete') {
    loadContentScript(tabId);
  }
});

function listener(message) {
  chrome.tabs.sendMessage(message.tabId, message.title);
}

function loadContentScript(tabId) {
  chrome.scripting.executeScript({
    target: { tabId: tabId },
    files: ['content.js']
  }, () => {
    if (chrome.runtime.lastError) {
      console.error(`ERROR ${chrome.runtime.lastError.message}`);
    } else {
      console.log('Content script successfully injected');
    }
  });
}