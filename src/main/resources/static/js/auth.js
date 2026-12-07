(() => {
  const body = document.body;
  const mode = body.dataset.mode || 'login';
  const identifierKind = body.dataset.identifierKind === 'phone' ? 'phone' : 'email';
  const identifierLabel = identifierKind === 'phone' ? 'Phone number' : 'Email address';
  const identifierType = identifierKind === 'phone' ? 'tel' : 'email';
  const identifierAutocomplete = identifierKind === 'phone' ? 'tel' : 'email';
  const notice = document.querySelector('#notice');
  let activeIdentifier = '';
  let resetToken = '';

  document.querySelector('#year').textContent = new Date().getFullYear();
  document.querySelectorAll('[data-identifier-label]').forEach((label) => {
    label.textContent = identifierLabel;
    const input = document.getElementById(label.htmlFor);
    if (input) {
      input.type = identifierType;
      input.autocomplete = identifierAutocomplete;
      input.placeholder = identifierKind === 'phone' ? '+1 555 010 1234' : 'you@example.com';
    }
  });

  function showNotice(message, isError = false) {
    notice.textContent = message;
    notice.classList.toggle('error', isError);
    notice.hidden = false;
  }

  function clearNotice() {
    notice.hidden = true;
    notice.textContent = '';
    notice.classList.remove('error');
  }

  function showView(name) {
    clearNotice();
    document.querySelectorAll('.view').forEach((view) => { view.hidden = view.id !== `${name}-view`; });
  }

  async function post(path, data) {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(data),
    });
    let payload;
    try { payload = await response.json(); } catch { payload = null; }
    if (!response.ok || payload?.status === false) {
      throw new Error(payload?.error?.message || payload?.message || 'We couldn’t complete that request. Please try again.');
    }
    return payload?.data;
  }

  function bindForm(selector, action) {
    const form = document.querySelector(selector);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearNotice();
      if (!form.reportValidity()) return;
      const button = form.querySelector('button[type="submit"]');
      const original = button.innerHTML;
      button.disabled = true;
      button.querySelector('span').textContent = 'Please wait…';
      try {
        await action(new FormData(form));
      } catch (error) {
        showNotice(error.message, true);
      } finally {
        button.disabled = false;
        button.innerHTML = original;
      }
    });
  }

  function beginVerification(identifier, message) {
    activeIdentifier = identifier;
    document.querySelector('#verify-destination').textContent = identifier;
    document.querySelector('#verify-code').value = '';
    showView('verify');
    showNotice(message || `We sent a verification code to ${identifier}.`);
    document.querySelector('#verify-code').focus();
  }

  function finishLogin(authenticated) {
    if (!authenticated?.accessToken || !authenticated?.refreshToken) {
      throw new Error('The server response did not include sign-in tokens.');
    }
    sessionStorage.setItem('socialapp.accessToken', authenticated.accessToken);
    sessionStorage.setItem('socialapp.refreshToken', authenticated.refreshToken);
    if (body.dataset.next) {
      window.location.assign(body.dataset.next);
      return;
    }
    showView('login');
    document.querySelector('#login-form').hidden = true;
    document.querySelector('#login-view h2').textContent = 'You’re in';
    document.querySelector('#login-view .subheading').textContent = 'Your account is ready. The social feed is the next step.';
    document.querySelector('#login-view .switch-line').hidden = true;
    showNotice('Signed in successfully. Your session is ready in this tab.');
  }

  function handleAuthResult(result, identifier) {
    // The API's polymorphic type discriminator may be omitted by serializer
    // configuration; token presence is the stable authenticated response shape.
    if (result?.accessToken && result?.refreshToken) {
      finishLogin(result);
      return;
    }
    if (result?.type === 'SET_UP_REQUIRED' || result?.identifierVerified === false) {
      beginVerification(result.identifier || identifier, result.message);
      return;
    }
    throw new Error('The server returned an unexpected authentication response.');
  }

  bindForm('#login-form', async (form) => {
    const identifier = form.get('identifier').trim();
    const result = await post('/api/user/auth/login', { identifier, password: form.get('password') });
    handleAuthResult(result, identifier);
  });

  bindForm('#register-form', async (form) => {
    const identifier = form.get('identifier').trim();
    const result = await post('/api/user/auth/register', {
      firstName: form.get('firstName').trim(),
      lastName: form.get('lastName').trim(),
      identifier,
      password: form.get('password'),
    });
    beginVerification(result.identifier || identifier, result.message);
  });

  bindForm('#verify-form', async (form) => {
    const result = await post('/api/auth/verify', { identifier: activeIdentifier, code: form.get('code').trim() });
    finishLogin(result);
  });

  document.querySelector('#resend-code').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const result = await post('/api/auth/resend', { identifier: activeIdentifier });
      showNotice(typeof result === 'string' ? result : `A new code was sent to ${activeIdentifier}.`);
    } catch (error) {
      showNotice(error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  bindForm('#recovery-request-form', async (form) => {
    activeIdentifier = form.get('identifier').trim();
    const result = await post('/api/auth/password-reset/request', { identifier: activeIdentifier });
    document.querySelector('#recovery-copy').textContent = `Enter the reset code sent to ${activeIdentifier}.`;
    document.querySelector('#recovery-request-form').hidden = true;
    document.querySelector('#recovery-verify-form').hidden = false;
    document.querySelector('#recovery-code').focus();
    showNotice(typeof result === 'string' ? result : 'If an account matches, a reset code is on its way.');
  });

  bindForm('#recovery-verify-form', async (form) => {
    const result = await post('/api/auth/password-reset/verify-code', {
      identifier: activeIdentifier,
      code: form.get('code').trim(),
    });
    resetToken = result.resetToken;
    document.querySelector('#recovery-verify-form').hidden = true;
    document.querySelector('#recovery-confirm-form').hidden = false;
    document.querySelector('#recovery-heading').textContent = 'Choose a new password';
    document.querySelector('#recovery-copy').textContent = 'Make it strong, and make it yours.';
    document.querySelector('#new-password').focus();
    showNotice('Code verified. Set your new password.');
  });

  bindForm('#recovery-confirm-form', async (form) => {
    await post('/api/auth/password-reset/confirm', { resetToken, newPassword: form.get('newPassword') });
    sessionStorage.removeItem('socialapp.accessToken');
    sessionStorage.removeItem('socialapp.refreshToken');
    window.location.assign('/login?reset=success');
  });

  document.querySelectorAll('[data-toggle-password]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.togglePassword);
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      button.textContent = reveal ? 'Hide' : 'Show';
      button.setAttribute('aria-label', `${reveal ? 'Hide' : 'Show'} password`);
    });
  });

  document.querySelectorAll('[data-show-view]').forEach((button) => {
    button.addEventListener('click', () => showView(button.dataset.showView));
  });
  showView(mode === 'register' ? 'register' : mode === 'recovery' ? 'recovery' : 'login');
  if (new URLSearchParams(window.location.search).has('reset')) showNotice('Password updated. Sign in with your new password.');
})();
