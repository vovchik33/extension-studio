console.log("Content script running");

chrome.runtime.onMessage.addListener(function (msg) {
    if (msg.type !== "search") {
        return;
    }

    document.title = `Filtered by ${msg.username}`;

    const branchList = document.getElementById("branch-list");
    const rows = branchList.getElementsByTagName("tr");

    const allUsers = [];

    for (const row of rows) {
        const avatarElement = row.getElementsByClassName("user-avatar")[0];
        const pullRequestElement = row.getElementsByClassName("pull-request-list-trigger")[0];

        if (!!avatarElement) {
            const username = avatarElement.getElementsByClassName("aui-avatar-inner")[0].getElementsByTagName("img")[0].getAttribute("alt");

            const prState = !!pullRequestElement ? getPullRequestState(pullRequestElement) : "unknown";

            console.log(`TAG ${username} ${prState}`);

            allUsers.push({
                username: username,
                pullrequest: prState,
            });
        }

        if (
            `${msg.username}` === '' || !!avatarElement
            && avatarElement.getElementsByClassName("aui-avatar-inner")[0].getElementsByTagName("img")[0].getAttribute("alt").toLowerCase().indexOf(`${msg.username}`.toLowerCase()) !== -1
        ) {
            row.style.display = 'table-row';
        } else {
            row.style.display = 'none';
        }
    }

    if (allUsers.length > 0) {
        chrome.runtime.sendMessage({
            type: "users",
            users: allUsers,
        });
    }
});

function filterUnique(source) {
    return source.filter(
        (value, index, self) => self.indexOf(value) === index
    );
}

function getPullRequestState(element) {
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