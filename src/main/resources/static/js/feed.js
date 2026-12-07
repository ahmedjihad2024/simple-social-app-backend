(() => {
  const accessKey = 'socialapp.accessToken';
  const refreshKey = 'socialapp.refreshToken';
  const postsRoot = document.querySelector('#posts');
  const feedState = document.querySelector('#feed-state');
  const toast = document.querySelector('#toast');
  const createDialog = document.querySelector('#create-dialog');
  const reactionsDialog = document.querySelector('#reactions-dialog');
  const editDialog = document.querySelector('#edit-dialog');
  const confirmDialog = document.querySelector('#confirm-dialog');
  let editing = null;
  const types = ['LIKE', 'LOVE', 'HAHA', 'WOW', 'SAD', 'ANGRY', 'FUCK'];
  const reaction = {
    LIKE: { label: 'Like', glyph: '👍', color: '#3978d4' }, LOVE: { label: 'Love', glyph: '❤️', color: '#e34462' },
    HAHA: { label: 'Haha', glyph: '😆', color: '#dfa328' }, WOW: { label: 'Wow', glyph: '😮', color: '#dfa328' },
    SAD: { label: 'Sad', glyph: '😢', color: '#dfa328' }, ANGRY: { label: 'Angry', glyph: '😠', color: '#e45b36' }, FUCK: { label: 'Fuck', glyph: '🖕', color: '#c0392b' },
  };
  const iconPaths = {
    heart: '<path d="M20.8 4.8a5.4 5.4 0 0 0-7.6 0L12 6l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6l1.2 1.2L12 21l7.6-7.4 1.2-1.2a5.4 5.4 0 0 0 0-7.6Z"/>',
    comment: '<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/>',
    share: '<path d="M12 16V3m0 0L7 8m5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    prev: '<path d="m15 18-6-6 6-6"/>', next: '<path d="m9 18 6-6-6-6"/>',
  };
  let accessToken = sessionStorage.getItem(accessKey);
  let refreshToken = sessionStorage.getItem(refreshKey);
  let currentUser = null;
  let page = 1;
  let hasNext = false;
  let loading = false;
  let allPosts = [];
  let peoplePostId = null;
  let peopleType = null;
  let peoplePage = 1;
  let peopleHasNext = false;
  let longPressTimer = null;

  document.querySelector('#year').textContent = new Date().getFullYear();

  function svg(name, className = '') {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    node.setAttribute('viewBox', '0 0 24 24');
    node.setAttribute('aria-hidden', 'true');
    if (className) node.setAttribute('class', className);
    node.innerHTML = iconPaths[name];
    return node;
  }

  function button(label, className, iconName) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = className;
    element.setAttribute('aria-label', label);
    element.append(svg(iconName));
    return element;
  }

  function goToLogin() {
    sessionStorage.removeItem(accessKey);
    sessionStorage.removeItem(refreshKey);
    window.location.replace('/login?next=%2F');
  }

  async function refreshSession() {
    if (!refreshToken) throw new Error('Your session has expired.');
    const response = await fetch('/api/auth/refresh', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken }),
    });
    const payload = await response.json().catch(() => null);
    const tokens = payload?.data;
    if (!response.ok || !tokens?.accessToken || !tokens?.refreshToken) throw new Error('Your session has expired.');
    accessToken = tokens.accessToken;
    refreshToken = tokens.refreshToken;
    sessionStorage.setItem(accessKey, accessToken);
    sessionStorage.setItem(refreshKey, refreshToken);
  }

  async function api(path, options = {}, retry = true) {
    const headers = new Headers(options.headers || {});
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
    const response = await fetch(path, { ...options, headers });
    if (response.status === 401 && retry && refreshToken && path !== '/api/auth/refresh') {
      await refreshSession();
      return api(path, options, false);
    }
    const payload = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok || payload?.status === false) throw new Error(payload?.error?.message || `Request failed (${response.status}).`);
    return { data: payload?.data, meta: payload?.meta };
  }

  function showToast(message, isError = false) {
    toast.textContent = message;
    toast.classList.toggle('error', isError);
    toast.hidden = false;
    clearTimeout(showToast.timeout);
    showToast.timeout = setTimeout(() => { toast.hidden = true; }, 3500);
  }

  function nameOf(user) {
    return [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() || 'SocialApp member';
  }

  function avatar(name, url, className = 'avatar') {
    const root = document.createElement('span');
    root.className = className;
    root.textContent = name.charAt(0).toUpperCase() || 'S';
    if (url) {
      const image = document.createElement('img'); image.src = url; image.alt = '';
      image.addEventListener('error', () => image.remove(), { once: true });
      root.replaceChildren(image);
    }
    return root;
  }

  function updateUser(user) {
    currentUser = user;
    const name = nameOf(user);
    document.querySelector('#nav-name').textContent = name;
    ['#nav-avatar', '#rail-avatar', '#composer-avatar', '#summary-avatar', '#mobile-avatar'].forEach((selector) => {
      const old = document.querySelector(selector);
      const fresh = avatar(name, user?.avatar, old.className); fresh.id = old.id; old.replaceWith(fresh);
    });
    document.querySelector('#rail-name').textContent = name;
    document.querySelector('#summary-name').textContent = name;
  }

  function relativeTime(value) {
    const seconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
    if (!Number.isFinite(seconds)) return '';
    if (seconds < 60) return 'now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d`;
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(value));
  }

  function countsOf(post) {
    return { LIKE: Number(post.reactions?.like || 0), LOVE: Number(post.reactions?.love || 0), HAHA: Number(post.reactions?.haha || 0), WOW: Number(post.reactions?.wow || 0), SAD: Number(post.reactions?.sad || 0), ANGRY: Number(post.reactions?.angry || 0), FUCK: Number(post.reactions?.fuck || 0) };
  }

  function totalOf(counts) { return Object.values(counts).reduce((sum, count) => sum + count, 0); }

  function updatePostFromResult(post, result) {
    const response = result?.data;
    if (!response?.reactions) return;
    post.reactions = response.reactions;
    post.likedByMe = response.likedByMe;
    post.myReaction = response.myReaction;
  }

  function summaryLabel(count, ownReaction) {
    const formatted = new Intl.NumberFormat().format(count);
    if (ownReaction && count > 1) return `You and ${new Intl.NumberFormat().format(count - 1)} others`;
    return `${formatted} ${count === 1 ? 'reaction' : 'reactions'}`;
  }

  function renderReactionSummary(post) {
    const summary = document.createElement('button');
    summary.className = 'reaction-summary'; summary.type = 'button';
    summary.setAttribute('aria-label', 'See who reacted');
    const counts = countsOf(post);
    const total = totalOf(counts);
    const icons = document.createElement('span'); icons.className = 'reaction-stack';
    Object.entries(counts).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([type]) => {
      const item = document.createElement('span'); item.className = `reaction-bubble ${type.toLowerCase()}`; item.textContent = reaction[type].glyph; icons.append(item);
    });
    const text = document.createElement('span'); text.className = 'reaction-summary-text';
    text.textContent = total ? summaryLabel(total, post.myReaction) : 'Be the first to react';
    summary.append(icons, text);
    summary.addEventListener('click', () => openPeople(post.id, null));
    return summary;
  }

  function buildReactionPicker(post, reactionButton, update) {
    const picker = document.createElement('div'); picker.className = 'reaction-picker'; picker.hidden = true; role(picker, 'toolbar'); picker.setAttribute('aria-label', 'Choose a reaction');
    types.forEach((type) => {
      const choice = document.createElement('button'); choice.type = 'button'; choice.className = 'reaction-choice';
      choice.textContent = reaction[type].glyph; choice.title = reaction[type].label; choice.setAttribute('aria-label', reaction[type].label); choice.setAttribute('role', 'menuitem');
      choice.addEventListener('click', (event) => { event.stopPropagation(); update(type); picker.hidden = true; });
      picker.append(choice);
    });
    picker.addEventListener('keydown', (event) => {
      const choices = [...picker.querySelectorAll('button')];
      const current = choices.indexOf(document.activeElement);
      if (event.key === 'Escape') { event.preventDefault(); picker.hidden = true; reactionButton.focus(); }
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        const direction = event.key === 'ArrowRight' ? 1 : -1;
        choices[(current + direction + choices.length) % choices.length].focus();
      }
    });
    reactionButton.append(picker);
    return picker;
  }

  function role(node, value) { node.setAttribute('role', value); }

  function node(tag, className, text) { const item = document.createElement(tag); if (className) item.className = className; if (text !== undefined) item.textContent = text; return item; }

  function syncReactionCard(post, card) {
    const button = card.querySelector('.react-trigger');
    const config = post.myReaction ? reaction[post.myReaction] : reaction.LIKE;
    button.classList.toggle('chosen', Boolean(post.myReaction));
    button.style.setProperty('--reaction-color', post.myReaction ? config.color : 'currentColor');
    button.setAttribute('aria-pressed', String(Boolean(post.myReaction)));
    button.setAttribute('aria-label', post.myReaction ? `Remove ${config.label} reaction` : 'Like this post');
    const label = document.createElement('span'); label.className = 'action-label'; label.textContent = post.myReaction ? config.label : 'Like';
    button.replaceChildren(...(post.myReaction ? [document.createTextNode(config.glyph), label] : [svg('heart'), label]));
    const oldSummary = card.querySelector('.reaction-summary');
    if (oldSummary) oldSummary.replaceWith(renderReactionSummary(post));
  }

  async function setReaction(post, type, card) {
    const before = { ...post.reactions };
    const beforeMine = post.myReaction;
    const currentCounts = countsOf(post);
    const chosen = post.myReaction === type ? null : type;
    if (post.myReaction) currentCounts[post.myReaction] = Math.max(0, currentCounts[post.myReaction] - 1);
    if (chosen) currentCounts[chosen] += 1;
    post.reactions = { ...post.reactions, ...currentCounts, total: totalOf(currentCounts) };
    post.myReaction = chosen;
    post.likedByMe = Boolean(chosen);
    syncReactionCard(post, card);
    try {
      const url = `/api/user/post/${encodeURIComponent(post.id)}/reaction`;
      const result = chosen
        ? await api(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: chosen }) })
        : await api(url, { method: 'DELETE' });
      updatePostFromResult(post, result);
      syncReactionCard(post, card);
    } catch (error) {
      post.reactions = before; post.myReaction = beforeMine; post.likedByMe = Boolean(beforeMine);
      syncReactionCard(post, card); showToast(error.message || 'Could not save reaction.', true);
    }
  }

  function makeCarousel(urls, post, card) {
    const wrap = document.createElement('div'); wrap.className = 'media-wrap';
    const track = document.createElement('div'); track.className = 'media-track'; track.tabIndex = 0; track.setAttribute('aria-label', 'Post photos. Use arrow keys to browse.');
    urls.forEach((url, index) => {
      const slide = document.createElement('div'); slide.className = 'media-slide'; slide.id = `slide-${post.id}-${index}`;
      const image = document.createElement('img'); image.src = url; image.alt = `Photo ${index + 1} of ${urls.length}`; image.loading = 'lazy';
      image.addEventListener('dblclick', () => setReaction(post, 'LOVE', card));
      slide.append(image); track.append(slide);
    });
    wrap.append(track);
    let active = 0;
    const updateActive = () => {
      active = Math.round(track.scrollLeft / track.clientWidth);
      const counter = wrap.querySelector('.media-counter'); if (counter) counter.textContent = `${active + 1}/${urls.length}`;
      wrap.querySelectorAll('.media-dot').forEach((dot, index) => dot.setAttribute('aria-current', String(index === active)));
    };
    track.addEventListener('scroll', () => requestAnimationFrame(updateActive), { passive: true });
    track.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault(); const next = Math.max(0, Math.min(urls.length - 1, active + (event.key === 'ArrowRight' ? 1 : -1)));
      track.children[next].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
    });
    if (urls.length > 1) {
      const counter = document.createElement('span'); counter.className = 'media-counter'; counter.textContent = `1/${urls.length}`; wrap.append(counter);
      const dots = document.createElement('div'); dots.className = 'media-dots'; dots.setAttribute('aria-label', 'Photo position');
      urls.forEach((_, index) => {
        const dot = document.createElement('button'); dot.className = 'media-dot'; dot.type = 'button'; dot.setAttribute('aria-label', `Show photo ${index + 1}`); dot.setAttribute('aria-current', String(index === 0));
        dot.addEventListener('click', () => track.children[index].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' })); dots.append(dot);
      });
      wrap.append(dots);
      const previous = button('Previous photo', 'carousel-arrow previous', 'prev'); const next = button('Next photo', 'carousel-arrow next', 'next');
      previous.addEventListener('click', () => track.children[Math.max(0, active - 1)].scrollIntoView({ behavior: 'smooth', inline: 'start' }));
      next.addEventListener('click', () => track.children[Math.min(urls.length - 1, active + 1)].scrollIntoView({ behavior: 'smooth', inline: 'start' }));
      wrap.append(previous, next);
    }
    return wrap;
  }

  function reactionAction(post, card) {
    const selected = post.myReaction;
    const config = selected ? reaction[selected] : reaction.LIKE;
    const action = document.createElement('div'); action.className = 'reaction-action';
    const main = document.createElement('button'); main.type = 'button'; main.className = `action-button react-trigger${selected ? ' chosen' : ''}`;
    main.style.setProperty('--reaction-color', selected ? config.color : 'currentColor');
    main.setAttribute('aria-label', selected ? `Remove ${config.label} reaction` : 'Like this post'); main.setAttribute('aria-pressed', String(Boolean(selected)));
    if (selected) main.append(document.createTextNode(config.glyph)); else main.append(svg('heart'));
    const label = document.createElement('span'); label.className = 'action-label'; label.textContent = selected ? config.label : 'Like';
    main.append(label);
    action.append(main);
    const picker = buildReactionPicker(post, action, (type) => setReaction(post, type, card));
    const open = () => { picker.hidden = false; };
    const close = () => { picker.hidden = true; };
    let longPressFired = false;
    main.addEventListener('mouseenter', open); action.addEventListener('mouseleave', close);
    picker.addEventListener('mouseenter', open);
    main.addEventListener('focus', open); main.addEventListener('blur', (event) => { if (!action.contains(event.relatedTarget)) close(); });
    main.addEventListener('keydown', (event) => {
      const choices = [...picker.querySelectorAll('button')];
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); picker.hidden = false; choices[event.key === 'ArrowRight' ? 0 : choices.length - 1].focus(); }
    });
    let timer;
    main.addEventListener('pointerdown', (event) => { if (event.pointerType !== 'mouse') { longPressFired = false; timer = setTimeout(() => { longPressFired = true; open(); }, 450); } });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => main.addEventListener(name, () => clearTimeout(timer)));
    main.addEventListener('click', () => { if (longPressFired) { longPressFired = false; return; } setReaction(post, selected ? selected : 'LIKE', card); });
    return action;
  }

  function replyForm(post, parentId, onCreated) {
    const form = document.createElement('form'); form.className = 'reply-form';
    const input = document.createElement('input'); input.maxLength = 2000; input.required = true; input.placeholder = 'Write a reply…'; input.setAttribute('aria-label', 'Write a reply');
    const submit = document.createElement('button'); submit.type = 'submit'; submit.textContent = 'Reply';
    form.append(input, submit);
    form.addEventListener('submit', async (event) => {
      event.preventDefault(); const commentText = input.value.trim(); if (!commentText) return;
      submit.disabled = true;
      try {
        const result = await api(`/api/user/post/${encodeURIComponent(post.id)}/comment`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ comment: commentText, parentId }) });
        onCreated(result.data); input.value = ''; post.commentsCount = Number(post.commentsCount || 0) + 1;
        const count = postCardElement(post.id)?.querySelector('.view-comments');
        if (count) { count.hidden = false; count.textContent = `View all ${post.commentsCount} comments`; }
        const commentSummary = postCardElement(post.id)?.querySelector('.comment-count');
        if (commentSummary) commentSummary.textContent = String(post.commentsCount);
      } catch (error) { showToast(error.message, true); } finally { submit.disabled = false; }
    });
    return form;
  }

  function askConfirm(title, message, label = 'Delete') {
    return new Promise((resolve) => {
      confirmDialog.querySelector('h2').textContent = title; confirmDialog.querySelector('.confirm-message').textContent = message;
      const ok = confirmDialog.querySelector('.danger-button'); const cancel = confirmDialog.querySelector('.cancel-button'); ok.textContent = label;
      const done = (value) => { ok.onclick = null; cancel.onclick = null; confirmDialog.onclose = null; if (confirmDialog.open) confirmDialog.close(); resolve(value); };
      ok.onclick = () => done(true); cancel.onclick = () => done(false); confirmDialog.onclose = () => done(false);
      confirmDialog.showModal(); cancel.focus();
    });
  }

  async function deletePost(post, card) {
    if (!(await askConfirm('Delete this post?', 'Its photos, comments and reactions will be permanently deleted.'))) return;
    try {
      await api(`/api/user/post/${encodeURIComponent(post.id)}`, { method: 'DELETE' });
      allPosts = allPosts.filter((item) => item.id !== post.id); card.classList.add('removing');
      setTimeout(() => { card.remove(); if (!allPosts.length) loadFeed(1, false); }, 240); showToast('Post deleted.');
    } catch (error) { showToast(error.message, true); }
  }

  async function refreshCommentCount(post) {
    try { const result = await api(`/api/user/post/${encodeURIComponent(post.id)}`); post.commentsCount = Number(result.data?.commentsCount || 0); } catch { return; }
    const view = postCardElement(post.id)?.querySelector('.view-comments');
    if (view) { view.hidden = post.commentsCount === 0; view.textContent = `View all ${post.commentsCount} comments`; }
  }

  const isMine = (account) => Boolean(currentUser && account?.id && String(account.id).toLowerCase() === String(currentUser.id).toLowerCase());

  function openPostMenu(card, post) {
    const existing = card.querySelector('.post-popover'); document.querySelectorAll('.post-popover').forEach((p) => p.remove()); if (existing) return;
    const pop = node('div', 'post-popover'); role(pop, 'menu');
    const item = (label, action) => { const b = node('button', '', label); b.type = 'button'; role(b, 'menuitem'); b.addEventListener('click', () => { pop.remove(); action(); }); pop.append(b); };
    item('Open post', () => { location.href = `/posts/${encodeURIComponent(post.id)}`; });
    item('Copy link', async () => { try { await navigator.clipboard.writeText(new URL(`/post/${encodeURIComponent(post.id)}`, location.origin).href); showToast('Link copied.'); } catch { showToast('Could not copy the link.', true); } });
    if (isMine(post.account)) item('Edit post', () => { editing = { post, card }; const f = document.querySelector('#edit-form'); f.elements.title.value = post.title || ''; f.elements.body.value = post.body || ''; document.querySelector('#edit-error').hidden = true; editDialog.showModal(); f.elements.title.focus(); });
    if (isMine(post.account)) item('Delete post', () => deletePost(post, card));
    card.append(pop); pop.querySelector('button').focus();
    setTimeout(() => document.addEventListener('click', () => pop.remove(), { once: true }));
    pop.addEventListener('keydown', (event) => { if (event.key === 'Escape') pop.remove(); });
  }

  function postCardElement(postId) { return [...postsRoot.querySelectorAll('.post-card')].find((card) => card.dataset.postId === String(postId)); }

  function commentThread(comment, post, depth = 0) {
    const thread = document.createElement('article'); thread.className = `comment-thread${depth ? ' reply-thread' : ''}`;
    const row = document.createElement('div'); row.className = 'comment-item';
    const author = comment.account?.name || 'SocialApp member'; row.append(avatar(author, comment.account?.imageUrl, 'avatar comment-avatar'));
    const content = document.createElement('div'); content.className = 'comment-content';
    const bubble = document.createElement('div'); bubble.className = 'comment-bubble';
    const name = document.createElement('strong'); name.textContent = author;
    const text = document.createElement('p'); text.textContent = comment.comment || '';
    bubble.append(name, text); content.append(bubble);
    const footer = document.createElement('div'); footer.className = 'comment-footer';
    const reply = document.createElement('button'); reply.type = 'button'; reply.textContent = 'Reply';
    const time = document.createElement('time'); time.textContent = relativeTime(comment.createdAt);
    const view = document.createElement('button'); view.type = 'button'; view.className = 'view-replies'; view.textContent = 'View replies'; view.hidden = !comment.hasReplies;
    footer.append(reply, time, view); content.append(footer);
    if (isMine(comment.account)) {
      const edit = node('button', '', 'Edit'); edit.type = 'button'; footer.insertBefore(edit, time);
      const del = node('button', '', 'Delete'); del.type = 'button'; footer.insertBefore(del, time);
      del.addEventListener('click', async () => {
        if (!(await askConfirm('Delete this comment?', comment.hasReplies ? 'Replies to it will be deleted too.' : 'This can’t be undone.'))) return;
        try { await api(`/api/user/post/${encodeURIComponent(post.id)}/comment/${encodeURIComponent(comment.id)}`, { method: 'DELETE' }); thread.remove(); showToast('Comment deleted.'); await refreshCommentCount(post); }
        catch (error) { showToast(error.message, true); }
      });
      edit.addEventListener('click', () => {
        const input = node('input', 'edit-input'); input.value = comment.comment || ''; input.maxLength = 2000; input.setAttribute('aria-label', 'Edit comment (Enter to save, Esc to cancel)'); text.replaceWith(input); input.focus();
        input.addEventListener('keydown', async (event) => {
          if (event.key === 'Escape') { input.replaceWith(text); return; }
          if (event.key !== 'Enter') return; event.preventDefault();
          const value = input.value.trim(); if (!value) return; input.disabled = true;
          try { const result = await api(`/api/user/post/${encodeURIComponent(post.id)}/comment/${encodeURIComponent(comment.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ comment: value }) }); comment.comment = result.data?.comment || value; text.textContent = comment.comment; showToast('Comment updated.'); }
          catch (error) { showToast(error.message, true); }
          input.replaceWith(text);
        });
      });
    } row.append(content); thread.append(row);

    const replyArea = document.createElement('div'); replyArea.className = 'nested-replies'; replyArea.hidden = true; thread.append(replyArea);
    let repliesLoaded = false;
    const openReplies = async () => {
      replyArea.hidden = false;
      if (comment.hasReplies && !repliesLoaded) {
        replyArea.append(node('span', 'reply-loading', 'Loading replies…'));
        try {
          const result = await api(`/api/user/post/${encodeURIComponent(post.id)}/comment?parentId=${encodeURIComponent(comment.id)}&page=1&size=100`);
          replyArea.replaceChildren(...(result.data || []).map((item) => commentThread(item, post, depth + 1)));
          repliesLoaded = true;
        } catch (error) { replyArea.replaceChildren(node('span', 'reply-loading', error.message)); }
      }
    };
    view.addEventListener('click', () => { const opening = replyArea.hidden; if (opening) openReplies(); else replyArea.hidden = true; view.textContent = opening ? 'Hide replies' : 'View replies'; });
    reply.addEventListener('click', async () => {
      await openReplies();
      let form = replyArea.querySelector(':scope > .reply-form');
      if (!form) { form = replyForm(post, comment.id, (created) => { const newThread = commentThread(created, post, depth + 1); const firstForm = replyArea.querySelector(':scope > .reply-form'); replyArea.insertBefore(newThread, firstForm || null); repliesLoaded = true; comment.hasReplies = true; view.hidden = false; view.textContent = 'Hide replies'; }); replyArea.append(form); }
      form.hidden = false; form.querySelector('input').focus();
    });
    return thread;
  }

  function commentPanel(post) {
    const panel = document.createElement('section'); panel.className = 'comment-panel'; panel.hidden = true;
    const list = document.createElement('div'); list.className = 'comment-list'; panel.append(list);
    let loaded = false;
    let nextPage = 1; const more = node('button', 'load-more', 'Load more comments'); more.type = 'button'; more.hidden = true; panel.append(more);
    const fetchPage = async () => {
      more.disabled = true;
      try {
        const result = await api(`/api/user/post/${encodeURIComponent(post.id)}/comment?page=${nextPage}&size=20`); const items = result.data || [];
        if (nextPage === 1) list.replaceChildren(); items.forEach((comment) => list.append(commentThread(comment, post)));
        if (nextPage === 1 && !items.length) list.append(node('p', 'no-comments', 'No comments yet. Start the conversation.'));
        more.hidden = !result.meta?.hasNext; nextPage += 1; loaded = true;
      } finally { more.disabled = false; }
    };
    panel.isLoaded = () => loaded;
    panel.loadComments = async () => { if (loaded) return; list.textContent = 'Loading comments…'; await fetchPage(); };
    panel.prependComment = (comment) => { list.querySelector('.no-comments')?.remove(); list.prepend(commentThread(comment, post)); };
    more.addEventListener('click', () => fetchPage().catch((error) => showToast(error.message, true)));
    return panel;
  }

  function postCard(post, index) {
    const card = document.createElement('article'); card.className = 'post-card'; card.dataset.postId = String(post.id); card.style.animationDelay = `${Math.min(index * 35, 210)}ms`;
    const head = document.createElement('header'); head.className = 'post-header';
    const author = post.account?.name || 'SocialApp member'; head.append(avatar(author, post.account?.imageUrl));
    const identity = document.createElement('div'); identity.className = 'post-identity';
    const authorName = document.createElement('strong'); authorName.textContent = author;
    const time = document.createElement('time'); time.dateTime = post.createdAt || ''; time.textContent = relativeTime(post.createdAt) + (post.updatedAt ? ' · edited' : '');
    identity.append(authorName, time); head.append(identity);
    const menu = button('Post options', 'icon-button post-menu', 'more'); menu.addEventListener('click', (event) => { event.stopPropagation(); openPostMenu(card, post); }); head.append(menu); card.append(head);

    const copy = document.createElement('div'); copy.className = 'post-copy';
    const title = document.createElement('h2'); const titleLink = document.createElement('a'); titleLink.href = `/posts/${encodeURIComponent(post.id)}`; titleLink.textContent = post.title || ''; title.append(titleLink);
    const body = document.createElement('p'); body.className = 'post-body'; body.textContent = post.body || '';
    copy.append(title, body);
    if ((post.body || '').length > 190) {
      body.classList.add('truncated'); const more = document.createElement('button'); more.className = 'more-text'; more.type = 'button'; more.textContent = 'more';
      more.addEventListener('click', () => { body.classList.toggle('truncated'); more.textContent = body.classList.contains('truncated') ? 'more' : 'less'; }); copy.append(more);
    }
    card.append(copy);
    if (post.images?.length) card.append(makeCarousel(post.images, post, card));

    const actionBar = document.createElement('div'); actionBar.className = 'action-bar'; actionBar.append(reactionAction(post, card));
    const commentAction = button('View and add comments', 'action-button', 'comment');
    const shareAction = button('Share post', 'action-button', 'share');
    commentAction.addEventListener('click', async () => {
      const panel = card.querySelector('.comment-panel'); panel.hidden = !panel.hidden;
      if (!panel.hidden) { try { await panel.loadComments(); } catch (error) { showToast(error.message, true); } }
    });
    shareAction.addEventListener('click', async () => {
      const url = new URL(`/post/${encodeURIComponent(post.id)}`, location.origin).href;
      try { if (navigator.share) await navigator.share({ title: post.title, text: post.body, url }); else { await navigator.clipboard.writeText(url); showToast('Link copied.'); } }
      catch (error) { if (error.name !== 'AbortError') showToast('Could not share this post.', true); }
    });
    actionBar.append(commentAction, shareAction); card.append(actionBar);
    card.append(renderReactionSummary(post));
    const commentCount = Number(post.commentsCount || 0);
    const viewComments = document.createElement('button'); viewComments.className = 'view-comments'; viewComments.type = 'button'; viewComments.hidden = commentCount === 0; viewComments.textContent = `View all ${commentCount} comments`;
    viewComments.addEventListener('click', async () => { const panel = card.querySelector('.comment-panel'); panel.hidden = false; try { await panel.loadComments(); } catch (error) { showToast(error.message, true); } }); card.append(viewComments);
    const panel = commentPanel(post); card.append(panel);
    const inlineComment = document.createElement('form'); inlineComment.className = 'inline-comment';
    const commentInput = document.createElement('input'); commentInput.name = 'comment'; commentInput.placeholder = 'Add a comment…'; commentInput.setAttribute('aria-label', 'Add a comment'); commentInput.required = true;
    const postComment = document.createElement('button'); postComment.type = 'submit'; postComment.textContent = 'Post'; inlineComment.append(commentInput, postComment);
    inlineComment.addEventListener('submit', async (event) => {
      event.preventDefault(); const text = commentInput.value.trim(); if (!text) return;
      postComment.disabled = true;
      try {
        const result = await api(`/api/user/post/${encodeURIComponent(post.id)}/comment`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ comment: text }) });
        post.commentsCount = Number(post.commentsCount || 0) + 1; viewComments.hidden = false; viewComments.textContent = `View all ${post.commentsCount} comments`;
        panel.hidden = false; commentInput.value = ''; if (panel.isLoaded()) panel.prependComment(result.data); else await panel.loadComments();
      } catch (error) { showToast(error.message, true); } finally { postComment.disabled = false; }
    });
    card.append(inlineComment);
    const media = card.querySelector('.media-wrap');
    if (media) {
      let lastTap = 0;
      media.addEventListener('touchend', (event) => { const now = Date.now(); if (now - lastTap < 280) { const image = event.target.closest('img'); if (image) { setReaction(post, 'LOVE', card); const heart = document.createElement('span'); heart.className = 'double-heart'; heart.textContent = '❤️'; image.parentElement.append(heart); setTimeout(() => heart.remove(), 850); } } lastTap = now; }, { passive: true });
    }
    return card;
  }

  function renderFeed() {
    postsRoot.replaceChildren(...allPosts.map(postCard));
  }

  function skeletons() {
    feedState.hidden = true;
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < 2; i++) {
      const skeleton = document.createElement('div'); skeleton.className = 'skeleton-card';
      for (const className of ['skeleton-head', 'skeleton-line', 'skeleton-media', 'skeleton-line short']) { const part = document.createElement('div'); part.className = className; skeleton.append(part); }
      fragment.append(skeleton);
    }
    postsRoot.replaceChildren(fragment);
  }

  async function loadFeed(targetPage = 1, append = false) {
    if (loading) return;
    loading = true;
    if (!append && !allPosts.length) skeletons();
    try {
      const result = await api(`/api/user/post?page=${targetPage}&size=10`);
      const incoming = Array.isArray(result.data) ? result.data : [];
      allPosts = append ? allPosts.concat(incoming) : incoming;
      page = targetPage; hasNext = Boolean(result.meta?.hasNext);
      renderFeed();
      feedState.hidden = allPosts.length > 0;
      if (!allPosts.length) { feedState.hidden = false; feedState.innerHTML = '<div class="empty-state"><span class="empty-mark">s</span><h2>Your feed starts here</h2><p>Share a moment, or check back when your people post.</p><button type="button" class="empty-create">Create a post</button></div>'; feedState.querySelector('.empty-create').addEventListener('click', openCreate); }
      document.querySelector('#load-more').hidden = !hasNext;
    } catch (error) {
      postsRoot.replaceChildren(); feedState.hidden = false;
      feedState.innerHTML = '<div class="error-state"><h2>Couldn’t load your feed</h2><p></p><button type="button">Try again</button></div>';
      feedState.querySelector('p').textContent = error.message;
      feedState.querySelector('button').addEventListener('click', () => loadFeed(1, false));
    } finally { loading = false; }
  }

  function openCreate() { createDialog.showModal(); document.querySelector('#post-title').focus(); }
  ['#create-shortcut', '#composer-open', '#compose-button', '#right-create', '#mobile-create'].forEach((selector) => document.querySelector(selector).addEventListener('click', openCreate));
  document.querySelector('#mobile-search').addEventListener('click', () => { document.querySelector('#feed-search').focus(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  document.querySelector('#mobile-profile').addEventListener('click', () => { location.href = '/profile'; });
  document.querySelectorAll('.close-dialog').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));
  [createDialog, reactionsDialog].forEach((dialog) => dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); }));
  document.querySelector('#refresh-feed').addEventListener('click', () => { allPosts = []; loadFeed(1, false); });
  document.querySelector('#load-more').addEventListener('click', () => loadFeed(page + 1, true));
  const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting) && hasNext && !loading) loadFeed(page + 1, true); }, { rootMargin: '500px 0px' });
  observer.observe(document.querySelector('#feed-sentinel'));

  document.querySelector('#feed-search').addEventListener('input', (event) => {
    const query = event.target.value.trim().toLocaleLowerCase();
    const filtered = allPosts.filter((post) => `${post.title} ${post.body} ${post.account?.name || ''}`.toLocaleLowerCase().includes(query));
    postsRoot.replaceChildren(...filtered.map(postCard));
    feedState.hidden = filtered.length > 0;
    if (!filtered.length) { feedState.innerHTML = '<div class="empty-state"><h2>No matches</h2><p>Try another search.</p></div>'; }
  });

  function openPeople(postId, type) {
    peoplePostId = postId; peopleType = type; peoplePage = 1; peopleHasNext = false;
    reactionsDialog.showModal(); renderReactionTabs(); loadPeople(false);
  }

  function renderReactionTabs() {
    const tabs = document.querySelector('#reaction-tabs'); tabs.replaceChildren();
    const options = [null, ...types];
    options.forEach((type) => {
      const tab = document.createElement('button'); tab.type = 'button'; tab.role = 'tab'; tab.className = `reaction-tab${type === peopleType ? ' active' : ''}`;
      tab.setAttribute('aria-selected', String(type === peopleType)); tab.textContent = type ? `${reaction[type].glyph} ${reaction[type].label}` : 'All';
      tab.addEventListener('click', () => { peopleType = type; peoplePage = 1; renderReactionTabs(); loadPeople(false); }); tabs.append(tab);
    });
  }

  async function loadPeople(append) {
    const list = document.querySelector('#reaction-people'); if (!append) list.textContent = 'Loading…';
    const query = peopleType ? `&type=${peopleType}` : '';
    try {
      const result = await api(`/api/user/post/${encodeURIComponent(peoplePostId)}/reaction?page=${peoplePage}&size=20${query}`);
      const people = result.data || [];
      if (!append) list.replaceChildren();
      people.forEach((person) => {
        const row = document.createElement('div'); row.className = 'person-row'; row.append(avatar(person.name || 'Member', person.avatarUrl));
        const name = document.createElement('strong'); name.textContent = person.name || 'SocialApp member';
        const type = document.createElement('span'); type.className = `person-reaction ${person.type.toLowerCase()}`; type.textContent = reaction[person.type]?.glyph || '';
        row.append(name, type); list.append(row);
      });
      if (!append && people.length === 0) list.textContent = 'No reactions here yet.';
      peopleHasNext = Boolean(result.meta?.hasNext); document.querySelector('#reaction-more').hidden = !peopleHasNext;
    } catch (error) { list.textContent = error.message; }
  }
  document.querySelector('#reaction-more').addEventListener('click', () => { peoplePage += 1; loadPeople(true); });

  document.querySelector('#create-form').addEventListener('submit', async (event) => {
    event.preventDefault(); const form = event.currentTarget; if (!form.reportValidity()) return;
    const submit = form.querySelector('[type=submit]'); const error = document.querySelector('#create-error'); const data = new FormData();
    data.append('title', form.elements.title.value.trim()); data.append('body', form.elements.body.value.trim());
    [...form.elements.images.files].slice(0, 10).forEach((file) => data.append('images', file));
    submit.disabled = true; error.hidden = true;
    try { await api('/api/user/post', { method: 'POST', body: data }); form.reset(); createDialog.close(); allPosts = []; await loadFeed(1, false); showToast('Your post is shared.'); }
    catch (exception) { error.textContent = exception.message; error.hidden = false; }
    finally { submit.disabled = false; }
  });

  document.querySelector('#sign-out').addEventListener('click', async () => {
    try { if (refreshToken) await fetch('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) }, body: JSON.stringify({ refreshToken }) }); }
    finally { goToLogin(); }
  });

  document.querySelector('#edit-form').addEventListener('submit', async (event) => {
    event.preventDefault(); const form = event.currentTarget; if (!form.reportValidity() || !editing) return;
    const submit = form.querySelector('[type=submit]'); const error = document.querySelector('#edit-error'); submit.disabled = true; error.hidden = true;
    try {
      const result = await api(`/api/user/post/${encodeURIComponent(editing.post.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: form.elements.title.value.trim(), body: form.elements.body.value.trim() }) });
      Object.assign(editing.post, { title: result.data?.title ?? form.elements.title.value.trim(), body: result.data?.body ?? form.elements.body.value.trim() });
      editing.card.replaceWith(postCard(editing.post, 0)); editDialog.close(); showToast('Post updated.');
    } catch (exception) { error.textContent = exception.message; error.hidden = false; } finally { submit.disabled = false; }
  });
  confirmDialog.addEventListener('click', (event) => { if (event.target === confirmDialog) confirmDialog.close(); });
  editDialog.addEventListener('click', (event) => { if (event.target === editDialog) editDialog.close(); });

  async function start() {
    if (!accessToken && refreshToken) { try { await refreshSession(); } catch { goToLogin(); return; } }
    if (!accessToken || !refreshToken) { goToLogin(); return; }
    try { const result = await api('/api/user/profile/me'); updateUser(result.data); await loadFeed(); }
    catch { goToLogin(); }
  }
  start();
})();
