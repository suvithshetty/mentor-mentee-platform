// File: app.js
// This is the main server file for the Mentor/Mentee application.

const express = require('express');
const mysql = require('mysql2/promise');
const bodyParser = require('body-parser');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const app = express();
const port = 5000; // The port your server will listen on

// --- Middleware ---
app.use(cors()); // Enable all CORS requests for the front-end
app.use(bodyParser.json());

app.use(express.static('public')); // Serve static files from the 'public' directory

// --- MySQL Connection ---
const pool = mysql.createPool({
    host: 'localhost',
    user: 'root', // Your MySQL username
    password: 'root', // *** IMPORTANT: Change this to your MySQL password ***
    database: 'mentor_mentee_db', // Your database name
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// --- JWT Secret Key ---
// *** IMPORTANT: Change this to a secure, random string in a production environment ***
const jwtSecret = process.env.JWT_SECRET || 'your_super_secret_jwt_key_please_change_this_for_production';

// --- Middleware to verify JWT token ---
const verifyToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'No token provided.', redirect: true });
    }

    jwt.verify(token, jwtSecret, (err, decoded) => {
        if (err) {
            console.error("JWT Verification Error:", err.message);
            // Distinguish between expired token and other errors for potential client-side handling
            const errorType = err.name === 'TokenExpiredError' ? 'Token expired.' : 'Failed to authenticate token.';
            return res.status(403).json({ error: errorType, redirect: true });
        }
        req.userId = decoded.id;
        req.userRole = decoded.role;
        next();
    });
};

// --- Middleware to check for Admin role ---
const isAdmin = (req, res, next) => {
    if (req.userRole !== 'admin') {
        return res.status(403).json({ error: 'Access denied. Administrator privileges required.' });
    }
    next();
};

// --- AUTHENTICATION ROUTES ---
app.post('/register', async (req, res) => {
    const { name, email, password, role } = req.body;

    // Input validation
    if (!name || !email || !password || !role) {
        return res.status(400).json({ message: 'All fields (name, email, password, role) are required.' });
    }
    if (!['mentor', 'mentee', 'admin'].includes(role)) {
        return res.status(400).json({ message: 'Invalid role specified. Must be "mentor", "mentee", or "admin".' });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const sql = 'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)';
        await pool.execute(sql, [name, email, hashedPassword, role]);
        res.status(201).json({ message: 'User registered successfully!' });
    } catch (err) {
        console.error('Error registering user:', err);
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Email already exists.' });
        }
        res.status(500).json({ message: 'Failed to register user.' });
    }
});

app.post('/login', async (req, res) => {
    const { email, password } = req.body;

    // Input validation
    if (!email || !password) {
        return res.status(400).json({ message: 'Email and password are required.' });
    }

    try {
        const sql = 'SELECT id, name, email, password, role FROM users WHERE email = ?';
        const [results] = await pool.execute(sql, [email]);
        if (results.length === 0) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }

        const user = results[0];
        const isPasswordValid = await bcrypt.compare(password, user.password);

        if (!isPasswordValid) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }

        const token = jwt.sign({ id: user.id, role: user.role }, jwtSecret, { expiresIn: '1h' });
        res.json({ token, user: { id: user.id, role: user.role, name: user.name } });
    } catch (err) {
        console.error('Error during login:', err);
        res.status(500).json({ message: 'Internal server error.' });
    }
});

// --- API ENDPOINTS ---

// GET logged-in user's name and role
app.get('/api/me', verifyToken, async (req, res) => {
    try {
        const sql = 'SELECT id, name, role FROM users WHERE id = ?'; // Added ID to select
        const [results] = await pool.execute(sql, [req.userId]);
        if (results.length > 0) {
            res.json(results[0]);
        } else {
            res.status(404).json({ error: 'User not found.' });
        }
    } catch (err) {
        console.error('Error fetching user info:', err);
        res.status(500).json({ error: 'Failed to fetch user info.' });
    }
});

// GET all mentees assigned to a specific mentor
app.get('/api/mentor/assigned-mentees/:mentorId', verifyToken, async (req, res) => {
    const { mentorId } = req.params;

    // Security check: A mentor can only fetch their own assigned mentees
    if (req.userRole !== 'admin' && req.userId !== parseInt(mentorId)) { // Added admin check
        return res.status(403).json({ error: 'Access denied. You can only view your own mentees.' });
    }

    const sql = `
        SELECT
            m.id,
            m.name,
            m.email
        FROM
            users m
        JOIN
            mentor_mentees mm ON m.id = mm.mentee_id
        WHERE
            mm.mentor_id = ?;
    `;

    try {
        const [results] = await pool.execute(sql, [mentorId]);
        res.status(200).json(results);
    } catch (error) {
        console.error('Error fetching assigned mentees:', error);
        res.status(500).json({ error: 'Failed to fetch mentees.' });
    }
});

// --- MENTEE RECORDS API ROUTES (for Mentors) ---

// GET route to fetch all records for a specific mentee (by mentor)
app.get('/api/records/:menteeId', verifyToken, async (req, res) => {
    const { menteeId } = req.params;
    const mentorId = req.userId; // ID of the logged-in mentor

    try {
        // IMPORTANT SECURITY CHECK: Verify that the logged-in mentor is assigned to this mentee
        const [assignmentCheck] = await pool.execute(
            'SELECT COUNT(*) as count FROM mentor_mentees WHERE mentor_id = ? AND mentee_id = ?',
            [mentorId, menteeId]
        );

        if (assignmentCheck[0].count === 0) {
            return res.status(403).json({ error: 'Access denied. You are not assigned to this mentee.' });
        }

        // Fetch records, ordered by date descending
        const sql = 'SELECT id, mentee_id, mentor_id, record_date, subject, marks, attendance_status, notes FROM mentee_records WHERE mentee_id = ? ORDER BY record_date DESC';
        const [results] = await pool.execute(sql, [menteeId]);
        res.json(results);
    } catch (err) {
        console.error('Error fetching records:', err);
        res.status(500).json({ error: 'Failed to fetch records.' });
    }
});

// POST route to add a new record (by mentor)
app.post('/api/records', verifyToken, async (req, res) => {
    const { mentee_id, record_date, subject, marks, attendance_status, notes } = req.body;
    const mentor_id = req.userId; // Mentor creating the record

    // Basic validation for required fields
    if (!mentee_id || !record_date || !subject || !attendance_status) {
        return res.status(400).json({ message: 'Mentee ID, record date, subject, and attendance status are required.' });
    }

    try {
        // IMPORTANT SECURITY CHECK: Verify that the logged-in mentor is assigned to this mentee
        const [assignmentCheck] = await pool.execute(
            'SELECT COUNT(*) as count FROM mentor_mentees WHERE mentor_id = ? AND mentee_id = ?',
            [mentor_id, mentee_id]
        );

        if (assignmentCheck[0].count === 0) {
            return res.status(403).json({ error: 'Access denied. You cannot add records for a mentee not assigned to you.' });
        }

        const sql = 'INSERT INTO mentee_records (mentee_id, mentor_id, record_date, subject, marks, attendance_status, notes) VALUES (?, ?, ?, ?, ?, ?, ?)';

        await pool.execute(sql, [
            mentee_id,
            mentor_id,
            record_date,
            subject,
            marks || null, // Ensure marks are null if empty/undefined
            attendance_status,
            notes || null // Ensure notes are null if empty/undefined
        ]);
        res.status(201).json({ message: 'Record added successfully.' });
    } catch (err) {
        console.error('Error adding new record:', err);
        res.status(500).json({ error: 'Failed to add record.' });
    }
});

// PUT route to update an existing record (by mentor)
app.put('/api/records/:recordId', verifyToken, async (req, res) => {
    const { recordId } = req.params;
    const { record_date, subject, marks, attendance_status, notes } = req.body;
    const mentorId = req.userId; // ID of the logged-in mentor

    // Basic validation for required fields
    if (!record_date || !subject || !attendance_status) {
        return res.status(400).json({ message: 'Record date, subject, and attendance status are required for update.' });
    }

    try {
        // First, verify that the record exists and belongs to the logged-in mentor
        const [recordCheck] = await pool.execute(
            'SELECT mentee_id, mentor_id FROM mentee_records WHERE id = ?',
            [recordId]
        );

        if (recordCheck.length === 0) {
            return res.status(404).json({ error: 'Record not found.' });
        }

        const record = recordCheck[0];
        if (record.mentor_id !== mentorId) {
            return res.status(403).json({ error: 'Access denied. You can only update your own records.' });
        }

        const sql = 'UPDATE mentee_records SET record_date = ?, subject = ?, marks = ?, attendance_status = ?, notes = ? WHERE id = ?';
        const [result] = await pool.execute(sql, [
            record_date,
            subject,
            marks || null,
            attendance_status,
            notes || null,
            recordId
        ]);

        if (result.affectedRows === 0) {
            // This might happen if the recordId is valid but no data changed
            return res.status(200).json({ message: 'Record found, but no changes were applied.' });
        }
        res.status(200).json({ message: 'Record updated successfully.' });
    } catch (err) {
        console.error('Error updating record:', err);
        res.status(500).json({ error: 'Failed to update record.' });
    }
});

// DELETE route to delete a record (by mentor)
app.delete('/api/records/:recordId', verifyToken, async (req, res) => {
    const { recordId } = req.params;
    const mentorId = req.userId; // ID of the logged-in mentor

    try {
        // First, verify that the record exists and belongs to the logged-in mentor
        const [recordCheck] = await pool.execute(
            'SELECT mentee_id, mentor_id FROM mentee_records WHERE id = ?',
            [recordId]
        );

        if (recordCheck.length === 0) {
            return res.status(404).json({ error: 'Record not found.' });
        }

        const record = recordCheck[0];
        if (record.mentor_id !== mentorId) {
            return res.status(403).json({ error: 'Access denied. You can only delete your own records.' });
        }

        const sql = 'DELETE FROM mentee_records WHERE id = ?';
        const [result] = await pool.execute(sql, [recordId]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Record not found.' });
        }
        res.status(200).json({ message: 'Record deleted successfully.' });
    } catch (err) {
        console.error('Error deleting record:', err);
        res.status(500).json({ error: 'Failed to delete record.' });
    }
});

// NEW ENDPOINT: GET Mentee's Own Records
app.get('/api/mentee/my-records', verifyToken, async (req, res) => {
    // Ensure only mentees can access this endpoint for their own data
    if (req.userRole !== 'mentee') {
        return res.status(403).json({ error: 'Access denied. Only mentees can view their own records.' });
    }

    try {
        // Fetch records where mentee_id matches the logged-in user's ID
        const sql = 'SELECT id, mentee_id, mentor_id, record_date, subject, marks, attendance_status, notes FROM mentee_records WHERE mentee_id = ? ORDER BY record_date DESC';
        const [results] = await pool.execute(sql, [req.userId]);
        res.json(results);
    } catch (err) {
        console.error('Error fetching mentee\'s own records:', err);
        res.status(500).json({ error: 'Failed to fetch your records.' });
    }
});


// --- ADMIN API ENDPOINTS ---
app.get('/api/admin/dashboard-stats', verifyToken, isAdmin, async (req, res) => {
    try {
        const [usersResult] = await pool.execute('SELECT COUNT(*) as totalUsers FROM users');
        const [mentorsResult] = await pool.execute('SELECT COUNT(*) as totalMentors FROM users WHERE role = "mentor"');
        const [menteesResult] = await pool.execute('SELECT COUNT(*) as totalMentees FROM users WHERE role = "mentee"');
        const [assignmentsResult] = await pool.execute('SELECT COUNT(*) as totalAssignments FROM mentor_mentees');
        const [recordsResult] = await pool.execute('SELECT COUNT(*) as totalRecords FROM mentee_records'); // New stat for records

        res.json({
            totalUsers: usersResult[0].totalUsers,
            totalMentors: mentorsResult[0].totalMentors,
            totalMentees: menteesResult[0].totalMentees,
            totalAssignments: assignmentsResult[0].totalAssignments,
            totalRecords: recordsResult[0].totalRecords // Added new stat
        });
    } catch (err) {
        console.error('Error fetching dashboard stats:', err);
        res.status(500).json({ error: 'Failed to fetch dashboard stats.' });
    }
});

app.get('/api/admin/users', verifyToken, isAdmin, async (req, res) => {
    try {
        const sql = 'SELECT id, name, email, role FROM users';
        const [results] = await pool.execute(sql);
        res.json(results);
    } catch (err) {
        console.error('Error fetching users:', err);
        res.status(500).json({ error: 'Failed to fetch users.' });
    }
});

app.delete('/api/admin/users/:id', verifyToken, isAdmin, async (req, res) => {
    const userIdToDelete = req.params.id;

    if (req.userId == userIdToDelete) {
        return res.status(403).json({ message: 'You cannot delete yourself.' });
    }

    try {
        // Delete related records and assignments first to avoid foreign key constraints
        // This is crucial if your database schema doesn't have ON DELETE CASCADE setup
        await pool.execute('DELETE FROM mentee_records WHERE mentee_id = ? OR mentor_id = ?', [userIdToDelete, userIdToDelete]);
        await pool.execute('DELETE FROM mentor_mentees WHERE mentee_id = ? OR mentor_id = ?', [userIdToDelete, userIdToDelete]);

        const sql = 'DELETE FROM users WHERE id = ?';
        const [result] = await pool.execute(sql, [userIdToDelete]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'User not found.' });
        }
        res.status(200).json({ message: 'User deleted successfully.' });
    } catch (err) {
        console.error('Error deleting user:', err);
        res.status(500).json({ message: 'Failed to delete user.' });
    }
});

app.get('/api/admin/mentors', verifyToken, isAdmin, async (req, res) => {
    try {
        const sql = 'SELECT id, name FROM users WHERE role = "mentor"';
        const [results] = await pool.execute(sql);
        res.json(results);
    } catch (err) {
        console.error('Error fetching mentors:', err);
        res.status(500).json({ error: 'Failed to fetch mentors.' });
    }
});

app.get('/api/admin/unassigned-mentees', verifyToken, isAdmin, async (req, res) => {
    try {
        const sql = `
            SELECT u.id, u.name
            FROM users u
            LEFT JOIN mentor_mentees mm ON u.id = mm.mentee_id
            WHERE u.role = 'mentee' AND mm.mentee_id IS NULL;
        `;
        const [results] = await pool.execute(sql);
        res.json(results);
    } catch (err) {
        console.error('Error fetching unassigned mentees:', err);
        res.status(500).json({ error: 'Failed to fetch unassigned mentees.' });
    }
});

app.post('/api/admin/assign-mentor', verifyToken, isAdmin, async (req, res) => {
    const { mentor_id, mentee_id } = req.body;
    if (!mentor_id || !mentee_id) {
        return res.status(400).json({ message: 'Mentor and mentee IDs are required.' });
    }

    try {
        // Prevent assigning a mentee who is already assigned
        const [existingAssignment] = await pool.execute(
            'SELECT COUNT(*) as count FROM mentor_mentees WHERE mentee_id = ?',
            [mentee_id]
        );
        if (existingAssignment[0].count > 0) {
            return res.status(409).json({ message: 'Mentee is already assigned to a mentor.' });
        }

        const sql = 'INSERT INTO mentor_mentees (mentor_id, mentee_id) VALUES (?, ?)';
        await pool.execute(sql, [mentor_id, mentee_id]);
        res.status(201).json({ message: 'Mentee assigned successfully.' });
    } catch (err) {
        console.error('Error assigning mentor:', err);
        res.status(500).json({ message: 'Failed to assign mentor.' });
    }
});

app.delete('/api/admin/remove-assignment', verifyToken, isAdmin, async (req, res) => {
    const { mentor_id, mentee_id } = req.body; // Expecting both IDs to identify the specific assignment

    if (!mentor_id || !mentee_id) {
        return res.status(400).json({ message: 'Mentor ID and mentee ID are required to remove an assignment.' });
    }

    try {
        const sql = 'DELETE FROM mentor_mentees WHERE mentor_id = ? AND mentee_id = ?';
        const [result] = await pool.execute(sql, [mentor_id, mentee_id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Assignment not found.' });
        }
        res.status(200).json({ message: 'Assignment removed successfully.' });
    } catch (err) {
        console.error('Error removing assignment:', err);
        res.status(500).json({ message: 'Failed to remove assignment.' });
    }
});


// Start the server
app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
});