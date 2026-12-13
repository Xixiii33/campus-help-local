const page = document.body.dataset.page;
const main = document.querySelector('#main');
const params = new URLSearchParams(location.search);
const localRole = readRole();
const account = localRole.member;
let timer;

const h = (value = '') => String(value ?? '').replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[ch]);
const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`;
const profile = (id = account) => db.profiles[id] || {};
const member = id => profile(id).name || members[id]?.name || '校园同学';
const activeRole = () => localRole;
const userList = (key, id = account) => db[key][id] || [];
const categoryFor = id => sections.find(section => section.id === id);
const postFor = id => db.posts.find(post => post.id === id);
const postHref = id => `post.html?id=${encodeURIComponent(id)}`;
const homeHref = (values = {}, fragment = 'board') => 'index.html?' + new URLSearchParams(
  Object.entries(values).filter(([, value]) => value)
).toString() + (fragment ? '#' + fragment : '');
const isPublished = post => ['open', 'solved'].includes(post.state);
const canBrowse = isPublished;
const canView = post => post && (post.author === account || account === 'admin' || canBrowse(post));
const statusNames = { open: '未解决', solved: '已解决', pending: '待审核', rejected: '未通过', removed: '已下架' };
const status = post => `<span class="status ${post.state}"><span></span>${statusNames[post.state]}</span>`;
const newId = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
const formatTime = value => new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value));
const shortDate = value => new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' }).format(new Date(value));
const heading = (title, desc = '') => `<div class="page-heading"><h1>${title}</h1>${desc ? `<p>${desc}</p>` : ''}</div>`;
const empty = (title, desc = '', link = '') => `<div class="empty">${icon('Inbox')}<h3>${title}</h3>${desc ? `<p>${desc}</p>` : ''}${link}</div>`;
const link = (url, name, type = 'button secondary', symbol = '') => `<a class="${type}" href="${h(url)}">${symbol ? icon(symbol) : ''}${name}</a>`;
const button = (action, name, type = 'button secondary', symbol = '', extra = '') => `<button type="button" class="${type}" data-action="${action}" ${extra}>${symbol ? icon(symbol) : ''}${name}</button>`;
const avatar = id => `<span class="avatar ${members[id]?.color || 'violet'}" aria-hidden="true">${h(Array.from(member(id))[0])}</span>`;
const tags = list => list.map(tag => `<span class="tag"># ${h(tag)}</span>`).join('');
const option = (value, label, current) => `<option value="${h(value)}"${value === current ? ' selected' : ''}>${h(label)}</option>`;

function showToast(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(timer);
  timer = setTimeout(() => toast.classList.remove('visible'), 3200);
}

function notify(to, type, text, post) {
  if (to) db.notes.unshift({ id: newId(), to, type, text, post, created: now(), read: false });
}

function notifyActivity(post, action) {
  if (post.author !== account) notify(post.author, 'activity', `${member(account)}${action}「${post.title}」。`, post.id);
}

async function update(message, modal = null) {
  if (await save()) {
    modal?.close();
    render();
    if (message) showToast(message);
  }
}

function renderFrame() {
  const unread = db.notes.filter(note => note.to === account && !note.read).length;
  const current = name => page === name ? ' aria-current="page"' : '';
  const query = page === 'home' ? params.get('q') || '' : '';
  document.querySelector('#header').innerHTML = `<div class="wrap nav">
    <a href="index.html" class="brand" aria-label="搭把手首页"><span class="brand-mark">${icon('Handshake')}</span><span>搭把手<small>校园互助</small></span></a>
    <nav aria-label="主导航">
      <a href="index.html"${current('home')}>${icon('House')}<span>互助广场</span></a>
      <a href="match.html"${current('match')}>${icon('Handshake')}<span>互助大厅</span></a>
      <a href="messages.html"${current('messages')}>${icon('MessagesSquare')}<span>消息</span>${unread ? `<span class="unread" aria-label="${unread} 条未读">${unread}</span>` : ''}</a>
      <a href="profile.html"${current('profile')}>${icon('CircleUserRound')}<span>个人中心</span></a>
      ${account === 'admin' ? `<a href="admin.html"${current('admin')}>${icon('ClipboardCheck')}<span>审核后台</span></a>` : ''}
    </nav>
    <div class="nav-tools">
      <form class="search compact" action="index.html#board" method="get" role="search">
        ${page === 'home' && categoryFor(params.get('category')) ? `<input type="hidden" name="category" value="${h(params.get('category'))}">` : ''}
        <button type="submit" aria-label="提交搜索">${icon('Search')}</button>
        <input type="search" name="q" value="${h(query)}" aria-label="搜索帖子" placeholder="搜索帖子">
      </form>
      <label class="role-switch">${avatar(account)}<span class="sr-only">切换演示角色</span>
        <select id="role-select" aria-label="切换演示角色">${roles.map(item => option(item.id, item.name, activeRole().id)).join('')}</select>
      </label>
    </div>
  </div>`;
  document.querySelector('#footer').innerHTML = `<div class="wrap foot"><span><strong>搭把手</strong> · 校园互助</span><span>${icon('LockKeyhole')} 数据保存在本机</span></div>`;
}

function postCard(post) {
  const section = categoryFor(post.category);
  return `<article class="post-card">
    <div class="spread"><span class="pill ${section.color}">${icon(section.icon)}${section.name}</span>${status(post)}</div>
    <h3><a href="${postHref(post.id)}">${h(post.title)}</a></h3>
    <p class="excerpt">${h(post.body)}</p>
    ${post.tags.length ? `<div class="tags">${tags(post.tags)}</div>` : ''}
    <div class="post-meta"><span class="byline">${avatar(post.author)}<span>${h(member(post.author))}</span><span class="date">${shortDate(post.created)}</span></span><span class="metrics"><span title="回复">${icon('MessageCircle')}${post.comments.length}</span><span title="点赞">${icon('Heart')}${post.likes.length}</span></span></div>
  </article>`;
}

function roleRows() {
  return roles.map(role => `<div class="role-row">
    <span class="tile-icon ${role.color}">${icon(role.icon)}</span>
    <span><strong>${role.name}</strong><small>${role.description}</small></span>
    ${account && role.id === activeRole().id ? icon('CircleCheck') : ''}
  </div>`).join('');
}

function home() {
  const current = categoryFor(params.get('category'))?.id || '';
  const query = params.get('q') || '';
  const tag = params.get('tag') || '';
  const role = activeRole().id;
  const filter = role === 'share' ? 'open' : (['open', 'solved'].includes(params.get('status')) ? params.get('status') : '');
  const published = db.posts.filter(canBrowse);
  const tagOptions = [...new Set(published.flatMap(post => post.tags))].sort();
  if (tag && !tagOptions.includes(tag)) tagOptions.push(tag);
  const hits = published.filter(post =>
    (!current || post.category === current) && (!filter || post.state === filter) &&
    (!tag || post.tags.includes(tag)) &&
    `${post.title} ${post.body} ${post.tags.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase())
  );
  hits.sort((a, b) => (account && role === 'explore' ? Number(b.state === 'solved') - Number(a.state === 'solved') : 0) ||
    b.created.localeCompare(a.created));
  const filters = [['', '全部帖子'], ['open', '未解决'], ['solved', '已解决']];
  const newPost = 'publish.html' + (current ? '?category=' + current : '');
  const [actionUrl, actionLabel, actionIcon] = {
    ask: [newPost, '发布求助', 'Plus'],
    share: ['match.html', '查看待帮助帖子', 'Heart'],
    explore: [homeHref({status: 'solved'}), '查看已解决经验', 'Compass'],
    admin: ['admin.html', '进入审核后台', 'ClipboardCheck']
  }[role];
  const recommendation = db.notes.find(note => note.to === account && note.type === 'recommendation' && !note.read && canView(postFor(note.post)));
  return `${recommendation ? `<aside class="recommend-alert"><span class="tile-icon violet">${icon('Bell')}</span><div><strong>你有一条新推荐</strong><p>${h(recommendation.text)}</p></div>${link('messages.html?tab=recommendation','查看推荐','button secondary small')}</aside>` : ''}
  <section class="hero">
    <div class="hero-copy"><span class="hero-label">${icon(activeRole().icon)} ${activeRole().name} · ${h(member(account))}</span>
      <h1>校园互助广场</h1>
      <p>${activeRole().description}。</p>
      <div class="actions">${link(actionUrl, actionLabel, 'button primary', actionIcon)}${link('#category-title', '浏览板块', 'button white', 'LayoutGrid')}</div>
    </div>
    <div class="hero-visual"><div class="hero-orbit"></div><img src="assets/campus.webp" alt="" width="900" height="600"></div>
  </section>
  <section class="categories" aria-labelledby="category-title">
    <div class="spread section-heading"><h2 id="category-title">校园板块</h2>${current ? link(homeHref({ q: query }), '查看全部', 'text-link') : ''}</div>
    <div class="category-grid">${sections.map(section => `<a class="category-card ${section.id === current ? 'selected' : ''}" href="${h(homeHref({category: section.id, q: query, status: filter}))}"${section.id === current ? ' aria-current="true"' : ''}>
      <span class="tile-icon ${section.color}">${icon(section.icon)}</span><span><strong>${section.name}</strong><small>${section.description}</small></span>
    </a>`).join('')}</div>
  </section>
  <div class="board-layout" id="board">
    <section class="feed" aria-labelledby="board-title">
      <div class="spread section-heading"><div><h2 id="board-title">${categoryFor(current)?.name || '互助广场'}</h2><p>${query ? `含「${h(query)}」的帖子` : role === 'share' ? '看看有谁需要你的经验' : '发现同学们正在聊的话题'}</p></div>
      ${button('refresh', '刷新', 'button secondary small', 'RefreshCw')}</div>
      <div class="feed-tools"><div class="segments" aria-label="帖子状态">
      ${filters.filter(([value]) => role !== 'share' || value === 'open').map(([value, name]) => `<a href="${h(homeHref({category: current, q: query, tag, status: value}))}"${value === filter ? ' aria-current="true"' : ''}>${name}</a>`).join('')}</div>
      <label class="filter">${icon('SlidersHorizontal')}<select id="filter-tag" aria-label="按标签筛选" data-category="${h(current)}" data-status="${h(filter)}">
      ${option('', '全部标签', tag)}${tagOptions.map(item => option(item, item, tag)).join('')}</select></label></div>
      ${hits.length ? `<div class="post-list">${hits.map(postCard).join('')}</div>` : empty('这里暂时没有符合条件的帖子', '可以切换板块或换个关键词。', account !== 'admin' ? link(newPost, '发起求助', 'button primary small', 'Plus') : '')}
    </section>
    <aside class="home-side"><section class="panel role-panel"><div class="spread"><h2>我的角色</h2><span class="pill violet">${activeRole().name}</span></div>
      ${roleRows()}${link('roles.html', '查看和切换角色', 'button secondary full')}</section>
      <section class="panel stat-panel"><div class="tile-icon green">${icon('CircleCheck')}</div><div><strong>${db.posts.filter(post => post.state === 'solved').length} 条求助已解决</strong><small>看看同学分享的解决办法</small></div>
      ${role === 'share' ? '' : link(homeHref({status: 'solved', category: current}), '查看', 'text-link', 'Eye')}</section>
    </aside>
  </div>`;
}

function rolePage() {
  return `${heading('切换演示角色', '每个角色看到各自的帖子、消息与操作。切换后继续在同一份本机数据上体验。')}
    <div class="role-grid">${roles.map(role => `<section class="panel role-option ${role.id === activeRole().id ? 'selected' : ''}">
    <span class="tile-icon ${role.color}">${icon(role.icon)}</span><h2>${role.name}</h2>
    <small>${h(member(role.member))}${role.id === activeRole().id ? ' · 当前角色' : ''}</small><p>${role.description}</p>
    ${button('role', '切换为' + role.name, 'button secondary', '', `data-id="${role.id}"`)}
    </section>`).join('')}</div>
    <div class="below">${link('index.html', '返回广场', 'text-link', 'ArrowLeft')}</div>`;
}

function switchRole(id) {
  const role = roles.find(item => item.id === id);
  if (!role || changing) return;
  sessionStorage.setItem(roleKey, role.id);
  const next = role.id === 'admin' ? 'admin.html' :
    page === 'admin' || page === 'roles' ? 'index.html' : location.href;
  if (next === location.href) location.reload();
  else location.href = next;
}

function postDetail() {
  const post = postFor(params.get('id'));
  if (!canView(post)) return empty('无法查看这条帖子', '帖子可能已下架，或楼主调整了可见范围。', link(homeHref(), '返回广场'));
  const section = categoryFor(post.category);
  const owner = account === post.author;
  const published = isPublished(post);
  const liked = post.likes.includes(account);
  const saved = userList('favorites').includes(post.id);
  const followed = userList('follows').includes(post.author);
  const reported = db.reports.some(report => report.by === account && report.post === post.id);
  document.title = post.title + ' · 搭把手';
  return `<div class="narrow">
    <div class="crumb">${link(homeHref({category: section.id}), section.name, 'text-link', 'ArrowLeft')}<span>帖子详情</span></div>
    <article class="panel detail">
      <div class="spread"><span class="pill ${section.color}">${icon(section.icon)}${section.name}</span>${status(post)}</div>
      <h1>${h(post.title)}</h1>
      <div class="post-meta"><span class="byline">${avatar(post.author)}<strong>${h(member(post.author))}</strong><span class="date">${formatTime(post.created)}</span></span>
      </div>
      <p class="detail-body">${h(post.body)}</p>
      <div class="tags">${tags(post.tags)}</div>
      ${owner && post.state === 'pending' ? '<p class="notice">管理员审核通过后，系统会推荐可以联系的同学，并向他们发送站内通知。</p>' : ''}
      ${post.review ? `<p class="notice">${h(post.review)}</p>` : ''}
      ${owner ? `<div class="actions detail-actions">
        ${post.state === 'open' ? button('solve', '标记已解决', 'button primary small', 'Check', `data-id="${h(post.id)}"`) : ''}
        ${post.state === 'rejected' ? link('publish.html?edit=' + encodeURIComponent(post.id), '修改并重新提交', 'button primary small', 'Pencil') : ''}
      </div>` : ''}
      ${published ? `<div class="actions detail-actions">
        ${account && !owner && post.state === 'open' && post.category === 'partner' ? postInviteButton(post, post.author, '申请做搭子') : ''}
        ${button('like', (liked ? '已赞 ' : '点赞 ') + post.likes.length, 'button secondary small', 'Heart', `data-id="${h(post.id)}" aria-pressed="${liked}"`)}
        ${button('favorite', saved ? '已收藏' : '收藏', 'button secondary small', 'Bookmark', `data-id="${h(post.id)}" aria-pressed="${saved}"`)}
        ${owner ? '' : button('follow', followed ? '已关注' : '关注楼主', 'button secondary small', 'UserRoundPlus', `data-id="${h(post.id)}" aria-pressed="${followed}"`)}
        ${owner ? '' : link('messages.html?tab=chat&peer=' + encodeURIComponent(post.author), '私信', 'button secondary small', 'Send')}
        ${owner ? '' : button('report', reported ? '已举报' : '举报', 'button subtle small', 'Flag', `data-id="${h(post.id)}"${reported ? ' disabled' : ''}`)}
      </div>` : ''}
    </article>
    ${recommendedPeople(post)}
    ${published || post.comments.length ? `<section class="panel comments"><h2>回复 <span>${post.comments.length}</span></h2>
      ${post.comments.length ? `<div class="comment-list">${post.comments.map(comment => `<article class="comment">
        ${avatar(comment.author)}<div><div class="comment-name"><strong>${h(member(comment.author))}</strong>${comment.author === post.author ? '<span class="tag">楼主</span>' : ''}${comment.created ? `<small>${formatTime(comment.created)}</small>` : ''}</div><p>${h(comment.text)}</p></div></article>`).join('')}</div>` : '<p class="muted">还没有回复，欢迎分享你的办法。</p>'}
       ${published ? `<form data-form="comment" data-id="${h(post.id)}"><label for="comment">写下你的回复</label><textarea id="comment" name="text" required maxlength="600" rows="3" placeholder="分享你的办法或补充信息"></textarea><div class="form-end"><button class="button primary" type="submit">${icon('Send')}发送回复</button></div></form>` : ''}
    </section>` : ''}
  </div>`;
}

function publish() {
  if (account === 'admin') return empty('请切换到求助者发布帖子', '', button('role','切换为求助者','button primary','LifeBuoy','data-id="ask"'));
  const edit = postFor(params.get('edit'));
  if (params.has('edit') && !(edit?.state === 'rejected' && edit.author === account)) return empty('这条帖子暂时无法编辑', '', link('profile.html', '查看我的帖子'));
  const category = edit?.category || categoryFor(params.get('category'))?.id || '';
  return `<div class="narrow">
    <div class="crumb">${link(homeHref({ category }), '返回广场', 'text-link', 'ArrowLeft')}</div>
    ${heading(edit ? '修改求助' : '发起求助', '选择求助板块并添加标签。审核通过后，系统会向合适的同学推送你的求助或找搭子帖子。')}
    <form class="panel form-panel" data-form="publish" data-id="${h(edit?.id)}">
      <label for="title">求助标题</label><input id="title" name="title" required maxlength="56" placeholder="例如：找一位期末图书馆自习搭子" value="${h(edit?.title)}">
      <label for="category">校园板块</label><select id="category" name="category" required>${option('', '请选择板块', category)}${sections.map(section => option(section.id, section.name, category)).join('')}</select>
      <label for="body">求助内容</label><textarea id="body" name="body" rows="6" required maxlength="1600" placeholder="说说遇到了什么问题，以及希望得到怎样的帮助">${h(edit?.body)}</textarea>
      <label for="tags">标签 <small>选填 · 最多 4 个，用逗号分隔</small></label><input id="tags" name="tags" maxlength="100" placeholder="例如：期末复习，图书馆" value="${h(edit?.tags.join('，'))}">
      <div class="form-end">${link('profile.html', '我的帖子') }<button type="submit" class="button primary">${icon('Send')}提交审核</button></div>
    </form></div>`;
}

function tabs(base, items, selected) {
  return `<nav class="tab-bar" aria-label="页面切换">${items.map(([value, name, symbol]) => `<a href="${base}?tab=${value}"${value === selected ? ' aria-current="page"' : ''}>${icon(symbol)}${name}</a>`).join('')}</nav>`;
}

function profilePage() {
  const items = [['posts','我的帖子','ClipboardCheck'], ['saved','收藏','Bookmark'], ['settings','设置','Settings']];
  const selected = items.find(([value]) => value === params.get('tab'))?.[0] || 'posts';
  const mine = db.posts.filter(post => post.author === account);
  const favorites = userList('favorites').map(postFor).filter(canView);
  const following = userList('follows');
  const listings = posts => `<div class="post-list">${posts.map(postCard).join('')}</div>`;
  const content = {
    posts: mine.length ? listings(mine) : empty('你还没有发布求助', '', link('publish.html', '发起求助', 'button primary small', 'Plus')),
    saved: `${favorites.length ? listings(favorites) : empty('你还没有收藏可查看的帖子', '', link(homeHref(), '浏览帖子'))}
      ${following.length ? `<section class="panel below"><h2>关注的同学</h2><div class="tags">${following.map(id => `<span class="tag">${h(member(id))}</span>`).join('')}</div></section>` : ''}`,
    settings: `<form class="panel form-panel" data-form="profile"><label for="nickname">显示昵称</label><input id="nickname" name="name" value="${h(member(account))}" required maxlength="18"><div class="form-end"><button class="button primary" type="submit">保存设置</button></div></form>`
  };
  return `<div class="narrow">${heading('个人中心')}
    <div class="panel profile-head">${avatar(account)}<div><h2>${h(member(account))}</h2><p>${icon('BadgeCheck')} ${activeRole().name} · 本地角色</p></div>
    <div class="actions">${account === 'admin' ? link('admin.html', '管理员后台', 'button primary small', 'ClipboardCheck') : link('roles.html', '切换角色', 'button secondary small', 'Compass')}
    </div></div>
    ${tabs('profile.html', items, selected)}${content[selected]}</div>`;
}

function messagesPage() {
  const items = [['chat','私信','MessagesSquare'], ['recommendation','系统推荐','Sparkles'], ['activity','互动通知','Heart'], ['status','状态提醒','Bell']];
  const selectedItem = items.find(([value]) => value === params.get('tab')) ||
    (db.notes.some(note => note.to === account && note.type === 'recommendation' && !note.read) ? items[1] : items[0]);
  const [selected, selectedLabel, selectedIcon] = selectedItem;
  const conversations = db.messages.filter(message => message.from === account || message.to === account);
  const requested = params.get('peer');
  const peers = [...new Set(conversations.slice().reverse().map(message => message.from === account ? message.to : message.from))];
  if (Object.hasOwn(members, requested) && requested !== account && !peers.includes(requested)) peers.unshift(requested);
  const peer = peers.includes(requested) ? requested : peers[0];
  const thread = conversations.filter(message => message.from === peer || message.to === peer);
  const notes = db.notes.filter(note => note.to === account && note.type === selected);
  return `<div class="narrow">${heading('消息中心')}${tabs('messages.html', items, selected)}
  ${selected === 'chat' ? (peer ? `<div class="panel chat"><nav class="chat-nav" aria-label="私信会话">
    ${peers.map(id => `<a href="messages.html?tab=chat&peer=${encodeURIComponent(id)}"${id === peer ? ' aria-current="page"' : ''}>${avatar(id)}${h(member(id))}</a>`).join('')}</nav>
    <section class="conversation"><h2>${h(member(peer))}</h2><div class="bubbles">
    ${thread.length ? thread.map(message => `<article class="bubble ${message.from === account ? 'outgoing' : ''}"><div><strong>${h(member(message.from))}</strong><time>${formatTime(message.created)}</time></div><p>${h(message.text)}</p></article>`).join('') : '<p class="muted">给同学发送第一条私信吧。</p>'}</div>
    <form class="chat-form" data-form="chat" data-id="${h(peer)}"><label class="sr-only" for="message-text">私信内容</label><textarea id="message-text" name="text" rows="2" maxlength="600" required placeholder="输入私信内容"></textarea><button class="button primary" type="submit">${icon('Send')}发送</button></form>
    </section></div>` : empty('还没有私信', '从帖子详情页可以联系楼主。', link(homeHref(), '浏览帖子'))) : notes.length ? `<section class="panel notes">
    <div class="spread"><h2>${selectedLabel}</h2>${notes.some(note => !note.read) ? button('mark-read','全部标为已读','button secondary small','Check',`data-id="${selected}"`) : ''}</div>
    ${notes.map(note => {
      const post = postFor(note.post);
      const ownerRecommendation = selected === 'recommendation' && post?.author === account;
      return `<article class="note"><span class="tile-icon ${note.read ? 'neutral' : 'violet'}">${icon(selectedIcon)}</span><div><p>${h(note.text)}</p><small>${note.read ? '' : '未读 · '}${formatTime(note.created)}</small></div>${note.connection ? link(connectionHref(note.connection), '查看连接', 'text-link') : canView(post) ? link(postHref(note.post) + (ownerRecommendation ? '#recommendations' : ''), ownerRecommendation ? '查看推荐对象' : '查看帖子', 'text-link') : ''}</article>`;
    }).join('')}
  </section>` : empty('暂无新通知')}</div>`;
}

function adminPage() {
  if (account !== 'admin') return empty('请切换到管理员', '切换后可以审核帖子和处理举报。', button('role','切换为管理员','button primary','ClipboardCheck','data-id="admin"'));
  const items = [['review','内容审核','ClipboardCheck'], ['reports','违规处理','Flag'], ['stats','数据统计','BarChart3']];
  const selected = items.find(([value]) => value === params.get('tab'))?.[0] || 'review';
  const pending = db.posts.filter(post => post.state === 'pending');
  const countBy = state => db.posts.filter(post => post.state === state).length;
  const content = {
    review: pending.length ? `<div class="post-list">${pending.map(post => `<div class="moderation">${postCard(post)}
      <div class="actions">${button('approve','通过、上架并推送','button primary small','Check',`data-id="${h(post.id)}"`)}
      ${button('reject','退回修改','button secondary small','Pencil',`data-id="${h(post.id)}"`)}</div></div>`).join('')}</div>` : empty('审核队列已清空'),
    reports: db.reports.length ? `<div class="post-list">${db.reports.map(report => {
      const post = postFor(report.post);
      return `<article class="panel"><div class="spread"><h2>${h(post?.title || '相关帖子')}</h2><span class="tag">${{pending:'待处理', dismissed:'已驳回', removed:'已下架'}[report.state]}</span></div>
      <p>${h(report.reason)}</p><p class="muted">${h(member(report.by))} · ${formatTime(report.created)}</p>
      <div class="actions">${post ? link(postHref(post.id), '查看帖子', 'button secondary small') : ''}
      ${report.state === 'pending' ? button('remove','确认违规并下架','button danger small','Flag',`data-id="${h(report.id)}"`) + button('dismiss','驳回举报','button secondary small','Check',`data-id="${h(report.id)}"`) : ''}</div></article>`;
    }).join('')}</div>` : empty('暂无举报记录'),
    stats: `<div class="stats-grid">${[['已上架', countBy('open') + countBy('solved')], ['已解决',countBy('solved')], ['待审核',pending.length], ['待处理举报',db.reports.filter(report => report.state === 'pending').length], ['已下架',countBy('removed')]].map(([name, count]) => `<div class="panel stat"><span>${name}</span><strong>${count}</strong></div>`).join('')}</div>`
  };
  return `<div class="narrow">${heading('管理员后台', '审核待发布的内容，处理举报并查看站内统计。')}${tabs('admin.html', items, selected)}${content[selected]}</div>`;
}

const pages = { home, roles: rolePage, post: postDetail, publish, profile: profilePage, messages: messagesPage, admin: adminPage, match: matchPage };

function render() {
  renderFrame();
  main.innerHTML = pages[page]();
}

function dialog(title, form, id, body, submit) {
  document.querySelector('dialog')?.remove();
  const modal = document.createElement('dialog');
  modal.setAttribute('aria-labelledby', 'dialog-heading');
  modal.innerHTML = `<form data-form="${form}" data-id="${h(id)}"><div class="spread"><h2 id="dialog-heading">${title}</h2>
    ${button('close', '<span class="sr-only">关闭</span>', 'icon-button', 'X')}</div>${body}
    <div class="form-end">${button('close', '取消')}<button type="submit" class="button primary">${submit}</button></div></form>`;
  document.body.append(modal);
  modal.addEventListener('close', () => modal.remove());
  modal.showModal();
}

async function postInteraction(action, post) {
  if (!canView(post) || !isPublished(post)) return;
  if (action === 'report') {
    if (post.author === account || db.reports.some(report => report.by === account && report.post === post.id)) return;
    dialog('举报帖子', 'report', post.id, '<label for="reason">举报原因</label><textarea id="reason" name="reason" rows="3" required maxlength="300" placeholder="描述需要管理员核实的内容"></textarea>', '提交举报');
    return;
  }
  if (action === 'follow' && post.author === account) return;
  const list = action === 'like' ? post.likes : userList(action === 'favorite' ? 'favorites' : 'follows');
  const value = action === 'follow' ? post.author : post.id;
  const index = list.indexOf(action === 'like' ? account : value);
  const verb = {like:'点赞',favorite:'收藏',follow:'关注'}[action];
  if (index >= 0) list.splice(index, 1);
  else {
    list.push(action === 'like' ? account : value);
    if (action === 'follow') notify(post.author, 'activity', `${member(account)}关注了你。`, post.id);
    else notifyActivity(post, verb + '了你的帖子');
  }
  if (action !== 'like') db[action === 'favorite' ? 'favorites' : 'follows'][account] = list;
  await update(index >= 0 ? '已取消' + verb : '已' + verb);
}

async function moderate(action, id, post) {
  if (account !== 'admin') return;
  if (action === 'reject' && post?.state === 'pending') {
    dialog('退回修改', 'reject', id, '<label for="reason">修改说明</label><textarea id="reason" name="reason" rows="3" required maxlength="300"></textarea>', '退回帖子');
  }
  if (action === 'approve' && post?.state === 'pending') {
    post.state = 'open';
    delete post.review;
    notify(post.author, 'status', `「${post.title}」已通过审核并上架。`, post.id);
    sendApprovalRecommendations(post);
    await update(post.recommendations.length ? '帖子已上架，系统推荐已发送' : '帖子已上架');
  }
  if (action === 'remove') {
    const report = db.reports.find(item => item.id === id && item.state === 'pending');
    if (report) dialog('确认下架帖子', 'remove', id, '<p>帖子下架后，楼主会在消息中心收到状态提醒。</p>', '确认下架');
  }
  if (action === 'dismiss') {
    const report = db.reports.find(item => item.id === id && item.state === 'pending');
    if (!report) return;
    report.state = 'dismissed';
    notify(report.by, 'status', '你提交的举报已处理，管理员决定保留相关帖子。', report.post);
    await update('已驳回举报');
  }
}

document.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const { action, id } = control.dataset;
  if (action === 'close') {
    control.closest('dialog')?.close();
    return;
  }
  if (action === 'role') {
    switchRole(id);
    return;
  }
  void withLocalData(async () => {
    if (action === 'refresh') {
      render();
      document.querySelector('[data-action="refresh"]')?.focus({ preventScroll: true });
      showToast('帖子列表已刷新');
      return;
    }
    if (action.startsWith('match-')) {
      await matchAction(action, id);
      return;
    }
    const post = postFor(id);
    if (['like','favorite','follow','report'].includes(action)) await postInteraction(action, post);
    if (action === 'solve' && post?.author === account && post.state === 'open') {
      post.state = 'solved';
      const involved = new Set([account, ...post.comments.map(comment => comment.author),
        ...Object.keys(db.favorites).filter(id => db.favorites[id].includes(post.id)),
        ...Object.keys(db.follows).filter(id => db.follows[id].includes(account))]);
      for (const recipient of involved) {
        notify(recipient, 'status', `「${post.title}」已标记为已解决。`, post.id);
      }
      await update('已标记为已解决');
    }
    if (action === 'mark-read') {
      db.notes.filter(note => note.to === account && note.type === id).forEach(note => { note.read = true; });
      await update('通知已标为已读');
    }
    if (['approve','reject','remove','dismiss'].includes(action)) await moderate(action, id, post);
  });
});

document.addEventListener('change', event => {
  const input = event.target;
  if (input.id === 'role-select') {
    if (changing) input.value = activeRole().id;
    else switchRole(input.value);
  }
  if (input.id === 'filter-tag') location.href = homeHref({ category: input.dataset.category, q: params.get('q'), status: input.dataset.status, tag: input.value });
});

document.addEventListener('submit', event => {
  const form = event.target;
  const { form: kind, id } = form.dataset;
  if (!kind) return;
  event.preventDefault();
  const values = new FormData(form);
  void withLocalData(() => submitForm(kind, id, form, values));
});

async function submitForm(kind, id, form, values) {
  if (kind.startsWith('match-')) {
    await matchSubmit(kind, id, form, values);
    return;
  }
  const get = name => String(values.get(name) || '').trim();
  const post = postFor(id);
  let message = '';
  if (kind === 'publish') {
    if (account === 'admin') return;
    const title = get('title');
    const body = get('body');
    const category = get('category');
    const cleanTags = [...new Set(get('tags').split(/[，,、]/).map(tag => tag.trim().replace(/^#\s*/, '').slice(0, 18)).filter(Boolean))];
    if (!title || !body || !categoryFor(category) || cleanTags.length > 4) {
      showToast('请填写标题、板块和内容，标签最多 4 个。');
      return;
    }
    if (id && !(post?.author === account && post.state === 'rejected')) return;
    const edited = { id: newId(), author: account, likes: [], comments: [], ...post,
      title, body, category, tags: cleanTags, state: 'pending', created: now() };
    delete edited.review;
    db.posts = [edited, ...db.posts.filter(item => item.id !== edited.id)];
    notify(account, 'status', `「${title}」已提交，等待管理员审核。`, edited.id);
    if (await save()) location.href = postHref(edited.id);
    return;
  } else if (kind === 'profile' && get('name')) {
    db.profiles[account] = { ...profile(), name: get('name') };
    message = '设置已保存';
  } else if (kind === 'comment' && get('text') && canView(post) && isPublished(post)) {
    post.comments.push({ author: account, text: get('text'), created: now() });
    notifyActivity(post, '回复了你的帖子');
    message = '回复已发送';
  } else if (kind === 'chat' && get('text') && Object.hasOwn(members, id) && id !== account) {
    db.messages.push({ from: account, to: id, text: get('text'), created: now() });
    message = '私信已发送';
  } else if (kind === 'report' && get('reason') && canView(post) && isPublished(post) && post.author !== account &&
    !db.reports.some(report => report.by === account && report.post === id)) {
    db.reports.unshift({ id: newId(), by: account, post: id, reason: get('reason'), state: 'pending', created: now() });
    message = '举报已提交';
  } else if (kind === 'reject' && account === 'admin' && post?.state === 'pending' && get('reason')) {
    post.state = 'rejected';
    post.review = '退回说明 · ' + get('reason');
    notify(post.author, 'status', `「${post.title}」需要修改。审核意见：${get('reason')}`, post.id);
    message = '已退回给楼主';
  } else if (kind === 'remove' && account === 'admin') {
    const report = db.reports.find(item => item.id === id && item.state === 'pending');
    const flagged = postFor(report?.post);
    if (!flagged) return;
    flagged.state = 'removed';
    flagged.review = '因举报经审核，帖子已下架。';
    const related = db.reports.filter(item => item.post === flagged.id && item.state === 'pending');
    for (const item of related) {
      item.state = 'removed';
      notify(item.by, 'status', `你举报的「${flagged.title}」已下架。`, flagged.id);
    }
    notify(flagged.author, 'status', `「${flagged.title}」因违规已下架。`, flagged.id);
    message = '违规帖子已下架';
  } else {
    showToast('请检查填写内容，或刷新查看帖子当前状态。');
    return;
  }
  await update(message, form.closest('dialog'));
}

async function startApp() {
  try {
    await readLocal();
    render();
    const fragment = decodeURIComponent(location.hash.slice(1));
    if (fragment) document.getElementById(fragment)?.scrollIntoView();
  } catch (error) {
    console.error(error);
    main.innerHTML = empty('无法读取本机数据', '请确认已运行启动搭把手，再重新打开此页面。');
  }
}

void startApp();

window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});
