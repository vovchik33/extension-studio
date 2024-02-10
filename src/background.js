chrome.runtime.onMessage.addListener(listener);
chrome.runtime.onInstalled.addListener(function() {
  loadContentScript();
});

chrome.runtime.onStartup.addListener(chromeStartListener);

function listener(message) {
  chrome.tabs.sendMessage(message.tabId, message.title);
}

function chromeStartListener() {
  chrome.storage.sync.remove("tabs");
}

function loadContentScript() {
  chrome.tabs.query({}, function(tabs) {
    tabs.forEach(tab => {
      if(tab.url.startsWith("http://") || tab.url.startsWith("https://")) {
        chrome.tabs.executeScript(tab.id, {file: './content.js'});
      }
    })
  })
}