
document.addEventListener("DOMContentLoaded", () => {
    const adminDashboard = document.getElementById("admin-dashboard");

    if (!adminDashboard) {
        console.error("Admin dashboard element not found.");
        return;
    }

    const section = document.createElement("section");
    section.id = "admin-management-section";

    section.innerHTML = `
        <div class="admin-analytics-heading">
            <h2>Dashboard Analytics</h2>
            <p>Overview of EcoCart platform activity.</p>
        </div>

        <div class="admin-analytics-grid">
            <div class="admin-analytics-card">
                <div class="admin-analytics-icon">👥</div>
                <span>Total Users</span>
                <strong id="stat-total-users">--</strong>
            </div>

            <div class="admin-analytics-card">
                <div class="admin-analytics-icon">📊</div>
                <span>Total Analyses</span>
                <strong id="stat-total-analyses">--</strong>
            </div>

            <div class="admin-analytics-card">
                <div class="admin-analytics-icon">🌱</div>
                <span>Total Carbon Footprint</span>
                <strong id="stat-total-carbon">--</strong>
                <small>kg CO₂e</small>
            </div>

            <div class="admin-analytics-card">
                <div class="admin-analytics-icon">📅</div>
                <span>Last 7 Days Analyses</span>
                <strong id="stat-recent-analyses">--</strong>
            </div>
        </div>

        <div class="admin-users-card">
            <div class="admin-users-heading">
                <div>
                    <h2>User Management</h2>
                    <p>View and manage registered EcoCart users.</p>
                </div>

                <button type="button" id="load-admin-users">
                    View All Users
                </button>
            </div>

            <div class="admin-users-stats">
                <div class="admin-users-stat">
                    <span>Total Registered Users</span>
                    <strong id="admin-total-users">0</strong>
                </div>

                <div class="admin-users-stat">
                    <span>Active Users</span>
                    <strong id="admin-active-users">0</strong>
                </div>

                <div class="admin-users-stat">
                    <span>Inactive Users</span>
                    <strong id="admin-inactive-users">0</strong>
                </div>
            </div>

            <div class="admin-user-controls">
                <input
                    type="search"
                    id="admin-user-search"
                    placeholder="Search by name or email..."
                >

                <select id="admin-user-filter">
                    <option value="all">All Users</option>
                    <option value="active">Active Users</option>
                    <option value="inactive">Inactive Users</option>
                </select>

                <button type="button" id="admin-search-button">
                    Search
                </button>
            </div>

            <p id="admin-users-message" role="status">
                Click View All Users to load registered users.
            </p>

            <div class="admin-users-table-wrapper">
                <table class="admin-users-table">
                    <thead>
                        <tr>
                            <th>User ID</th>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Registered Date</th>
                            <th>Status</th>
                            <th>Analyses</th>
                            <th>Actions</th>
                        </tr>
                    </thead>

                    <tbody id="admin-users-table-body">
                        <tr>
                            <td colspan="7">No users loaded yet.</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div id="admin-user-details" class="admin-user-details" hidden></div>
        </div>
    `;

    adminDashboard.appendChild(section);

    const loadButton = document.getElementById("load-admin-users");
    const totalUsers = document.getElementById("admin-total-users");
    const activeUsers = document.getElementById("admin-active-users");
    const inactiveUsers = document.getElementById("admin-inactive-users");
    const message = document.getElementById("admin-users-message");
    const tableBody = document.getElementById("admin-users-table-body");
    const searchInput = document.getElementById("admin-user-search");
    const filterSelect = document.getElementById("admin-user-filter");
    const searchButton = document.getElementById("admin-search-button");
    const detailsBox = document.getElementById("admin-user-details");

    let usersLoaded = false;

    // ------------------------------------------
    // ANALYTICS
    // ------------------------------------------

    async function loadAnalytics() {
        try {
            const response = await fetch("/api/admin/stats", {
                credentials: "same-origin"
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to load analytics.");
            }

            const stats = data.stats;

            document.getElementById("stat-total-users").textContent =
                stats.total_users ?? 0;

            document.getElementById("stat-total-analyses").textContent =
                stats.total_analyses ?? 0;

            document.getElementById("stat-total-carbon").textContent =
                Number(stats.total_carbon_kg ?? 0).toFixed(3);

            document.getElementById("stat-recent-analyses").textContent =
                stats.recent_analyses ?? 0;

            totalUsers.textContent = stats.total_users ?? 0;
            activeUsers.textContent = stats.active_users ?? 0;
            inactiveUsers.textContent = stats.inactive_users ?? 0;

        } catch (error) {
            console.error("Analytics error:", error);
            message.textContent = error.message;
        }
    }

    // ------------------------------------------
    // LOAD USERS
    // ------------------------------------------

    loadButton.addEventListener("click", loadUsers);
    searchButton.addEventListener("click", loadUsers);

    searchInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            loadUsers();
        }
    });

    filterSelect.addEventListener("change", loadUsers);

    async function loadUsers() {
        loadButton.disabled = true;
        loadButton.textContent = "Loading...";
        message.textContent = "Loading users...";
        detailsBox.hidden = true;

        const params = new URLSearchParams({
            q: searchInput.value.trim(),
            status: filterSelect.value
        });

        try {
            const response = await fetch(
                `/api/admin/users?${params.toString()}`,
                { credentials: "same-origin" }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to load users.");
            }

            usersLoaded = true;
            renderUsers(data.users || []);

            message.textContent =
                `${data.users?.length ?? 0} user(s) found.`;

            await loadAnalytics();

        } catch (error) {
            message.textContent = error.message;
            console.error("Load users error:", error);

        } finally {
            loadButton.disabled = false;
            loadButton.textContent = "Refresh Users";
        }
    }

    // ------------------------------------------
    // RENDER USERS
    // ------------------------------------------

    function createCell(value) {
        const cell = document.createElement("td");
        cell.textContent = value ?? "";
        return cell;
    }

    function renderUsers(users) {
        tableBody.replaceChildren();

        if (users.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 7;
            cell.textContent = "No registered users found.";

            row.appendChild(cell);
            tableBody.appendChild(row);
            return;
        }

        users.forEach(user => {
            const row = document.createElement("tr");

            row.appendChild(createCell(user.id));
            row.appendChild(createCell(user.name));
            row.appendChild(createCell(user.email));
            row.appendChild(createCell(user.created_at));

            const statusCell = document.createElement("td");
            const statusBadge = document.createElement("span");

            const isActive =
                user.is_active === true ||
                user.is_active === 1;

            statusBadge.textContent = isActive ? "Active" : "Inactive";
            statusBadge.className = isActive
                ? "admin-status-badge active"
                : "admin-status-badge inactive";

            statusCell.appendChild(statusBadge);
            row.appendChild(statusCell);

            row.appendChild(createCell(user.total_analyses ?? 0));

            const actionCell = document.createElement("td");
            actionCell.className = "admin-action-cell";

            const viewButton = document.createElement("button");
            viewButton.type = "button";
            viewButton.textContent = "View";
            viewButton.className = "admin-view-btn";

            viewButton.addEventListener("click", () => {
                viewUser(user.id);
            });

            actionCell.appendChild(viewButton);

            const statusButton = document.createElement("button");
            statusButton.type = "button";
            statusButton.textContent = isActive ? "Deactivate" : "Activate";
            statusButton.className = isActive
                ? "admin-deactivate-btn"
                : "admin-activate-btn";

            statusButton.addEventListener("click", () => {
                updateUserStatus(user.id, user.name, !isActive, statusButton);
            });

            actionCell.appendChild(statusButton);

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = "Delete";
            deleteButton.className = "admin-delete-btn";

            deleteButton.addEventListener("click", () => {
                deleteUser(user.id, user.name, deleteButton);
            });

            actionCell.appendChild(deleteButton);

            row.appendChild(actionCell);
            tableBody.appendChild(row);
        });
    }

    // ------------------------------------------
    // ACTIVATE / DEACTIVATE USER
    // ------------------------------------------

    async function updateUserStatus(userId, userName, isActive, button) {
        const action = isActive ? "activate" : "deactivate";

        const confirmed = window.confirm(
            `Are you sure you want to ${action} ${userName}'s account?`
        );

        if (!confirmed) return;

        button.disabled = true;
        button.textContent = "Updating...";

        try {
            const response = await fetch(
                `/api/admin/users/${userId}/status`,
                {
                    method: "PATCH",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        is_active: isActive
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to update account.");
            }

            message.textContent =
                data.message || `User account ${action}d successfully.`;

            await loadUsers();

        } catch (error) {
            message.textContent = error.message;
            button.disabled = false;
            button.textContent = isActive ? "Activate" : "Deactivate";
            console.error("Status update error:", error);
        }
    }

    // ------------------------------------------
    // VIEW USER DETAILS
    // ------------------------------------------

    async function viewUser(userId) {
        detailsBox.hidden = false;
        detailsBox.textContent = "Loading user details...";

        try {
            const response = await fetch(
                `/api/admin/users/${userId}`,
                { credentials: "same-origin" }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to load user details.");
            }

            const user = data.user;

            if (!user) {
                throw new Error("User details were not returned by the server.");
            }

            detailsBox.replaceChildren();

            const heading = document.createElement("h3");
            heading.textContent = "User Details";
            detailsBox.appendChild(heading);

            const fields = [
                ["User ID", user.id],
                ["Name", user.name],
                ["Email", user.email],
                ["Role", user.role],
                ["Account Status", user.is_active ? "Active" : "Inactive"],
                ["Registered Date", user.created_at]
            ];

            fields.forEach(([label, value]) => {
                const paragraph = document.createElement("p");
                const strong = document.createElement("strong");

                strong.textContent = `${label}: `;
                paragraph.appendChild(strong);
                paragraph.appendChild(
                    document.createTextNode(value ?? "Not available")
                );

                detailsBox.appendChild(paragraph);
            });

            const analysesHeading = document.createElement("h4");
            analysesHeading.textContent = "Recent Analysis History";
            detailsBox.appendChild(analysesHeading);

            const analyses = data.analyses || data.recent_analyses || [];

            if (analyses.length === 0) {
                const empty = document.createElement("p");
                empty.textContent = "No analysis history available.";
                detailsBox.appendChild(empty);
            } else {
                const list = document.createElement("ul");

                analyses.forEach(analysis => {
                    const item = document.createElement("li");

                    const carbonVal = analysis.total_kg_co2e ?? analysis.total_carbon_kg ?? analysis.total_carbon;
                    item.textContent =
                        `Date: ${analysis.created_at ?? "N/A"} | ` +
                        `Carbon: ${carbonVal !== null && carbonVal !== undefined ? Number(carbonVal).toFixed(3) : "N/A"} kg CO₂e`;

                    list.appendChild(item);
                });

                detailsBox.appendChild(list);
            }

            const closeButton = document.createElement("button");
            closeButton.type = "button";
            closeButton.textContent = "Close Details";
            closeButton.className = "admin-view-btn";

            closeButton.addEventListener("click", () => {
                detailsBox.hidden = true;
            });

            detailsBox.appendChild(closeButton);

            detailsBox.scrollIntoView({
                behavior: "smooth",
                block: "nearest"
            });

        } catch (error) {
            detailsBox.textContent = error.message;
            console.error("User details error:", error);
        }
    }

    // ------------------------------------------
    // DELETE USER
    // ------------------------------------------

    async function deleteUser(userId, userName, button) {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${userName}"?\n\nThis action cannot be undone.`
        );

        if (!confirmed) return;

        button.disabled = true;
        button.textContent = "Deleting...";

        try {
            const response = await fetch(
                `/api/admin/users/${userId}`,
                {
                    method: "DELETE",
                    credentials: "same-origin"
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to delete user.");
            }

            message.textContent = data.message || "User deleted successfully.";

            await loadUsers();

        } catch (error) {
            message.textContent = error.message;
            button.disabled = false;
            button.textContent = "Delete";
            console.error("Delete user error:", error);
        }
    }

    // ------------------------------------------
    // STYLING
    // ------------------------------------------

    const style = document.createElement("style");

    style.textContent = `
        #admin-management-section {
            width: 100%;
            grid-column: 1 / -1;
            margin-top: 28px;
        }

        .admin-analytics-heading {
            margin-bottom: 18px;
        }

        .admin-analytics-heading h2 {
            color: #183b2b;
            font-size: 23px;
            margin: 0 0 7px;
        }

        .admin-analytics-heading p {
            color: #718078;
            margin: 0;
        }

        .admin-analytics-grid {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 16px;
            margin-bottom: 28px;
        }

        .admin-analytics-card {
            background: #fff;
            border: 1px solid #e2ebe5;
            border-radius: 16px;
            padding: 22px;
            display: flex;
            flex-direction: column;
            gap: 10px;
            box-shadow: 0 8px 28px rgba(20, 60, 40, 0.05);
        }

        .admin-analytics-icon {
            font-size: 25px;
        }

        .admin-analytics-card span {
            color: #718078;
            font-size: 13px;
        }

        .admin-analytics-card strong {
            color: #176b45;
            font-size: 29px;
        }

        .admin-analytics-card small {
            color: #718078;
        }

        .admin-users-card {
            background: #fff;
            border: 1px solid #e2ebe5;
            border-radius: 18px;
            padding: 24px;
            color: #183b2b;
            box-shadow: 0 8px 28px rgba(20, 60, 40, 0.06);
        }

        .admin-users-heading {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 16px;
            flex-wrap: wrap;
        }

        .admin-users-heading h2 {
            margin: 0 0 7px;
            font-size: 22px;
        }

        .admin-users-heading p {
            margin: 0;
            color: #718078;
        }

        #load-admin-users,
        #admin-search-button {
            background: #176b45;
            color: white;
            border: none;
            padding: 12px 20px;
            border-radius: 9px;
            cursor: pointer;
            font-weight: 600;
        }

        #load-admin-users:disabled {
            opacity: 0.6;
            cursor: wait;
        }

        .admin-users-stats {
            margin-top: 22px;
            display: flex;
            gap: 14px;
            flex-wrap: wrap;
        }

        .admin-users-stat {
            background: #edf7f0;
            padding: 18px;
            border-radius: 12px;
            display: inline-flex;
            flex-direction: column;
            gap: 8px;
            min-width: 160px;
        }

        .admin-users-stat span {
            color: #557260;
            font-size: 13px;
        }

        .admin-users-stat strong {
            font-size: 28px;
            color: #176b45;
        }

        .admin-user-controls {
            display: flex;
            gap: 10px;
            margin-top: 22px;
            flex-wrap: wrap;
        }

        #admin-user-search,
        #admin-user-filter {
            padding: 11px 13px;
            border: 1px solid #d8e4dc;
            border-radius: 9px;
            font-size: 14px;
            color: #183b2b;
            background: white;
        }

        #admin-user-search {
            flex: 1;
            min-width: 200px;
        }

        #admin-user-filter {
            min-width: 150px;
        }

        #admin-users-message {
            color: #557260;
            margin: 20px 0 12px;
            font-size: 14px;
        }

        .admin-users-table-wrapper {
            overflow-x: auto;
        }

        .admin-users-table {
            width: 100%;
            border-collapse: collapse;
            text-align: left;
            min-width: 950px;
        }

        .admin-users-table th,
        .admin-users-table td {
            padding: 14px;
            border-bottom: 1px solid #e8eee9;
            font-size: 13px;
        }

        .admin-users-table th {
            background: #f3f8f4;
            color: #315b43;
        }

        .admin-users-table td {
            color: #40574a;
        }

        .admin-status-badge {
            display: inline-block;
            padding: 6px 10px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 700;
        }

        .admin-status-badge.active {
            background: #e5f6eb;
            color: #176b45;
        }

        .admin-status-badge.inactive {
            background: #fff0e5;
            color: #b65b20;
        }

        .admin-action-cell {
            display: flex;
            gap: 6px;
            flex-wrap: wrap;
        }

        .admin-action-cell button,
        .admin-user-details button {
            border-radius: 7px;
            padding: 7px 10px;
            cursor: pointer;
            font-size: 12px;
            font-weight: 600;
        }

        .admin-view-btn {
            background: #eaf2ff;
            color: #245caa;
            border: 1px solid #cbdcf8;
        }

        .admin-activate-btn {
            background: #e5f6eb;
            color: #176b45;
            border: 1px solid #c4e8d0;
        }

        .admin-deactivate-btn {
            background: #fff5e8;
            color: #a85d13;
            border: 1px solid #f1d8b4;
        }

        .admin-delete-btn {
            background: #fff0f0;
            color: #c0392b;
            border: 1px solid #f2cccc;
        }

        .admin-delete-btn:hover {
            background: #c0392b;
            color: white;
        }

        .admin-user-details {
            margin-top: 22px;
            padding: 20px;
            background: #f5faf6;
            border: 1px solid #dcebe0;
            border-radius: 12px;
            overflow-wrap: anywhere;
        }

        .admin-user-details h3,
        .admin-user-details h4 {
            color: #176b45;
        }

        .admin-user-details p,
        .admin-user-details li {
            color: #40574a;
            line-height: 1.7;
        }

        @media (max-width: 1000px) {
            .admin-analytics-grid {
                grid-template-columns: repeat(2, minmax(0, 1fr));
            }
        }

        @media (max-width: 600px) {
            .admin-users-card {
                padding: 16px;
            }

            .admin-analytics-grid {
                grid-template-columns: 1fr;
            }

            .admin-user-controls {
                flex-direction: column;
            }

            #admin-user-search,
            #admin-user-filter {
                width: 100%;
            }
        }
    `;

    document.head.appendChild(style);

    async function initAdminAnalytics() {
        try {
            const res = await fetch("/api/auth/me");
            if (!res.ok) return;
            const data = await res.json();
            if (data.user && data.user.role === "admin") {
                await loadAnalytics();
            }
        } catch {
            // Ignore network check on initial unauthenticated load
        }
    }

    initAdminAnalytics();

    // Load the user list when the admin clicks the button.
});
