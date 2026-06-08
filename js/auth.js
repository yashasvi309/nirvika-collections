// js/auth.js
import { auth } from './firebase-config.js';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// DOM Elements
const loginForm = document.getElementById('login-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const loginBtn = document.getElementById('login-btn');
const logoutBtn = document.getElementById('logout-btn');
const loader = document.getElementById('global-loader');

// Toast Notification System
window.showToast = function(message, type = 'info') {
    let container = document.querySelector('.toast-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '❌';

    toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3500);
};

// Check Auth State on Page Load
onAuthStateChanged(auth, (user) => {
    const isLoginPage = window.location.pathname.includes('login.html');
    
    if (user) {
        // User is signed in.
        if (isLoginPage) {
            window.location.href = 'admin.html';
        } else {
            // Update UI on admin page
            const adminNameEl = document.getElementById('admin-name');
            if (adminNameEl) {
                adminNameEl.textContent = user.email.split('@')[0];
            }
            if (loader) loader.classList.add('hidden');
            
            // Trigger dashboard init if it exists
            if (window.initDashboard) {
                window.initDashboard();
            }
            // Trigger orders init if it exists
            if (window.initOrders) {
                window.initOrders();
            }
            // Trigger CMS init if it exists
            if (window.initCMS) {
                window.initCMS();
            }
            // Trigger Analytics init if it exists
            if (window.initAnalytics) {
                window.initAnalytics();
            }
            // Trigger Settings init if it exists
            if (window.initSettings) {
                window.initSettings();
            }
            // Trigger Products init if it exists
            if (window.initProducts) {
                window.initProducts();
            }
        }
    } else {
        // No user is signed in.
        if (!isLoginPage) {
            window.location.href = 'login.html';
        } else {
            if (loader) loader.classList.add('hidden');
        }
    }
});

// Handle Login
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const email = emailInput.value;
        const password = passwordInput.value;
        
        if (!email || !password) {
            showToast('Please enter both email and password.', 'error');
            return;
        }

        loginBtn.innerHTML = 'Signing in...';
        loginBtn.disabled = true;

        try {
            await signInWithEmailAndPassword(auth, email, password);
            showToast('Login successful!', 'success');
            // onAuthStateChanged will handle the redirect
        } catch (error) {
            console.error("Login Error:", error);
            showToast(error.message, 'error');
            loginBtn.innerHTML = 'Sign In';
            loginBtn.disabled = false;
        }
    });
}

// Handle Logout
if (logoutBtn) {
    logoutBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        try {
            await signOut(auth);
            // onAuthStateChanged will handle the redirect
        } catch (error) {
            console.error("Logout Error:", error);
            showToast(error.message, 'error');
        }
    });
}
