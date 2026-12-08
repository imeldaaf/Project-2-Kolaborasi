/**
 * MoneyNote — Autentikasi (Login, Register & Pengelolaan Sesi)
 * File: auth.js
 *
 * Kontrak localStorage (sesuai PRD Bagian 19.4):
 * - moneynote_users   : Daftar akun terdaftar
 * - moneynote_session : Sesi pengguna yang sedang login
 */

(function () {
  'use strict';

  const USERS_KEY = 'moneynote_users';
  const SESSION_KEY = 'moneynote_session';
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // ==========================================================================
  // 1. Pengelolaan Penyimpanan Lokal (Users & Session)
  // ==========================================================================

  /**
   * Membaca daftar akun dari localStorage
   * @returns {Array}
   */
  function loadUsers() {
    try {
      const raw = localStorage.getItem(USERS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.error('Gagal membaca data pengguna dari localStorage:', err);
      return [];
    }
  }

  /**
   * Menyimpan daftar akun ke localStorage
   * @param {Array} users
   */
  function saveUsers(users) {
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    } catch (err) {
      console.error('Gagal menyimpan data pengguna ke localStorage:', err);
    }
  }

  /**
   * Membaca sesi pengguna aktif dari localStorage
   * @returns {Object|null}
   */
  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.userId) {
        return null;
      }
      return parsed;
    } catch (err) {
      console.error('Gagal membaca sesi dari localStorage:', err);
      return null;
    }
  }

  /**
   * Menyimpan sesi pengguna aktif ke localStorage
   * @param {Object} user
   */
  function saveSession(user) {
    const session = {
      userId: user.id,
      name: user.name,
      email: user.email,
      loggedInAt: new Date().toISOString()
    };

    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch (err) {
      console.error('Gagal menyimpan sesi ke localStorage:', err);
    }
  }

  /**
   * Menghapus sesi aktif dan mengarahkan ke halaman login
   * @param {string} redirectTo
   */
  function logout(redirectTo = 'login.html') {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (err) {
      console.error('Gagal menghapus sesi dari localStorage:', err);
    }
    window.location.href = redirectTo;
  }

  /**
   * Memastikan pengguna sudah login sebelum mengakses halaman privat
   * @param {string} redirectTo
   * @returns {Object|null}
   */
  function requireAuth(redirectTo = 'login.html') {
    const session = getSession();
    if (!session) {
      window.location.replace(redirectTo);
      return null;
    }
    return session;
  }

  // ==========================================================================
  // 2. Utilitas Validasi & Keamanan Ringan (Client-Side)
  // ==========================================================================

  function normalizeEmail(email) {
    return String(email || '').trim().toLowerCase();
  }

  /**
   * Hash sinkron ringan agar kata sandi tidak disimpan sebagai teks polos
   * dan tetap kompatibel saat dibuka lewat protokol file:// maupun http://
   * @param {string} password
   * @returns {string}
   */
  function hashPassword(password) {
    const salted = `moneynote_v1:${password}`;
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;

    for (let i = 0; i < salted.length; i += 1) {
      const ch = salted.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }

    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);

    return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
  }

  function showMessage(element, message) {
    if (!element) return;
    element.textContent = message;
    element.hidden = false;
  }

  function hideMessage(element) {
    if (!element) return;
    element.textContent = '';
    element.hidden = true;
  }

  function initPasswordToggles() {
    const toggles = document.querySelectorAll('[data-toggle-password]');
    toggles.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-toggle-password');
        const input = document.getElementById(targetId);
        if (!input) return;

        const isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';
        btn.textContent = isHidden ? 'Sembunyikan' : 'Tampilkan';
        btn.setAttribute('aria-pressed', String(isHidden));
      });
    });
  }

  // ==========================================================================
  // 3. Handler Halaman Login
  // ==========================================================================

  function initLoginPage() {
    if (getSession()) {
      window.location.replace('dashboard.html');
      return;
    }

    const form = document.getElementById('login-form');
    const emailInput = document.getElementById('login-email');
    const passwordInput = document.getElementById('login-password');
    const errorEl = document.getElementById('auth-error');
    const successEl = document.getElementById('auth-success');

    const params = new URLSearchParams(window.location.search);
    if (params.get('registered') === '1') {
      showMessage(
        successEl,
        'Akun berhasil dibuat! Silakan masuk dengan email dan kata sandi Anda.'
      );
    }

    if (!form) return;

    [emailInput, passwordInput].forEach((input) => {
      if (input) {
        input.addEventListener('input', () => hideMessage(errorEl));
      }
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      hideMessage(errorEl);
      hideMessage(successEl);

      const email = normalizeEmail(emailInput ? emailInput.value : '');
      const password = passwordInput ? passwordInput.value : '';

      if (!email) {
        showMessage(errorEl, 'Email wajib diisi.');
        if (emailInput) emailInput.focus();
        return;
      }

      if (!EMAIL_REGEX.test(email)) {
        showMessage(errorEl, 'Format email tidak valid.');
        if (emailInput) emailInput.focus();
        return;
      }

      if (!password) {
        showMessage(errorEl, 'Kata sandi wajib diisi.');
        if (passwordInput) passwordInput.focus();
        return;
      }

      const users = loadUsers();
      const hashed = hashPassword(password);
      const matchedUser = users.find(
        (user) => normalizeEmail(user.email) === email && user.password === hashed
      );

      if (!matchedUser) {
        showMessage(errorEl, 'Email atau kata sandi salah.');
        if (passwordInput) passwordInput.focus();
        return;
      }

      saveSession(matchedUser);
      window.location.href = 'dashboard.html';
    });
  }

  // ==========================================================================
  // 4. Handler Halaman Register
  // ==========================================================================

  function initRegisterPage() {
    if (getSession()) {
      window.location.replace('dashboard.html');
      return;
    }

    const form = document.getElementById('register-form');
    const nameInput = document.getElementById('register-name');
    const emailInput = document.getElementById('register-email');
    const passwordInput = document.getElementById('register-password');
    const confirmInput = document.getElementById('register-confirm-password');
    const errorEl = document.getElementById('auth-error');

    if (!form) return;

    [nameInput, emailInput, passwordInput, confirmInput].forEach((input) => {
      if (input) {
        input.addEventListener('input', () => hideMessage(errorEl));
      }
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      hideMessage(errorEl);

      const name = (nameInput ? nameInput.value : '').trim();
      const email = normalizeEmail(emailInput ? emailInput.value : '');
      const password = passwordInput ? passwordInput.value : '';
      const confirmPassword = confirmInput ? confirmInput.value : '';

      if (!name) {
        showMessage(errorEl, 'Nama lengkap wajib diisi.');
        if (nameInput) nameInput.focus();
        return;
      }

      if (name.length < 2) {
        showMessage(errorEl, 'Nama lengkap minimal 2 karakter.');
        if (nameInput) nameInput.focus();
        return;
      }

      if (!email) {
        showMessage(errorEl, 'Email wajib diisi.');
        if (emailInput) emailInput.focus();
        return;
      }

      if (!EMAIL_REGEX.test(email)) {
        showMessage(errorEl, 'Format email tidak valid.');
        if (emailInput) emailInput.focus();
        return;
      }

      if (!password) {
        showMessage(errorEl, 'Kata sandi wajib diisi.');
        if (passwordInput) passwordInput.focus();
        return;
      }

      if (password.length < 6) {
        showMessage(errorEl, 'Kata sandi minimal 6 karakter.');
        if (passwordInput) passwordInput.focus();
        return;
      }

      if (password !== confirmPassword) {
        showMessage(errorEl, 'Konfirmasi kata sandi tidak cocok.');
        if (confirmInput) confirmInput.focus();
        return;
      }

      const users = loadUsers();
      const isDuplicate = users.some((user) => normalizeEmail(user.email) === email);

      if (isDuplicate) {
        showMessage(errorEl, 'Email sudah terdaftar. Silakan masuk atau gunakan email lain.');
        if (emailInput) emailInput.focus();
        return;
      }

      const newUser = {
        id: `usr_${Date.now()}`,
        name,
        email,
        password: hashPassword(password),
        createdAt: new Date().toISOString()
      };

      users.push(newUser);
      saveUsers(users);

      window.location.href = 'login.html?registered=1';
    });
  }

  // ==========================================================================
  // 5. Ekspos API Bersama & Inisialisasi Halaman
  // ==========================================================================

  window.MoneyNoteAuth = {
    getSession,
    requireAuth,
    logout
  };

  function init() {
    initPasswordToggles();

    const page = document.body ? document.body.dataset.page : '';
    if (page === 'login') {
      initLoginPage();
    } else if (page === 'register') {
      initRegisterPage();
    } else if (page === 'dashboard') {
      requireAuth('login.html');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
