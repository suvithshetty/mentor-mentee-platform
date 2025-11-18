// File: public/js/script.js
// This script handles the client-side logic for the login and registration pages.

document.addEventListener('DOMContentLoaded', () => {
    // --- Configuration ---
    // The base URL for the backend API.
    const API_BASE_URL = 'http://localhost:5000'; 

    // --- Get references to HTML elements ---
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const loginMessage = document.getElementById('loginMessage');
    const registerMessage = document.getElementById('registerMessage');

    // Password fields and toggle buttons for registration form
    const registerPassword = document.getElementById('registerPassword');
    const registerConfirmPassword = document.getElementById('registerConfirmPassword');
    const togglePassword = document.getElementById('togglePassword');
    const toggleConfirmPassword = document.getElementById('toggleConfirmPassword');

    // --- Password Toggle Functionality for Registration Form ---
    /**
     * A utility function to set up password visibility toggles.
     * It toggles the input type and the eye icon.
     * @param {HTMLElement} passwordField The password input field element.
     * @param {HTMLElement} toggleButton The button that triggers the toggle.
     */
    const setupPasswordToggle = (passwordField, toggleButton) => {
        if (toggleButton && passwordField) {
            toggleButton.addEventListener('click', function () {
                // Toggle the type attribute between 'password' and 'text'
                const type = passwordField.getAttribute('type') === 'password' ? 'text' : 'password';
                passwordField.setAttribute('type', type);

                // Toggle the eye icon class (assuming Bootstrap Icons)
                this.querySelector('i').classList.toggle('bi-eye');
                this.querySelector('i').classList.toggle('bi-eye-slash');
            });
        }
    };

    // Apply toggle functionality to both password fields on the registration form
    setupPasswordToggle(registerPassword, togglePassword);
    setupPasswordToggle(registerConfirmPassword, toggleConfirmPassword);


    // --- Handle Registration Form Submission ---
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault(); // Prevent default form submission

            // Get values from registration form fields
            const name = document.getElementById('registerName').value;
            const email = document.getElementById('registerEmail').value;
            const password = registerPassword.value;
            const confirmPassword = registerConfirmPassword.value;
            const role = document.getElementById('registerRole').value;

            // Clear previous messages
            if (registerMessage) {
                registerMessage.innerHTML = '';
            }

            // Client-side validation for password match
            if (password !== confirmPassword) {
                if (registerMessage) {
                    registerMessage.innerHTML = '<div class="alert alert-danger">Passwords do not match!</div>';
                }
                return; // Stop the form submission
            }

            // Client-side validation for password length
            if (password.length < 8) {
                if (registerMessage) {
                    registerMessage.innerHTML = '<div class="alert alert-danger">Password must be at least 8 characters long.</div>';
                }
                return; // Stop the form submission
            }

            try {
                const response = await fetch(`${API_BASE_URL}/register`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ name, email, password, role }),
                });

                const data = await response.json();

                if (response.ok) {
                    if (registerMessage) {
                        registerMessage.innerHTML = `<div class="alert alert-success">${data.message}</div>`;
                    }
                    registerForm.reset(); // Clear the form fields on success
                } else {
                    if (registerMessage) {
                        registerMessage.innerHTML = `<div class="alert alert-danger">${data.message || 'Registration failed.'}</div>`;
                    }
                }
            } catch (error) {
                console.error('Error during registration:', error);
                if (registerMessage) {
                    registerMessage.innerHTML = `<div class="alert alert-danger">An unexpected error occurred. Please try again.</div>`;
                }
            }
        });
    }

    // --- Handle Login Form Submission ---
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault(); // Prevent default form submission

            // Get values from login form fields
            const email = document.getElementById('loginEmail').value;
            const password = document.getElementById('loginPassword').value;

            // Clear previous messages
            if (loginMessage) {
                loginMessage.innerHTML = '';
            }

            try {
                const response = await fetch(`${API_BASE_URL}/login`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ email, password }),
                });

                const data = await response.json();

                if (response.ok) {
                    if (loginMessage) {
                        loginMessage.innerHTML = `<div class="alert alert-success">Login successful! Redirecting...</div>`;
                    }
                    loginForm.reset(); // Clear login fields

                    // Store the JWT and user role/name in localStorage
                    localStorage.setItem('token', data.token);
                    localStorage.setItem('userRole', data.user.role);
                    localStorage.setItem('userName', data.user.name);

                    // Redirect user based on their role with a slight delay
                    setTimeout(() => {
                        if (data.user.role === 'admin') {
                            window.location.href = '/admin-dashboard.html';
                        } else if (data.user.role === 'mentor') {
                            window.location.href = '/mentor-dashboard.html';
                        } else if (data.user.role === 'mentee') {
                            window.location.href = '/mentee-dashboard.html';
                        }
                    }, 500); // Redirect after 0.5 seconds for the message to be seen

                } else {
                    if (loginMessage) {
                        loginMessage.innerHTML = `<div class="alert alert-danger">${data.message || 'Login failed. Please check your credentials.'}</div>`;
                    }
                }
            } catch (error) {
                console.error('Error during login:', error);
                if (loginMessage) {
                    loginMessage.innerHTML = `<div class="alert alert-danger">An unexpected error occurred. Please try again.</div>`;
                }
            }
        });
    }
});
