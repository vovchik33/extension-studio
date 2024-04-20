document.addEventListener('DOMContentLoaded', () => {
    const dialogBox = document.getElementById('dialog-box');
    const query = { active: true, currentWindow: true };

    chrome.tabs.query(query, (tabs) => {
        dialogBox.innerHTML = `Select user:`;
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

setInterval(() => {
    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
        chrome.runtime.sendMessage({tabId: tabs[0].id, title: { type:"search", username: searchText.value }, shouldPersist: true});
    });
}, 2000);

chrome.runtime.onMessage.addListener(listener);

function listener(msg) {
    if (msg.type !== "users") {
        return;
    }

    const { users } = msg;

    // allUserNames = [...users];
        // .filter(
        //     (value, index, self) => self.indexOf(value) === index
        // );
    const groupedUsers = users.reduce((acc, user) => {
        const foundUser = acc.find((u) => u.username === user.username);
        if (foundUser) {
            foundUser.count++;
            if (user.pullrequest === "open") {
                foundUser.open++;
            }
            if (user.pullrequest === "declined") {
                foundUser.declined++;
            }
            if (user.pullrequest === "merged") {
                foundUser.merged++;
            }
            if (user.pullrequest === "unknown") {
                foundUser.unknown += user.comments;
            }
        } else {
            const prState = {
                count: 1,
                open: user.pullrequest === "open" ? 1 : 0,
                merged: user.pullrequest === "merged" ? 1 : 0,
                declined: user.pullrequest === "declined" ? 1 : 0,
                unknown: user.pullrequest === "unknown" ? 1 * user.comments : 0,
            };
            acc.push({...user, ...prState});
        }
        return acc;
    }, []);
    
    // console.log(`COMMENT ${JSON.stringify(groupedUsers.sort((a, b) => b.count - a.count))}`);

    usersList.innerHTML = `<div>${
        groupedUsers
          .sort((a, b) => a.count - b.count)
          .reduce((acc, user, idx) => {
            const {username} = user;
            return acc + `<div class="user-info">
                <input type="radio" id="user${idx}" name="users" value="${username}" ${searchText.value === username ? 'checked="checked"' : ''}"/>
                <label for="user${idx}">
                    <span class="${username.toLowerCase().indexOf(searchText.value.toLowerCase())>=0 ? 'user-name_highlighted' : 'user-name'}">${username}</span>
                    <span> - </span>
                    <span class="pr pr-count">${user.count}</span>
                    <span>(</span>
                    ${user.unknown > 0 ? `<button title="No status" class="pr pr-unknown">${(user.unknown / user.count).toFixed(1)}</button>` : ``}
                    <span>)</span>
                </label>
            </div>`;
        }, "")
    }</div>`;
}


