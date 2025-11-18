// public/js/dashboard.js

// This file contains the shared logic for handling login and registration forms
// It uses a simple IIFE (Immediately Invoked Function Expression) to avoid global scope pollution.

(function() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const messageDiv = document.getElementById('message');

    // Handle Login Form Submission
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;

            try {
                const response = await fetch('http://localhost:5000/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });

                const result = await response.json();

                if (response.ok) {
                    localStorage.setItem('token', result.token);
                    localStorage.setItem('userRole', result.user.role);
                    messageDiv.textContent = 'Login successful!';
                    messageDiv.className = 'text-center text-green-500 text-sm';

                    // Redirect based on user role
                    switch(result.user.role) {
                        case 'admin':
                            window.location.href = 'admin-dashboard.html';
                            break;
                        case 'mentor':
                            window.location.href = 'mentor-dashboard.html';
                            break;
                        case 'mentee':
                            window.location.href = 'mentee-dashboard.html';
                            break;
                        default:
                            window.location.href = 'index.html'; // Fallback
                    }
                } else {
                    messageDiv.textContent = result.message || 'Login failed.';
                    messageDiv.className = 'text-center text-red-500 text-sm';
                }
            } catch (error) {
                console.error('Login error:', error);
                messageDiv.textContent = 'An unexpected error occurred.';
                messageDiv.className = 'text-center text-red-500 text-sm';
            }
        });
    }

    // Handle Registration Form Submission
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('name').value;
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            const role = document.getElementById('role').value;

            try {
                const response = await fetch('http://localhost:5000/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, email, password, role })
                });

                const result = await response.json();

                if (response.ok) {
                    messageDiv.textContent = 'Registration successful! You can now log in.';
                    messageDiv.className = 'text-center text-green-500 text-sm';
                    registerForm.reset();
                    // Optionally, redirect to the login page after a delay
                    setTimeout(() => {
                        window.location.href = 'index.html';
                    }, 2000);
                } else {
                    messageDiv.textContent = result.message || 'Registration failed.';
                    messageDiv.className = 'text-center text-red-500 text-sm';
                }
            } catch (error) {
                console.error('Registration error:', error);
                messageDiv.textContent = 'An unexpected error occurred.';
                messageDiv.className = 'text-center text-red-500 text-sm';
            }
        });
    }

    // A simple function to fetch the user's role from a stored token.
    // In a real app, you'd verify this with the server. For this example, we trust the stored value.
    function getUserRole() {
        return localStorage.getItem('userRole');
    }

    // A simple function to get the authentication token
    function getAuthToken() {
        return localStorage.getItem('token');
    }

    // Simple logout function
    window.logout = async function() {
        const token = getAuthToken();
        if (token) {
            try {
                await fetch('http://localhost:5000/logout', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });
            } catch (error) {
                console.error('Logout failed on server side:', error);
            }
        }
        localStorage.removeItem('token');
        localStorage.removeItem('userRole');
        window.location.href = 'index.html';
    };

    // Protect dashboard pages by checking the role
    const path = window.location.pathname;
    const role = getUserRole();
    const token = getAuthToken();

    if (token) {
        if (path.includes('admin-dashboard') && role !== 'admin') {
            window.location.href = 'index.html';
        } else if (path.includes('mentor-dashboard') && role !== 'mentor') {
            window.location.href = 'index.html';
        } else if (path.includes('mentee-dashboard') && role !== 'mentee') {
            window.location.href = 'index.html';
        }
    } else if (path.includes('-dashboard')) {
        // If no token exists, redirect to login page
        window.location.href = 'index.html';
    }
})();
