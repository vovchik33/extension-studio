// Listeners
chrome.runtime.onMessage.addListener(function (msg, sender, response) {
    document.title = `${msg}`;

    const branchList = document.getElementById("branch-list");
    const rows = branchList.getElementsByTagName("tr");

    for (const row of rows) {
        const avatarElements = row.getElementsByClassName("user-avatar");

        if (`${msg}` === ''
            || !!avatarElements[0]
            && avatarElements[0].getAttribute("data-username").toLowerCase().indexOf(`${msg}`.toLowerCase()) !== -1
        ) {
            row.style.display = 'table-row';
        } else {
            row.style.display = 'none';
        }
    }
});