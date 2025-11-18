// File: js/admin-dashboard.js
// This is the main script file for the admin dashboard. It handles data fetching,
// table population, form submissions, and other page-specific logic.

document.addEventListener('DOMContentLoaded', () => {
    // --- Configuration ---
    // The API_BASE_URL is defined in app.js
    const API_BASE_URL = 'http://localhost:5000'; // Correct port for your server
    let token = localStorage.getItem('token'); // Use 'let' so it can be cleared

    // --- DOM Elements ---
    const userTableBody = document.getElementById('userTableBody');
    const mentorSelect = document.getElementById('mentorSelect');
    const menteeSelect = document.getElementById('menteeSelect');
    const assignMentorForm = document.getElementById('assignMentorForm');

    // --- Sidebar Navigation Functionality ---
    const navLinks = document.querySelectorAll('#sidebar .nav-link');
    const contentSections = document.querySelectorAll('.main-content .content-section');

    navLinks.forEach(link => {
        link.addEventListener('click', (event) => {
            event.preventDefault(); // Prevent the default link behavior (page reload)

            const pageId = link.dataset.page;

            // Remove the 'active' class from all nav links
            navLinks.forEach(item => item.classList.remove('active'));

            // Add the 'active' class to the clicked nav link
            link.classList.add('active');

            // Hide all content sections
            contentSections.forEach(section => section.classList.remove('active'));

            // Show the corresponding content section
            const activeSection = document.getElementById(pageId);
            if (activeSection) {
                activeSection.classList.add('active');
            }
        });
    });

    // --- Logout Button Functionality ---
    const logoutBtn = document.getElementById('logoutBtn');

    logoutBtn.addEventListener('click', () => {
        // Clear the token from local storage
        localStorage.removeItem('token');
        token = null; // Also clear the in-memory token variable

        // Show a custom message and then redirect
        showCustomMessage('You have been logged out successfully!');

        // Simulate a delay before redirecting to the login page.
        setTimeout(() => {
            // Replace with your actual login page URL
            window.location.href = '/login.html';
        }, 2000);
    });

    // --- Custom Message Box Functionality ---
    /**
     * Displays a temporary modal-style message box.
     * @param {string} message The message to display.
     * @param {string} type The type of message ('success', 'error'). Defaults to 'info'.
     */
    const showCustomMessage = (message, type = 'info') => {
        const modal = document.createElement('div');
        modal.classList.add('modal', 'd-block');
        modal.style.backgroundColor = 'rgba(0,0,0,0.5)';
        modal.style.position = 'fixed';
        modal.style.top = 0;
        modal.style.left = 0;
        modal.style.width = '100%';
        modal.style.height = '100%';
        modal.style.display = 'flex';
        modal.style.alignItems = 'center';
        modal.style.justifyContent = 'center';
        modal.style.zIndex = '1050'; // Ensure it's on top of other content

        let iconClass = '';
        let headerColor = '';
        switch (type) {
            case 'success':
                iconClass = 'fas fa-check-circle text-success';
                headerColor = 'text-success';
                break;
            case 'error':
                iconClass = 'fas fa-exclamation-circle text-danger';
                headerColor = 'text-danger';
                break;
            default:
                iconClass = 'fas fa-info-circle text-primary';
                headerColor = 'text-primary';
                break;
        }

        modal.innerHTML = `
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content text-center rounded-3 shadow">
                    <div class="modal-header d-flex justify-content-center border-0">
                        <i class="${iconClass} fa-3x"></i>
                    </div>
                    <div class="modal-body p-4">
                        <p class="lead fw-bold ${headerColor}">${message}</p>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        // Automatically remove the modal after 2 seconds
        setTimeout(() => {
            document.body.removeChild(modal);
        }, 2000);
    };

    // --- Helper Function for Authenticated API Calls ---
    /**
     * A wrapper for the fetch API that automatically adds the Authorization header.
     * @param {string} url The full URL to fetch from.
     * @param {object} options Fetch options, like method, headers, body, etc.
     */
    const fetchWithAuth = async (url, options = {}) => {
        if (!token) {
            console.error('No authorization token found.');
            showCustomMessage('No token found. Redirecting to login.', 'error');
            setTimeout(() => { window.location.href = '/login.html'; }, 2000);
            return Promise.reject(new Error('No token found. Please log in.'));
        }

        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            ...options.headers,
        };

        const response = await fetch(url, { ...options, headers });
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || response.statusText);
        }
        return response.json();
    };


    // --- Main Data Fetching Function ---
    const fetchData = async () => {
        try {
            // Fetch dashboard stats
            const stats = await fetchWithAuth(`${API_BASE_URL}/api/admin/dashboard-stats`);
            document.getElementById('totalUsersCount').textContent = stats.totalUsers;
            document.getElementById('totalMentorsCount').textContent = stats.totalMentors;
            document.getElementById('totalMenteesCount').textContent = stats.totalMentees;
            document.getElementById('totalAssignmentsCount').textContent = stats.totalAssignments;

            // Fetch users for the management table
            const users = await fetchWithAuth(`${API_BASE_URL}/api/admin/users`);
            populateUserTable(users);

            // Fetch mentors and unassigned mentees for the assignment form
            const mentors = await fetchWithAuth(`${API_BASE_URL}/api/admin/mentors`);
            const mentees = await fetchWithAuth(`${API_BASE_URL}/api/admin/unassigned-mentees`);
            populateAssignmentForms(mentors, mentees);

        } catch (error) {
            console.error('Error fetching data:', error);
            showCustomMessage('Failed to fetch data from the server. Please ensure you are logged in as an admin and the backend is running.', 'error');
        }
    };

    // --- UI Update Functions ---
    const populateUserTable = (users) => {
        userTableBody.innerHTML = ''; // Clear existing content
        if (users.length === 0) {
            userTableBody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No users found.</td></tr>';
            return;
        }
        users.forEach(user => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${user.name}</td>
                <td>${user.email}</td>
                <td><span class="badge ${user.role === 'mentor' ? 'bg-success' : user.role === 'mentee' ? 'bg-primary' : 'bg-secondary'}">${user.role}</span></td>
                <td>
                    <button class="btn btn-sm btn-outline-danger btn-action delete-user" data-user-id="${user.id}">Delete</button>
                </td>
            `;
            userTableBody.appendChild(row);
        });

        // Add event listeners to delete buttons
        document.querySelectorAll('.delete-user').forEach(button => {
            button.addEventListener('click', async (e) => {
                const userId = e.target.dataset.userId;
                if (confirm('Are you sure you want to delete this user?')) {
                     await deleteUser(userId);
                     fetchData(); // Refresh data after deletion
                }
            });
        });
    };

    const populateAssignmentForms = (mentors, mentees) => {
        // Clear existing options
        mentorSelect.innerHTML = '<option value="">Select Mentor</option>';
        menteeSelect.innerHTML = '<option value="">Select Mentee</option>';

        mentors.forEach(mentor => {
            const option = document.createElement('option');
            option.value = mentor.id;
            option.textContent = mentor.name;
            mentorSelect.appendChild(option);
        });

        mentees.forEach(mentee => {
            const option = document.createElement('option');
            option.value = mentee.id;
            option.textContent = mentee.name;
            menteeSelect.appendChild(option);
        });
    };

    // --- Event Handlers and Backend Interaction Functions ---
    assignMentorForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const mentorId = mentorSelect.value;
        const menteeId = menteeSelect.value;
        if (!mentorId || !menteeId) {
            showCustomMessage('Please select both a mentor and a mentee.', 'error');
            return;
        }

        try {
            await fetchWithAuth(`${API_BASE_URL}/api/admin/assign-mentor`, {
                method: 'POST',
                body: JSON.stringify({ mentor_id: mentorId, mentee_id: menteeId }),
            });
            showCustomMessage('Mentee assigned successfully!', 'success');
            fetchData(); // Refresh data after assignment
        } catch (error) {
            console.error('Error assigning mentor:', error);
            showCustomMessage(`Error assigning mentor: ${error.message}`, 'error');
        }
    });

    const deleteUser = async (userId) => {
        try {
            await fetchWithAuth(`${API_BASE_URL}/api/admin/users/${userId}`, {
                method: 'DELETE',
            });
            showCustomMessage('User deleted successfully.', 'success');
        } catch (error) {
            console.error('Error deleting user:', error);
            showCustomMessage(`Error deleting user: ${error.message}`, 'error');
        }
    };

    // --- Initial Data Load ---
    // Check if the user is logged in before fetching data
    if (token) {
        fetchData();
    } else {
        showCustomMessage('You must be logged in to view the admin dashboard.', 'error');
        setTimeout(() => { window.location.href = '/login.html'; }, 2000);
    }
});
