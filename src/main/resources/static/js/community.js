(() => {
  const accessKey = 'socialapp.accessToken'; const refreshKey = 'socialapp.refreshToken';
  let access = sessionStorage.getItem(accessKey); let refresh = sessionStorage.getItem(refreshKey);
  const screen = document.body.dataset.screen; const postId = document.body.dataset.postId;
  let me = null;
  const state = document.querySelector('#screen-state'); const toast = document.querySelector('#toast');

  function login() { sessionStorage.removeItem(accessKey); sessionStorage.removeItem(refreshKey); location.replace('/login?next=' + encodeURIComponent(location.pathname)); }
  async function renew() {
    const response = await fetch('/api/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: refresh }) });
    const payload = await response.json().catch(() => null); const tokens = payload?.data;
    if (!response.ok || !tokens?.accessToken || !tokens?.refreshToken) throw new Error('Your session expired. Sign in again.');
    access = tokens.accessToken; refresh = tokens.refreshToken; sessionStorage.setItem(accessKey, access); sessionStorage.setItem(refreshKey, refresh);
  }
  async function api(url, options = {}, canRenew = true) {
    const headers = new Headers(options.headers || {}); if (access) headers.set('Authorization', `Bearer ${access}`);
    const response = await fetch(url, { ...options, headers });
    if (response.status === 401 && canRenew && refresh) { await renew(); return api(url, options, false); }
    const result = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok || result?.status === false) throw new Error(result?.error?.message || `Request failed (${response.status}).`);
    return { data: result?.data, meta: result?.meta };
  }
  function notify(message, error = false) { toast.textContent = message; toast.classList.toggle('error', error); toast.hidden = false; setTimeout(() => { toast.hidden = true; }, 3500); }
  function node(tag, className, text) { const item = document.createElement(tag); if (className) item.className = className; if (text !== undefined) item.textContent = text; return item; }
  function makeAvatar(name, url, className = 'avatar') { const item = node('span', className, (name || 'S').charAt(0).toUpperCase()); if (url) { const image = node('img'); image.src = url; image.alt = ''; image.onerror = () => image.remove(); item.replaceChildren(image); } return item; }
  function date(value) { const parsed = new Date(value); return Number.isNaN(parsed.getTime()) ? '' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(parsed); }
  function setAccount(account) {
    const name = [account?.firstName, account?.lastName].filter(Boolean).join(' ') || 'Your profile';
    document.querySelector('#nav-name').textContent = name;
    const fresh = makeAvatar(name, account?.avatar); fresh.id = 'nav-avatar'; document.querySelector('#nav-avatar').replaceWith(fresh);
  }
  function showError(message, retry) {
    state.replaceChildren(); state.hidden = false;
    const panel = node('div', 'error-state'); panel.append(node('h2', '', 'This page could not load'), node('p', '', message));
    if (retry) { const button = node('button', '', 'Try again'); button.type = 'button'; button.addEventListener('click', retry); panel.append(button); }
    state.append(panel);
  }

  async function loadProfile() {
    document.querySelector('#screen-title').textContent = 'Your profile';
    try {
      const [accountResult, postsResult] = await Promise.all([api('/api/user/profile/me'), api('/api/user/post/me?page=1&size=20')]);
      const account = accountResult.data; setAccount(account); state.hidden = true;
      const root = document.querySelector('#profile-content'); root.hidden = false; root.replaceChildren();
      const intro = node('div', 'profile-intro'); intro.append(makeAvatar(`${account.firstName || ''} ${account.lastName || ''}`, account.avatar, 'avatar profile-avatar'));
      const info = node('div'); info.append(node('h2', '', `${account.firstName || ''} ${account.lastName || ''}`.trim() || 'Your profile'), node('p', '', account.identifier || ''));
      intro.append(info); const edit = node('a', 'secondary-button', 'Edit profile'); edit.href = '/settings'; edit.style.marginLeft = 'auto'; intro.append(edit); root.append(intro);
      const posts = postsResult.data || []; const total = postsResult.meta?.totalElements ?? posts.length; root.append(node('h3', 'section-label', `Your posts · ${total}`));
      if (!posts.length) root.append(node('p', 'muted-copy', 'Your posts will appear here. Share a moment from your home feed.'));
      const grid = node('div', 'profile-posts');
      const addPosts = (items) => items.forEach((post) => {
        const link = node('a', 'profile-post'); link.href = `/posts/${post.id}`;
        if (post.images?.[0]) { const image = node('img'); image.src = post.images[0]; image.alt = ''; link.append(image); }
        link.append(node('strong', '', post.title), node('span', '', date(post.createdAt))); grid.append(link);
      });
      addPosts(posts); root.append(grid);
      if (postsResult.meta?.hasNext) {
        let nextPage = 2; const more = node('button', 'load-more', 'Load more posts'); more.type = 'button'; root.append(more);
        more.addEventListener('click', async () => { more.disabled = true; try { const next = await api(`/api/user/post/me?page=${nextPage}&size=20`); addPosts(next.data || []); nextPage += 1; more.hidden = !next.meta?.hasNext; } catch (error) { notify(error.message, true); } finally { more.disabled = false; } });
      }
    } catch (error) { showError(error.message, loadProfile); }
  }

  async function loadNotifications() {
    document.querySelector('#screen-title').textContent = 'Notifications';
    try {
      const result = await api('/api/user/notification?page=1&size=30'); state.hidden = true;
      const root = document.querySelector('#notifications-content'); root.hidden = false; root.replaceChildren();
      const top = node('div', 'notification-toolbar'); top.append(node('p', 'muted-copy', 'Updates from your community'));
      const mark = node('button', 'secondary-button', 'Mark all read'); mark.type = 'button'; mark.addEventListener('click', async () => { mark.disabled = true; try { await api('/api/user/notification/read-all', { method: 'PATCH' }); root.querySelectorAll('.notification-item').forEach((item) => item.classList.remove('unread')); notify('All caught up.'); } catch (error) { notify(error.message, true); } finally { mark.disabled = false; } }); top.append(mark); root.append(top);
      const notifications = result.data || [];
      if (!notifications.length) { root.append(node('p', 'empty-message', 'You’re all caught up. New activity will show here.')); return; }
      notifications.forEach((entry) => {
        const item = node('a', `notification-item${entry.isRead ? '' : ' unread'}`);
        const actorName = entry.actor?.name || 'SocialApp'; item.append(makeAvatar(actorName, entry.actor?.imageUrl));
        const copy = node('span', 'notification-copy'); copy.append(node('strong', '', actorName), document.createTextNode(` ${entry.message || 'There is new activity.'}`), node('time', '', date(entry.createdAt)));
        item.href = entry.targetType === 'POST' ? `/posts/${entry.targetId}` : '/profile'; item.append(copy); root.append(item);
      });
    } catch (error) { showError(error.message, loadNotifications); }
  }

  function loadSettings() {
    document.querySelector('#screen-title').textContent = 'Settings';
    const root = document.querySelector('#settings-content'); root.hidden = false; state.hidden = true; root.replaceChildren();
    const profile = node('form', 'settings-form'); profile.append(node('h2', '', 'Profile details'), node('p', 'muted-copy', 'Update how your name appears to the community.'));
    const firstLabel = node('label', '', 'First name'); firstLabel.htmlFor = 'settings-first';
    const first = node('input'); first.id = 'settings-first'; first.name = 'firstName'; first.required = true; first.minLength = 2; first.maxLength = 50;
    const lastLabel = node('label', '', 'Last name'); lastLabel.htmlFor = 'settings-last';
    const last = node('input'); last.id = 'settings-last'; last.name = 'lastName'; last.required = true; last.minLength = 2; last.maxLength = 50;
    const avatarLabel = node('label', '', 'Profile photo'); const avatar = node('input'); avatar.type = 'file'; avatar.accept = 'image/*';
    const saveProfile = node('button', 'primary-button', 'Save profile'); saveProfile.type = 'submit'; profile.append(firstLabel, first, lastLabel, last, avatarLabel, avatar, saveProfile);
    profile.addEventListener('submit', async (event) => { event.preventDefault(); saveProfile.disabled = true; try { const result = await api('/api/user/profile/me', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ firstName: first.value.trim(), lastName: last.value.trim() }) }); let updated = result.data; if (avatar.files[0]) { const data = new FormData(); data.append('file', avatar.files[0]); updated = (await api('/api/user/profile/me/avatar', { method: 'POST', body: data })).data; } setAccount(updated); notify('Profile saved.'); } catch (error) { notify(error.message, true); } finally { saveProfile.disabled = false; } });

    const password = node('form', 'settings-form'); password.append(node('h2', '', 'Change password'), node('p', 'muted-copy', 'Use a strong password you haven’t used elsewhere.'));
    const currentLabel = node('label', '', 'Current password'); const current = node('input'); current.type = 'password'; current.autocomplete = 'current-password'; current.required = true;
    const nextLabel = node('label', '', 'New password'); const next = node('input'); next.type = 'password'; next.autocomplete = 'new-password'; next.minLength = 8; next.required = true;
    const savePassword = node('button', 'primary-button', 'Update password'); savePassword.type = 'submit'; const againLabel = node('label', '', 'Confirm new password'); const again = node('input'); again.type = 'password'; again.autocomplete = 'new-password'; again.required = true; password.append(currentLabel, current, nextLabel, next, againLabel, again, savePassword);
    password.addEventListener('submit', async (event) => { event.preventDefault(); if (next.value !== again.value) { notify('The new passwords do not match.', true); return; } savePassword.disabled = true; try { await api('/api/profile/me/password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword: current.value, newPassword: next.value }) }); password.reset(); notify('Password changed.'); } catch (error) { notify(error.message, true); } finally { savePassword.disabled = false; } });
    const J = { 'Content-Type': 'application/json' };
    const idForm = node('form', 'settings-form'); idForm.append(node('h2', '', 'Sign-in details'), node('p', 'muted-copy', 'Change the email or phone number you sign in with. We’ll send a code to confirm it.'));
    const idLabel = node('label', '', 'New email or phone'); const idInput = node('input'); idInput.required = true; idInput.autocomplete = 'off';
    const codeLabel = node('label', '', 'Verification code'); const codeInput = node('input'); codeInput.inputMode = 'numeric'; codeInput.maxLength = 6; codeLabel.hidden = true; codeInput.hidden = true;
    const idBtn = node('button', 'primary-button', 'Send code'); idBtn.type = 'submit'; let step = 1; idForm.append(idLabel, idInput, codeLabel, codeInput, idBtn);
    idForm.addEventListener('submit', async (event) => {
      event.preventDefault(); idBtn.disabled = true;
      try {
        if (step === 1) { await api('/api/profile/me/change-identifier/request', { method: 'POST', headers: J, body: JSON.stringify({ newIdentifier: idInput.value.trim() }) }); step = 2; codeLabel.hidden = false; codeInput.hidden = false; codeInput.required = true; idBtn.textContent = 'Confirm change'; codeInput.focus(); notify(`We sent a code to ${idInput.value.trim()}.`); }
        else { await api('/api/profile/me/change-identifier/verify-code', { method: 'POST', headers: J, body: JSON.stringify({ code: codeInput.value.trim() }) }); step = 1; idForm.reset(); codeLabel.hidden = true; codeInput.hidden = true; codeInput.required = false; idBtn.textContent = 'Send code'; notify('Sign-in details updated.'); }
      } catch (error) { notify(error.message, true); } finally { idBtn.disabled = false; }
    });
    const danger = node('form', 'settings-form danger-zone'); danger.append(node('h2', '', 'Delete account'), node('p', 'muted-copy', 'Your profile is removed now and permanently deleted after a grace period. Type DELETE to confirm.'));
    const delInput = node('input'); delInput.placeholder = 'DELETE'; delInput.setAttribute('aria-label', 'Type DELETE to confirm'); const delBtn = node('button', 'danger-button', 'Delete my account'); delBtn.type = 'submit'; delBtn.disabled = true;
    delInput.addEventListener('input', () => { delBtn.disabled = delInput.value.trim() !== 'DELETE'; }); danger.append(delInput, delBtn);
    danger.addEventListener('submit', async (event) => { event.preventDefault(); delBtn.disabled = true; try { await api('/api/user/profile/me', { method: 'DELETE' }); login(); } catch (error) { notify(error.message, true); delBtn.disabled = false; } });
    root.append(profile, idForm, password, danger);
    api('/api/user/profile/me').then((result) => { const user = result.data; first.value = user.firstName || ''; last.value = user.lastName || ''; setAccount(user); }).catch((error) => notify(error.message, true));
  }

  async function loadPost() {
    document.querySelector('#screen-title').textContent = 'Post';
    try {
      const result = await api(`/api/user/post/${encodeURIComponent(postId)}`); const post = result.data; state.hidden = true;
      const root = document.querySelector('#post-content'); root.hidden = false; root.replaceChildren();
      const author = post.account?.name || 'SocialApp member'; const head = node('header', 'post-header'); head.append(makeAvatar(author, post.account?.imageUrl));
      const id = node('div', 'post-identity'); id.append(node('strong', '', author), node('time', '', date(post.createdAt))); head.append(id);
      if (me && post.account?.id && String(post.account.id).toLowerCase() === String(me.id).toLowerCase()) {
        const del = node('button', 'danger-button', 'Delete post'); del.type = 'button'; del.style.marginLeft = 'auto';
        del.addEventListener('click', async () => { if (!window.confirm('Delete this post and everything on it? This can’t be undone.')) return; del.disabled = true; try { await api(`/api/user/post/${encodeURIComponent(postId)}`, { method: 'DELETE' }); location.replace('/'); } catch (error) { notify(error.message, true); del.disabled = false; } });
        head.append(del);
      }
      root.append(head);
      const title = node('h2', 'detail-title', post.title); const body = node('p', 'detail-body', post.body); root.append(title, body);
      (post.images || []).forEach((url) => { const image = node('img', 'detail-image'); image.src = url; image.alt = `Photo shared by ${author}`; root.append(image); });
      let page = await api(`/api/user/post/${encodeURIComponent(postId)}/comment?page=1&size=100`); let all = page.data || []; let n = 1;
      while (page.meta?.hasNext && n < 10) { n += 1; page = await api(`/api/user/post/${encodeURIComponent(postId)}/comment?page=${n}&size=100`); all = all.concat(page.data || []); }
      const comments = { data: all };
      root.append(node('h3', 'section-label', `Comments · ${comments.data?.length || 0}`));
      const commentList = node('div', 'comment-list');
      function renderComment(comment, depth = 0) {
        const thread = node('article', `comment-thread${depth ? ' reply-thread' : ''}`);
        const row = node('div', 'comment-item'); const author = comment.account?.name || 'Member';
        row.append(makeAvatar(author, comment.account?.imageUrl, 'avatar comment-avatar'));
        const content = node('div', 'comment-content'); const bubble = node('div', 'comment-bubble');
        bubble.append(node('strong', '', author), node('p', '', comment.comment)); content.append(bubble);
        const footer = node('div', 'comment-footer'); const replyButton = node('button', '', 'Reply'); replyButton.type = 'button';
        const viewButton = node('button', 'view-replies', 'View replies'); viewButton.type = 'button'; viewButton.hidden = !comment.hasReplies;
        footer.append(replyButton, node('time', '', date(comment.createdAt)), viewButton);
        if (me && comment.account?.id && String(comment.account.id).toLowerCase() === String(me.id).toLowerCase()) {
          const del = node('button', '', 'Delete'); del.type = 'button'; footer.insertBefore(del, footer.querySelector('time'));
          del.addEventListener('click', async () => { if (!window.confirm('Delete this comment? Replies to it are deleted too.')) return; try { await api(`/api/user/post/${encodeURIComponent(postId)}/comment/${encodeURIComponent(comment.id)}`, { method: 'DELETE' }); await loadPost(); notify('Comment deleted.'); } catch (error) { notify(error.message, true); } });
        } content.append(footer); row.append(content); thread.append(row);
        const replies = node('div', 'nested-replies'); replies.hidden = true; thread.append(replies); let loaded = false;
        const loadReplies = async () => {
          replies.hidden = false;
          if (comment.hasReplies && !loaded) {
            const response = await api(`/api/user/post/${encodeURIComponent(postId)}/comment?parentId=${encodeURIComponent(comment.id)}&page=1&size=100`);
            replies.replaceChildren(...(response.data || []).map((item) => renderComment(item, depth + 1))); loaded = true;
          }
        };
        viewButton.addEventListener('click', async () => { const opening = replies.hidden; try { if (opening) await loadReplies(); else replies.hidden = true; viewButton.textContent = opening ? 'Hide replies' : 'View replies'; } catch (error) { notify(error.message, true); } });
        replyButton.addEventListener('click', async () => {
          try { await loadReplies(); } catch (error) { notify(error.message, true); }
          let form = replies.querySelector(':scope > .reply-form');
          if (!form) {
            form = node('form', 'reply-form'); const input = node('input'); input.placeholder = 'Write a reply…'; input.maxLength = 2000; input.required = true;
            const send = node('button', '', 'Reply'); send.type = 'submit'; form.append(input, send);
            form.addEventListener('submit', async (event) => {
              event.preventDefault(); if (!input.value.trim()) return; send.disabled = true;
              try {
                const response = await api(`/api/user/post/${encodeURIComponent(postId)}/comment`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ comment: input.value.trim(), parentId: comment.id }) });
                const child = renderComment(response.data, depth + 1); replies.insertBefore(child, form); input.value = ''; comment.hasReplies = true; viewButton.hidden = false; viewButton.textContent = 'Hide replies';
              } catch (error) { notify(error.message, true); } finally { send.disabled = false; }
            });
            replies.append(form);
          }
          form.hidden = false; form.querySelector('input').focus();
        });
        return thread;
      }
      (comments.data || []).forEach((comment) => commentList.append(renderComment(comment)));
      if (!comments.data?.length) commentList.append(node('p', 'no-comments', 'No comments yet. Start the conversation.'));
      root.append(commentList);
      const form = node('form', 'comment-form detail-comment'); const input = node('input'); input.placeholder = 'Add a comment…'; input.maxLength = 2000; input.required = true; input.setAttribute('aria-label', 'Add a comment');
      const submit = node('button', '', 'Post'); submit.type = 'submit'; form.append(input, submit); form.addEventListener('submit', async (event) => { event.preventDefault(); submit.disabled = true; try { await api(`/api/user/post/${encodeURIComponent(postId)}/comment`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ comment: input.value.trim() }) }); await loadPost(); notify('Comment added.'); } catch (error) { notify(error.message, true); } finally { submit.disabled = false; } }); root.append(form);
    } catch (error) { if (/not found/i.test(error.message)) showError('This post was deleted or no longer exists.'); else showError(error.message, loadPost); }
  }

  document.querySelector('#sign-out').addEventListener('click', async () => { try { if (refresh) await fetch('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(access ? { Authorization: `Bearer ${access}` } : {}) }, body: JSON.stringify({ refreshToken: refresh }) }); } finally { login(); } });

  async function start() {
    if (!access && refresh) { try { await renew(); } catch { login(); return; } }
    if (!access || !refresh) { login(); return; }
    try { const result = await api('/api/user/profile/me'); me = result.data; setAccount(me); }
    catch { login(); return; }
    if (screen === 'profile') await loadProfile();
    else if (screen === 'notifications') await loadNotifications();
    else if (screen === 'settings') loadSettings();
    else if (screen === 'post') await loadPost();
  }
  start();
})();
