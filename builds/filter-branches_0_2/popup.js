document.addEventListener('DOMContentLoaded', () => {
    const dialogBox = document.getElementById('dialog-box');
    const query = { active: true, currentWindow: true };

    chrome.tabs.query(query, (tabs) => {
        dialogBox.innerHTML = `Filter Branches on BitBucket`;
    });

    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
        // first request on open extension
        chrome.runtime.sendMessage({tabId: tabs[0].id, title: { type:"search", username: "" }, shouldPersist: true});
    });
});

let searchText = document.getElementById('search-text');
let usersList = document.getElementById('users-list');
let allUserNames = [];

searchText.addEventListener("input", (event) => {
    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
        chrome.runtime.sendMessage({tabId: tabs[0].id, title: { type:"search", username: event.target.value }, shouldPersist: true});
    });
});

usersList.addEventListener("click", (event) => {
    if (event.target.name==="users" && event.target.value) {
        chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
            chrome.runtime.sendMessage({tabId: tabs[0].id, title: { type:"search", username: event.target.value }, shouldPersist: true});
        });
        searchText.value = event.target.value;
    }
});

chrome.runtime.onMessage.addListener(listener);

function listener(msg) {
    if (msg.type !== "users") {
        return;
    }

    const { users } = msg;

    allUserNames = [...allUserNames, ...users]
        .filter(
            (value, index, self) => self.indexOf(value) === index
        );

    usersList.innerHTML = `<div>${
        users.reduce((acc, item, idx) => {
            return acc + `<div>
                <input type="radio" id="user${idx}" name="users" value="${item}" ${searchText.value === item ? 'checked="checked"' : ''}"/>
                <label class="${item.indexOf(searchText.value)>=0 ? 'user-name_highlighted' : 'user-name'}" for="user${idx}">${item}</label>
            </div>`;
        }, "")
    }</div>`;
}

