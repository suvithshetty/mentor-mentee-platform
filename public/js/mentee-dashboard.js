// public/js/mentee-dashboard.js

document.addEventListener('DOMContentLoaded', () => {

    // DOM Elements
    const menteeNameSpan = document.getElementById('mentee-name');
    const recordsTableBody = document.getElementById('recordsTableBody');
    const logoutBtn = document.getElementById('logoutBtn'); // Added logout button

    // Utility function to get the JWT token
    const getToken = () => localStorage.getItem('token');

    // Function to handle logout
    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('userRole'); // Clear user role as well
        localStorage.removeItem('userId'); // Clear user ID
        window.location.href = 'index.html'; // Redirect to login page
    };

    // Attach logout event listener
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }

    // Fetch and display mentee's name
    const fetchMenteeInfo = async () => {
        try {
            const response = await fetch('/api/me', {
                headers: { 'Authorization': `Bearer ${getToken()}` }
            });
            const user = await response.json();
            if (response.ok) {
                // Ensure the user is a mentee. If not, redirect.
                if (user.role !== 'mentee') {
                    console.warn('Unauthorized access: User is not a mentee. Redirecting.');
                    window.location.href = 'index.html'; // Redirect to login if not mentee
                    return;
                }
                menteeNameSpan.textContent = user.name;
                // Store user ID in local storage for consistency if not already there (optional, but good for some flows)
                localStorage.setItem('userId', user.id);
            } else {
                console.error('Failed to fetch user info:', user.message);
                // If token is invalid or expired, the backend's verifyToken will send redirect: true
                if (user.redirect) {
                    handleLogout(); // Log out and redirect
                } else {
                    alert('Error: Could not load user information.');
                    window.location.href = 'index.html'; // Fallback redirect
                }
            }
        } catch (error) {
            console.error('Error fetching mentee info:', error);
            alert('Network error. Please try again.');
            handleLogout(); // Log out and redirect on network error
        }
    };

    // Fetch and populate the records table
    const fetchMyRecords = async () => {
        // Get the mentee's own ID from local storage (set during login or fetchMenteeInfo)
        const menteeId = localStorage.getItem('userId');
        if (!menteeId) {
            console.error('Mentee ID not found in local storage. Cannot fetch records.');
            recordsTableBody.innerHTML = `<tr><td colspan="5" class="px-6 py-4 text-center text-red-500">Error: User ID missing. Please log in again.</td></tr>`;
            handleLogout();
            return;
        }

        try {
            // Note: The /api/mentee/my-records endpoint directly uses the logged-in user's ID
            // so we don't need to pass menteeId in the URL, the backend handles the authentication check.
            const response = await fetch('/api/mentee/my-records', {
                headers: { 'Authorization': `Bearer ${getToken()}` }
            });
            const records = await response.json();

            if (response.ok) {
                recordsTableBody.innerHTML = ''; // Clear existing rows
                if (records.length === 0) {
                    recordsTableBody.innerHTML = `<tr><td colspan="5" class="px-6 py-4 text-center text-gray-500">No records found yet. Your mentor hasn't added any.</td></tr>`;
                    return;
                }
                records.forEach(record => {
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td class="px-6 py-4 whitespace-nowrap">${new Date(record.record_date).toLocaleDateString()}</td>
                        <td class="px-6 py-4 whitespace-nowrap">${record.subject}</td>
                        <td class="px-6 py-4 whitespace-nowrap">${record.marks !== null ? record.marks : 'N/A'}</td>
                        <td class="px-6 py-4 whitespace-nowrap">
                            <span class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full
                                ${record.attendance_status === 'Present' ? 'bg-green-100 text-green-800' :
                                   record.attendance_status === 'Absent' ? 'bg-red-100 text-red-800' :
                                   'bg-yellow-100 text-yellow-800'}">
                                ${record.attendance_status}
                            </span>
                        </td>
                        <td class="px-6 py-4">${record.notes || 'N/A'}</td>
                    `;
                    recordsTableBody.appendChild(row);
                });
            } else {
                console.error('Failed to fetch records:', records.message);
                 if (records.redirect) {
                    handleLogout(); // Log out and redirect
                } else {
                    recordsTableBody.innerHTML = `<tr><td colspan="5" class="px-6 py-4 text-center text-red-500">Failed to load records. ${records.message || ''}</td></tr>`;
                }
            }
        } catch (error) {
            console.error('Error fetching records:', error);
            recordsTableBody.innerHTML = `<tr><td colspan="5" class="px-6 py-4 text-center text-red-500">An error occurred. Please try again.</td></tr>`;
        }
    };

    // Initial data fetch on page load
    fetchMenteeInfo();
    fetchMyRecords();
});