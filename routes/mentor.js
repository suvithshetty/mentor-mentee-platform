// File: routes/mentor.js
// This file contains the routes specifically for mentors.

const express = require('express');
const router = express.Router();
const mysql = require('mysql2/promise'); // FIX: Use mysql2/promise for async/await
const jwt = require('jsonwebtoken'); // Assuming JWT is used for authentication
const jwtSecret = 'your_jwt_secret_key'; // FIX: Use a consistent secret key

// Assume this is how you create your database connection pool
const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: 'root',
    database: 'mentor_mentee_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Middleware to verify JWT token
const verifyToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) {
        return res.status(401).json({ error: 'No token provided.' });
    }
    jwt.verify(token, jwtSecret, (err, decoded) => {
        if (err) {
            return res.status(403).json({ error: 'Failed to authenticate token.' });
        }
        req.userId = decoded.id;
        req.userRole = decoded.role;
        next();
    });
};

// FIX: Updated query to match the correct table structure and added a security check.
router.get('/assigned-mentees/:mentorId', verifyToken, async (req, res) => {
    const { mentorId } = req.params;
    
    // Security check: Ensure the logged-in user is the mentor they are requesting info for
    if (req.userId !== parseInt(mentorId, 10)) {
        return res.status(403).json({ error: 'Access denied. You can only view your own mentees.' });
    }

    const sql = `
        SELECT
            u.id,
            u.name,
            u.email
        FROM
            users u
        JOIN
            mentor_mentees mm ON u.id = mm.mentee_id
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

module.exports = router;
