// Analytics
var _gaq = _gaq || [];
_gaq.push(['_setAccount', 'UA-46757863-5']);
_gaq.push(['_trackPageview']);

(function() {
  var ga = document.createElement('script'); ga.type = 'text/javascript'; ga.async = true;
  ga.src = 'https://ssl.google-analytics.com/ga.js';
  var s = document.getElementsByTagName('script')[0]; s.parentNode.insertBefore(ga, s);
})();

// Listeners
chrome.runtime.onMessage.addListener(listener);
chrome.runtime.onInstalled.addListener(function() {
  loadContentScript();
});

chrome.runtime.onStartup.addListener(chromeStartListener);

// Functions
function listener(message) {
  console.log("Filter branches by username");

  chrome.tabs.sendMessage(message.tabId, message.title);
}

function chromeStartListener() {
  chrome.storage.sync.remove("tabs");
}

function loadContentScript() {
  chrome.tabs.query({}, function(tabs) {
    debugger;
    console.log(JSON.stringify(tabs));
    tabs.forEach(tab => {
      debugger;
      if(tab.url.startsWith("http://") || tab.url.startsWith("https://")) {
        chrome.tabs.executeScript(tab.id, {file: './content.js'});
      }
    })
  })
}