console.log("Content script running");

chrome.runtime.onMessage.addListener(function (msg) {
    if (msg.type !== "search") {
        return;
    }

    document.title = `Filtered by ${msg.username}`;
    
    const branchesList = document.getElementById("branch-list");

    if (branchesList) {
        searchBranches(branchesList, msg.username);
        return;
    }
    
    const pullRequestsList = document.getElementsByClassName("pull-requests-table")[0];
    if (pullRequestsList) {
        searchPullRequests(pullRequestsList, msg.username);
        return;
    }
});

function searchBranches(list, searchedUsername) {
    const branchList = list;
    const rows = branchList.getElementsByTagName("tr");
    
    const allUsers = [];
    
    for (const row of rows) {
        const avatarElement = row.getElementsByClassName("user-avatar")[0];
        const pullRequestElement = row.getElementsByClassName("pull-request-list-trigger")[0];
        
        if (!!avatarElement) {
            const username = avatarElement.getElementsByClassName("aui-avatar-inner")[0].getElementsByTagName("img")[0].getAttribute("alt");
            
            const prState = !!pullRequestElement ? getBranchesState(pullRequestElement) : "unknown";
            
            allUsers.push({
                username: username,
                pullrequest: prState,
            });
        }
        
        if (
          `${searchedUsername}` === '' || !!avatarElement
          && avatarElement.getElementsByClassName("aui-avatar-inner")[0].getElementsByTagName("img")[0].getAttribute("alt").toLowerCase().indexOf(`${searchedUsername}`.toLowerCase()) !== -1
        ) {
            row.style.display = 'table-row';
        } else {
            row.style.display = 'none';
        }
    }
    
    if (allUsers.length > 0) {
        chrome.runtime.sendMessage({
            type: "users.branches",
            users: allUsers,
        });
    }
}

function searchPullRequests(list, searchedUsername) {
    const branchList = list;
    const rows = branchList.getElementsByTagName("tr");
    
    const allUsers = [];
    
    for (const row of rows) {
        const avatarElement = row.getElementsByClassName("user-avatar")[0];
        
        if (!!avatarElement) {
            const username = avatarElement.getElementsByClassName("aui-avatar-inner")[0].getElementsByTagName("img")[0].getAttribute("alt");
            
            const prState = "unknown";
            const prCommentsCountElement = row.getElementsByClassName("count-column-value comments")[0]?.getElementsByTagName("span")[0]?.getAttribute("title") ?? "0"
            const prComments = !!prCommentsCountElement ? parseInt(prCommentsCountElement) : 0;
            
            allUsers.push({
                username: username,
                pullrequest: prState,
                comments: prComments,
            });
        }
        
        if (
          `${searchedUsername}` === '' || !!avatarElement
          && avatarElement.getElementsByClassName("aui-avatar-inner")[0].getElementsByTagName("img")[0].getAttribute("alt").toLowerCase().indexOf(`${searchedUsername}`.toLowerCase()) !== -1
        ) {
            row.style.display = 'table-row';
        } else {
            row.style.display = 'none';
        }
    }
    
    if (allUsers.length > 0) {
        chrome.runtime.sendMessage({
            type: "users.pullRequests",
            users: allUsers,
        });
    }
}

function filterUnique(source) {
    return source.filter(
        (value, index, self) => self.indexOf(value) === index
    );
}

function getBranchesState(element) {
    const classes = element.className.toString().split(/\s+/);
    switch (true) {
        case classes.indexOf('open') >= 0:
            return 'open'
        case classes.indexOf('declined') >= 0:
            return 'declined'
        case classes.indexOf('merged') >= 0:
            return 'merged'
        default: 
            return 'unknown';
    };    
}