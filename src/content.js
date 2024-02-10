chrome.runtime.onMessage.addListener(function (msg) {
    if (msg.type !== "search") {
        return;
    }

    document.title = `Filtered by ${msg.username}`;

    const branchList = document.getElementById("branch-list");
    const rows = branchList.getElementsByTagName("tr");

    const allUsers = [];

    for (const row of rows) {
        const avatarElements = row.getElementsByClassName("user-avatar");

        if (!!avatarElements[0]
            && avatarElements[0].getAttribute("data-username").toLowerCase()
        ) {
            allUsers.push(avatarElements[0].getAttribute("data-username").toLowerCase());
        }

        if (
            `${msg.username}` === '' || !!avatarElements[0]
            && avatarElements[0].getAttribute("data-username").toLowerCase().indexOf(`${msg.username}`.toLowerCase()) !== -1
        ) {
            row.style.display = 'table-row';
        } else {
            row.style.display = 'none';
        }
    }

    if (allUsers.length > 0) {
        chrome.runtime.sendMessage({
            type: "users",
            users: allUsers.filter(
                (value, index, self) => self.indexOf(value) === index
            ),
        });
    }
});