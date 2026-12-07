(() => {
  const style = document.createElement('style');
  style.textContent = `.nav-badge{margin-left:auto;display:grid;min-width:20px;height:20px;padding:0 6px;place-items:center;border-radius:10px;background:#e44864;color:#fff;font-size:11px;font-weight:700}.mobile-nav a{position:relative}.mobile-nav .nav-badge{position:absolute;top:2px;right:0}
.info-dialog{width:min(520px,calc(100vw - 26px));padding:28px;border:1px solid #8883;border-radius:24px;background:Canvas;color:CanvasText;box-shadow:0 24px 80px #0004}.info-dialog::backdrop{background:#11130f83;backdrop-filter:blur(3px)}.info-dialog h2{margin:0 0 12px;font-size:22px}.info-dialog p{margin:0 0 10px;font-size:14.5px;line-height:1.7;opacity:.85}.info-dialog small{display:block;margin-top:10px;opacity:.6}.info-dialog button{margin-top:14px;padding:11px 20px;border:0;border-radius:12px;background:#2c7a52;color:#fff;font:inherit;font-weight:700;cursor:pointer}`;
  document.head.append(style);

  const pages = {
    about: ['About SocialApp', ['SocialApp is a place to share small moments with your people — photos, thoughts and little wins.', 'Post, react, comment and keep up with what your community is up to.']],
    community: ['Community', ['Be kind, be curious and keep it respectful. Posts and comments that harass or harm others may be removed.']],
    privacy: ['Privacy Policy', ['We use the details you give us — your name, sign-in email or phone, posts, comments, reactions and photos — to run your account and show your content to the community.', 'You can update your details or delete your account any time from Settings.']],
    terms: ['Terms of Service', ['By using SocialApp you agree to use it lawfully and respectfully, and you are responsible for what you post.', 'We may remove content or accounts that break these rules.']],
  };
  const dialog = document.createElement('dialog'); dialog.className = 'info-dialog'; document.body.append(dialog);
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href="#"]'); if (!link) return;
    const key = link.textContent.trim().toLowerCase().split(' ')[0]; const page = pages[key]; if (!page) return;
    event.preventDefault(); dialog.replaceChildren();
    const title = document.createElement('h2'); title.textContent = page[0]; dialog.append(title);
    page[1].forEach((text) => { const p = document.createElement('p'); p.textContent = text; dialog.append(p); });
    const note = document.createElement('small'); note.textContent = 'Draft summary — replace with your final wording.'; dialog.append(note);
    const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Got it'; close.addEventListener('click', () => dialog.close()); dialog.append(close);
    dialog.showModal();
  });

  async function badge(retry = true) {
    const token = sessionStorage.getItem('socialapp.accessToken'); if (!token || location.pathname === '/notifications') return;
    try {
      const response = await fetch('/api/user/notification?page=1&size=30', { headers: { Authorization: `Bearer ${token}` } });
      if (response.status === 401 && retry) { setTimeout(() => badge(false), 2000); return; }
      const unread = ((await response.json()).data || []).filter((item) => !item.isRead).length; if (!unread) return;
      document.querySelectorAll('a[href="/notifications"]').forEach((link) => { if (link.querySelector('.nav-badge')) return; const b = document.createElement('span'); b.className = 'nav-badge'; b.textContent = unread > 9 ? '9+' : String(unread); b.setAttribute('aria-label', `${unread} unread`); link.append(b); });
    } catch { /* badge is optional */ }
  }
  badge();
})();
