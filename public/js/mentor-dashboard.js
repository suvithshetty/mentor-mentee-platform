// mentor-dashboard.js

document.addEventListener('DOMContentLoaded', async () => {
    const logoutBtn = document.getElementById('logoutBtn');
    const mentorNameSpan = document.getElementById('mentor-name');
    const menteesTableBody = document.getElementById('menteesTableBody');
    const menteesStatusMessage = document.getElementById('menteesStatusMessage');
    const myMenteesLink = document.getElementById('myMenteesLink');
    const backToMenteesBtn = document.getElementById('backToMenteesBtn');

    const menteesListSection = document.getElementById('menteesListSection');
    const menteeRecordsSection = document.getElementById('menteeRecordsSection');
    const currentMenteeNameSpan = document.getElementById('currentMenteeName');
    const recordForm = document.getElementById('recordForm');
    const pastRecordsTableBody = document.getElementById('pastRecordsTableBody');
    const noRecordsMessage = document.getElementById('noRecordsMessage');

    // Edit record modal elements
    const editRecordModal = new bootstrap.Modal(document.getElementById('editRecordModal'));
    const editRecordForm = document.getElementById('editRecordForm');
    const editRecordIdInput = document.getElementById('editRecordId');
    const editRecordDateInput = document.getElementById('editRecordDate');
    const editSubjectInput = document.getElementById('editSubject');
    const editMarksInput = document.getElementById('editMarks');
    const editAttendanceStatusSelect = document.getElementById('editAttendanceStatus');
    const editNotesInput = document.getElementById('editNotes');
    const saveEditRecordBtn = document.getElementById('saveEditRecordBtn');

    // Search and filter elements
    const recordSearchInput = document.getElementById('recordSearchInput');
    const attendanceFilter = document.getElementById('attendanceFilter');
    const dateFilter = document.getElementById('dateFilter');

    let currentMenteeId = null; // To store the ID of the currently viewed mentee
    let allMenteeRecords = []; // Store all records for filtering

    // --- Authentication Check and Redirection ---
    const token = localStorage.getItem('token');
    if (!token) {
        alert('You are not logged in. Please log in to access the dashboard.');
        window.location.href = 'index.html'; // Redirect to login page
        return; // Stop execution if no token
    }

    // --- Fetch and Display Mentor Info ---
    const fetchMentorInfo = async () => {
        try {
            const response = await fetch('http://localhost:5000/api/me', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            const data = await response.json();
            if (response.ok) {
                mentorNameSpan.textContent = data.name;
                // Store mentor ID if needed globally or pass to functions
                // mentorId = data.id; // Assuming API /me also returns ID if necessary
            } else {
                console.error('Failed to fetch mentor info:', data.error);
                if (data.redirect) {
                    alert('Session expired or invalid. Please log in again.');
                    localStorage.removeItem('token');
                    window.location.href = 'index.html';
                }
            }
        } catch (error) {
            console.error('Error fetching mentor info:', error);
            alert('An error occurred while fetching user information.');
        }
    };

    // --- Fetch and Display Assigned Mentees ---
    const fetchAssignedMentees = async () => {
        menteesStatusMessage.textContent = 'Loading mentees...';
        try {
            // Get mentorId from decoded token or another /api/me call if not stored globally
            const decodedToken = JSON.parse(atob(token.split('.')[1]));
            const mentorId = decodedToken.id;

            const response = await fetch(`http://localhost:5000/api/mentor/assigned-mentees/${mentorId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            const mentees = await response.json();

            if (response.ok) {
                menteesTableBody.innerHTML = ''; // Clear existing rows
                if (mentees.length === 0) {
                    menteesStatusMessage.textContent = 'No mentees assigned to you yet.';
                } else {
                    menteesStatusMessage.textContent = ''; // Clear status message
                    mentees.forEach(mentee => {
                        const row = menteesTableBody.insertRow();
                        row.innerHTML = `
                            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">${mentee.name}</td>
                            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${mentee.email}</td>
                            <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                <button class="btn btn-sm btn-info view-records-btn" data-mentee-id="${mentee.id}" data-mentee-name="${mentee.name}">
                                    <i class="fas fa-file-alt me-1"></i> View Records
                                </button>
                            </td>
                        `;
                    });
                    // Add event listeners to "View Records" buttons
                    document.querySelectorAll('.view-records-btn').forEach(button => {
                        button.addEventListener('click', (event) => {
                            currentMenteeId = event.currentTarget.dataset.menteeId;
                            const menteeName = event.currentTarget.dataset.menteeName;
                            currentMenteeNameSpan.textContent = menteeName;
                            showSection('menteeRecordsSection');
                            fetchMenteeRecords(currentMenteeId);
                        });
                    });
                }
            } else {
                console.error('Failed to fetch assigned mentees:', mentees.error);
                menteesStatusMessage.textContent = `Error: ${mentees.error || 'Failed to load mentees.'}`;
                if (mentees.redirect) {
                    alert('Session expired or invalid. Please log in again.');
                    localStorage.removeItem('token');
                    window.location.href = 'index.html';
                }
            }
        } catch (error) {
            console.error('Error fetching assigned mentees:', error);
            menteesStatusMessage.textContent = 'An error occurred while loading mentees.';
        }
    };

    // --- Fetch and Display Mentee Records ---
    const fetchMenteeRecords = async (menteeId) => {
        pastRecordsTableBody.innerHTML = '<tr><td colspan="6" class="text-center text-gray-500 py-4">Loading records...</td></tr>';
        noRecordsMessage.classList.add('hidden'); // Hide no records message initially

        try {
            const response = await fetch(`http://localhost:5000/api/records/${menteeId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            const records = await response.json();

            if (response.ok) {
                allMenteeRecords = records; // Store all records for filtering
                renderMenteeRecords(allMenteeRecords); // Render them initially
            } else {
                console.error('Failed to fetch mentee records:', records.error);
                pastRecordsTableBody.innerHTML = `<tr><td colspan="6" class="text-center text-red-500 py-4">Error: ${records.error || 'Failed to load records.'}</td></tr>`;
                if (records.redirect) {
                    alert('Session expired or invalid. Please log in again.');
                    localStorage.removeItem('token');
                    window.location.href = 'index.html';
                }
            }
        } catch (error) {
            console.error('Error fetching mentee records:', error);
            pastRecordsTableBody.innerHTML = '<tr><td colspan="6" class="text-center text-red-500 py-4">An error occurred while loading records.</td></tr>';
        }
    };

    // --- Render Mentee Records to Table ---
    const renderMenteeRecords = (recordsToDisplay) => {
        pastRecordsTableBody.innerHTML = ''; // Clear existing rows
        if (recordsToDisplay.length === 0) {
            noRecordsMessage.classList.remove('hidden');
        } else {
            noRecordsMessage.classList.add('hidden');
            recordsToDisplay.forEach(record => {
                const row = pastRecordsTableBody.insertRow();
                row.innerHTML = `
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${new Date(record.record_date).toLocaleDateString()}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${record.subject}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${record.marks !== null ? record.marks : 'N/A'}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${record.attendance_status}</td>
                    <td class="px-6 py-4 text-sm text-gray-500">${record.notes || 'No notes'}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-left text-sm font-medium">
                        <button class="btn btn-sm btn-warning me-2 edit-record-btn" data-id="${record.id}"
                                data-date="${record.record_date}" data-subject="${record.subject}"
                                data-marks="${record.marks || ''}" data-attendance="${record.attendance_status}"
                                data-notes="${record.notes || ''}">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-sm btn-danger delete-record-btn" data-id="${record.id}">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    </td>
                `;
            });

            // Add event listeners for edit and delete buttons
            document.querySelectorAll('.edit-record-btn').forEach(button => {
                button.addEventListener('click', openEditRecordModal);
            });
            document.querySelectorAll('.delete-record-btn').forEach(button => {
                button.addEventListener('click', deleteMenteeRecord);
            });
        }
    };

    // --- Search and Filter Logic ---
    const applyRecordFilters = () => {
        let filteredRecords = [...allMenteeRecords]; // Start with a copy of all records

        const searchTerm = recordSearchInput.value.toLowerCase();
        const selectedAttendance = attendanceFilter.value;
        const selectedDate = dateFilter.value;

        if (searchTerm) {
            filteredRecords = filteredRecords.filter(record =>
                (record.subject && record.subject.toLowerCase().includes(searchTerm)) ||
                (record.notes && record.notes.toLowerCase().includes(searchTerm))
            );
        }

        if (selectedAttendance) {
            filteredRecords = filteredRecords.filter(record =>
                record.attendance_status === selectedAttendance
            );
        }

        if (selectedDate) {
            filteredRecords = filteredRecords.filter(record =>
                new Date(record.record_date).toISOString().slice(0, 10) === selectedDate // Compare YYYY-MM-DD
            );
        }

        renderMenteeRecords(filteredRecords);
    };

    recordSearchInput.addEventListener('input', applyRecordFilters);
    attendanceFilter.addEventListener('change', applyRecordFilters);
    dateFilter.addEventListener('change', applyRecordFilters);

    // --- Add New Record Handler ---
    recordForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        const recordDate = document.getElementById('recordDate').value;
        const recordSubject = document.getElementById('recordSubject').value.trim();
        const recordMarks = document.getElementById('recordMarks').value;
        const recordAttendance = document.getElementById('recordAttendance').value;
        const recordNotes = document.getElementById('recordNotes').value.trim();

        if (!currentMenteeId) {
            alert('No mentee selected. Please select a mentee first.');
            return;
        }

        // Basic client-side validation
        if (!recordDate || !recordSubject || !recordAttendance) {
            alert('Please fill in all required fields (Date, Subject, Attendance Status).');
            return;
        }

        const newRecord = {
            mentee_id: currentMenteeId,
            record_date: recordDate,
            subject: recordSubject,
            marks: recordMarks ? parseFloat(recordMarks) : null,
            attendance_status: recordAttendance,
            notes: recordNotes || null
        };

        try {
            const response = await fetch('http://localhost:5000/api/records', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(newRecord)
            });
            const result = await response.json();

            if (response.ok) {
                alert(result.message);
                recordForm.reset(); // Clear the form
                fetchMenteeRecords(currentMenteeId); // Re-fetch records to update the list
            } else {
                console.error('Failed to add record:', result.error || result.message);
                alert(`Failed to add record: ${result.error || result.message}`);
                if (result.redirect) {
                    localStorage.removeItem('token');
                    window.location.href = 'index.html';
                }
            }
        } catch (error) {
            console.error('Error adding record:', error);
            alert('An error occurred while adding the record.');
        }
    });

    // --- Open Edit Record Modal ---
    const openEditRecordModal = (event) => {
        const button = event.currentTarget;
        editRecordIdInput.value = button.dataset.id;
        editRecordDateInput.value = button.dataset.date;
        editSubjectInput.value = button.dataset.subject;
        editMarksInput.value = button.dataset.marks;
        editAttendanceStatusSelect.value = button.dataset.attendance;
        editNotesInput.value = button.dataset.notes;

        editRecordModal.show();
    };

    // --- Save Edited Record ---
    saveEditRecordBtn.addEventListener('click', async () => {
        const recordId = editRecordIdInput.value;
        const updatedRecord = {
            record_date: editRecordDateInput.value,
            subject: editSubjectInput.value.trim(),
            marks: editMarksInput.value ? parseFloat(editMarksInput.value) : null,
            attendance_status: editAttendanceStatusSelect.value,
            notes: editNotesInput.value.trim() || null
        };

        // Basic client-side validation
        if (!updatedRecord.record_date || !updatedRecord.subject || !updatedRecord.attendance_status) {
            alert('Please fill in all required fields (Date, Subject, Attendance Status).');
            return;
        }

        try {
            const response = await fetch(`http://localhost:5000/api/records/${recordId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(updatedRecord)
            });
            const result = await response.json();

            if (response.ok) {
                alert(result.message);
                editRecordModal.hide();
                fetchMenteeRecords(currentMenteeId); // Re-fetch records to update the list
            } else {
                console.error('Failed to update record:', result.error || result.message);
                alert(`Failed to update record: ${result.error || result.message}`);
                if (result.redirect) {
                    localStorage.removeItem('token');
                    window.location.href = 'index.html';
                }
            }
        } catch (error) {
            console.error('Error updating record:', error);
            alert('An error occurred while updating the record.');
        }
    });

    // --- Delete Mentee Record ---
    const deleteMenteeRecord = async (event) => {
        const recordId = event.currentTarget.dataset.id;
        if (!confirm('Are you sure you want to delete this record? This action cannot be undone.')) {
            return;
        }

        try {
            const response = await fetch(`http://localhost:5000/api/records/${recordId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            const result = await response.json();

            if (response.ok) {
                alert(result.message);
                fetchMenteeRecords(currentMenteeId); // Re-fetch records to update the list
            } else {
                console.error('Failed to delete record:', result.error || result.message);
                alert(`Failed to delete record: ${result.error || result.message}`);
                if (result.redirect) {
                    localStorage.removeItem('token');
                    window.location.href = 'index.html';
                }
            }
        } catch (error) {
            console.error('Error deleting record:', error);
            alert('An error occurred while deleting the record.');
        }
    };

    // --- Navigation ---
    const showSection = (sectionId) => {
        document.querySelectorAll('section').forEach(section => {
            section.classList.add('hidden-section');
            section.classList.remove('active-section');
        });
        document.getElementById(sectionId).classList.remove('hidden-section');
        document.getElementById(sectionId).classList.add('active-section');
    };

    myMenteesLink.addEventListener('click', (e) => {
        e.preventDefault();
        showSection('menteesListSection');
        fetchAssignedMentees(); // Re-fetch mentees when returning to this view
        currentMenteeId = null; // Clear current mentee context
        recordSearchInput.value = ''; // Clear search
        attendanceFilter.value = ''; // Reset filter
        dateFilter.value = ''; // Reset date filter
    });

    backToMenteesBtn.addEventListener('click', () => {
        showSection('menteesListSection');
        fetchAssignedMentees(); // Re-fetch mentees when returning to this view
        currentMenteeId = null; // Clear current mentee context
        recordSearchInput.value = ''; // Clear search
        attendanceFilter.value = ''; // Reset filter
        dateFilter.value = ''; // Reset date filter
    });

    // --- Logout Functionality ---
    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('token'); // Clear the JWT token
        alert('You have been logged out.');
        window.location.href = 'index.html'; // Redirect to login page
    });

    // Initial load
    fetchMentorInfo();
    fetchAssignedMentees();
});