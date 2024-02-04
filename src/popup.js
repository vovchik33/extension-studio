document.addEventListener('DOMContentLoaded', () => {
    const dialogBox = document.getElementById('dialog-box');
    const query = { active: true, currentWindow: true };

    chrome.tabs.query(query, (tabs) => {
        dialogBox.innerHTML = `Filter Branches on BitBucket`;
    });
});


var searchText = document.getElementById('search-text');

searchText.addEventListener("input", (e) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
            chrome.runtime.sendMessage({tabId: tabs[0].id, title: e.target.value, shouldPersist: true});
            console.log(`COMMENT searchText ${e.target.value}`);
        });
    });
})