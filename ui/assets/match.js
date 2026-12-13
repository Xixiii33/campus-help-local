const matchTopics = {
  campus: { title: '入学与校园生活', category: 'tips', icon: 'GraduationCap' },
  interest: { title: '搭子与社团活动', category: 'partner', icon: 'Users' },
  study: { title: '课程与项目协作', category: 'study', icon: 'BookOpen' },
  career: { title: '实习与升学经验', category: 'study', icon: 'Compass' },
  resources: { title: '资料与闲置流转', category: 'market', icon: 'Package' }
};
const matchModes = { online: '线上', campus: '校内见面', either: '线上或线下' };
const matchGrades = { 1: '大一', 2: '大二', 3: '大三', 4: '大四', grad: '研究生', other: '其他' };
const matchSides = { need: '我需要帮助', offer: '我能提供帮助' };
const connectionStates = {
  pending: ['等待回应', 'pending'],
  accepted: ['已连接', 'open'],
  declined: ['已婉拒', 'rejected'],
  cancelled: ['已取消', 'removed'],
  done: ['已完成', 'solved']
};

function seedMatchCards() {
  return [
    ['campus-guide','chen','offer','campus','4','campus','带你熟悉图书馆和校园打印点','可以利用午休带你走一遍图书馆，顺便介绍预约座位、借书和打印的方法。',['图书馆','新生指南']],
    ['library-help','lin','need','campus','1','campus','第一次用图书馆，想找同学带我熟悉一下','想知道怎样找书和预约座位，下课后的半小时就可以。',['图书馆','新生指南']],
    ['portfolio-help','chen','offer','career','4','online','可以帮你梳理实习作品集','我去年准备过设计实习，可以分享项目呈现和面试复盘的经验。',['作品集','实习']],
    ['model-partner','lin','need','study','1','either','想找同学一起做模型课程项目','我擅长手作，希望和会建模、排版或者也想从零开始的同学一起做。',['课程项目','建模']],
    ['club-share','lin','offer','interest','1','campus','愿意分享校园摄影路线','最近在整理校园拍摄地点清单。周日下午可以一起踩点，互相拍照。',['摄影','周末']],
    ['books-share','chen','offer','resources','4','campus','毕业前分享两本设计基础教材','有两本设计基础教材和以前做的笔记，可以到图书馆当面交接。',['教材','资源流转']]
  ].map(([id, author, side, topic, grade, mode, title, body, tags]) => ({
    id, author, side, topic, grade, mode, title, body, tags, active: true, created: dateAgo(1)
  }));
}

const matchCardFor = id => db.matchCards.find(card => card.id === id);
const connectionHref = id => 'match.html?tab=connections' + (id ? '#connection-' + encodeURIComponent(id) : '');
const matchPeer = item => item.from === account ? item.to : item.from;
const myConnections = () => db.connections.filter(item => item.from === account || item.to === account);
const matchOptions = (items, selected) => Object.entries(items).map(([key, label]) => option(key, label, selected)).join('');
const matchTopicOptions = (selected, all = '') => (all ? option('', all, selected) : '') +
  matchOptions(Object.fromEntries(Object.entries(matchTopics).map(([key, value]) => [key, value.title])), selected);
const matchSideBadge = side => `<span class="pill ${side === 'offer' ? 'green' : 'violet'}">${icon(side === 'offer' ? 'Heart' : 'LifeBuoy')}${side === 'offer' ? '可提供帮助' : '正在求助'}</span>`;

function renderOwnMatchCard(card) {
  return `<article class="panel match-card">
    <div class="spread">${matchSideBadge(card.side)}<span class="pill neutral">${h(matchTopics[card.topic].title)}</span></div>
    <h3>${h(card.title)}</h3><p class="match-body">${h(card.body)}</p>
    <div class="tags">${tags(card.tags)}</div>
    <div class="match-card-end"><span class="byline">${avatar(card.author)}${h(member(card.author))}${card.grade ? `<span class="tag">${matchGrades[card.grade]}</span>` : ''}<span>${matchModes[card.mode]}</span></span>
    <div class="actions">${button('match-edit','编辑','button secondary small','Pencil',`data-id="${h(card.id)}"`)}${button('match-toggle',card.active ? '暂停' : '重新开放','button subtle small',card.active ? 'EyeOff' : 'Eye',`data-id="${h(card.id)}"`)}</div>
    </div>${!card.active ? '<p class="match-paused">已暂停推荐</p>' : ''}
  </article>`;
}
function renderConnection(item) {
  const peer = matchPeer(item);
  const [label, style] = connectionStates[item.state];
  const controls = {
    pending: item.to === account ? [
      ['match-accept','接受连接','primary','Check'], ['match-decline','婉拒','secondary','X']
    ] : [['match-cancel','取消请求','secondary','X']],
    accepted: [['match-done','标记完成','primary','CircleCheck']]
  };
  return `<article class="panel match-card connection-card" id="connection-${h(item.id)}">
    <div class="spread"><span class="byline">${avatar(peer)}<strong>${h(member(peer))}</strong><span class="muted">${item.from === account ? '我发出' : '我收到'}</span></span><span class="status ${style}"><span></span>${label}</span></div>
    <h3>${h(item.title)}</h3><p class="match-body">${h(item.message)}</p>
    <div class="actions">
      ${['accepted','done'].includes(item.state) ? link('messages.html?tab=chat&peer=' + encodeURIComponent(peer), '私信沟通', 'button secondary small', 'Send') : ''}
      ${(controls[item.state] || []).map(([action, label, style, symbol]) => button(action, label, 'button small ' + style, symbol, `data-id="${h(item.id)}"`)).join('')}
    </div></article>`;
}

function matchPage() {
  const choices = [['discover','找需要帮助的人','Heart'],['mine','我的互助资料','ClipboardCheck'],['connections','连接进度','Handshake']];
  const tab = choices.find(([key]) => key === params.get('tab'))?.[0] || 'discover';
  const mine = db.matchCards.filter(card => card.author === account);
  const category = categoryFor(params.get('category'))?.id || '';
  const query = (params.get('q') || '').trim();
  const needs = db.posts.filter(post => post.author !== account && post.state === 'open' && canBrowse(post) &&
    (!category || post.category === category) && (!query || `${post.title} ${post.body} ${post.tags.join(' ')}`.toLowerCase().includes(query.toLowerCase())));
  const connections = myConnections();
  return `<div class="match-layout"><section>
    ${heading('互助大厅','看看同学遇到了什么困难，或有哪些活动正在找搭子。')}
    ${tabs('match.html', choices, tab)}
    ${tab === 'discover' ? `<div class="panel match-filter">
       <form class="match-search" action="match.html" method="get" role="search">
        <select name="category" aria-label="求助板块">${option('','全部板块',category)}${sections.map(item => option(item.id,item.name,category)).join('')}</select>
        <input type="search" name="q" value="${h(query)}" aria-label="搜索同学的求助" placeholder="搜索标题或标签">
        <button class="button secondary small" type="submit">${icon('Search')}筛选</button>
       </form>
     </div>
     ${needs.length ? `<div class="match-list">${needs.map(post => `<div class="moderation">${postCard(post)}
      <div class="actions">${link(postHref(post.id) + (post.category === 'partner' ? '' : '#comment'), post.category === 'partner' ? '看看搭子需求' : '去帮忙', 'button primary small', post.category === 'partner' ? 'Users' : 'Heart')}</div></div>`).join('')}</div>` :
       empty('暂时没有符合条件的求助','可以切换板块或关键词。')}` :
     tab === 'mine' ? `<div class="panel match-filter match-actions"><div><strong>登记我能帮的事</strong><p class="muted">新帖子审核通过后，系统会根据主题和相关词向你推荐合适的求助。</p></div>
          ${button('match-new','登记互助资料','button primary small','Heart','data-id="offer"')}
      </div>${mine.length ? `<div class="match-list">${mine.map(renderOwnMatchCard).join('')}</div>` :
      empty('还没有互助资料','可以登记擅长的课程、愿意分享的资源或想参加的活动。')}` :
     connections.length ? `<div class="match-list">${connections.map(renderConnection).join('')}</div>` :
     empty('还没有连接请求','可以从系统推荐发起连接，或在大厅里主动帮助别人。', link('match.html','浏览待帮助帖子'))}
  </section><aside class="match-aside">
    <section class="panel match-guide"><span class="tile-icon violet">${icon('Bell')}</span><h2>求助通过后自动推荐</h2><p>发布求助或搭子帖。管理员通过审核后，系统会同时通知楼主和符合条件的同学。</p>
      ${link('messages.html?tab=recommendation','查看系统推荐','button secondary full small')}${link('publish.html','发布求助或搭子帖','button primary full small','Plus')}</section>
  </aside></div>`;
}
function openMatchEditor(side, card) {
  dialog(card ? '编辑匹配卡片' : matchSides[side], 'match-card-save', card?.id || '', `
    <input type="hidden" name="side" value="${side}">
    <label for="match-title">标题</label><input id="match-title" name="title" required maxlength="50" value="${h(card?.title)}" placeholder="例如：想找同学带我熟悉图书馆">
    <label for="match-topic">主题</label><select id="match-topic" name="topic" required>${option('', '请选择主题', card?.topic)}${matchTopicOptions(card?.topic)}</select>
    <div class="field-pair"><div><label for="match-grade">年级 <small>选填</small></label><select id="match-grade" name="grade">${option('', '不展示', card?.grade)}${matchOptions(matchGrades, card?.grade)}</select></div>
    <div><label for="match-mode">互助方式</label><select id="match-mode" name="mode">${matchOptions(matchModes, card?.mode || 'either')}</select></div></div>
    <label for="match-body">说明</label><textarea id="match-body" name="body" rows="3" maxlength="400" required placeholder="说明你需要什么，或你能提供什么">${h(card?.body)}</textarea>
    <label for="match-tags">标签 <small>选填 · 最多 4 个，用逗号分隔</small></label><input id="match-tags" name="tags" maxlength="72" value="${h(card?.tags.join('，'))}" placeholder="例如：图书馆，新生指南">`,
  card ? '保存修改' : '发布卡片');
}

function matchNotice(to, connection, text, type = 'status') {
  db.notes.unshift({ id: newId(), to, connection: connection.id, type, text, created: now(), read: false });
}

async function matchAction(action, id) {
  const card = matchCardFor(id);
  if (action === 'match-new' && Object.hasOwn(matchSides, id)) openMatchEditor(id);
  if (action === 'match-edit' && card?.author === account) openMatchEditor(card.side, card);
  if (action === 'match-toggle' && card?.author === account) {
    card.active = !card.active;
    await update(card.active ? '已重新开放匹配' : '已暂停这张卡片');
  }
  if (action === 'match-post-invite') {
    openPostInvite(id);
    return;
  }
  const connection = myConnections().find(item => item.id === id);
  if (!connection) return;
  const allowed = {
    'match-accept': ['pending', connection.to, 'accepted','接受了你的互助连接。'],
    'match-decline': ['pending', connection.to, 'declined','婉拒了这次互助连接。'],
    'match-cancel': ['pending', connection.from, 'cancelled','取消了这次互助连接。'],
    'match-done': ['accepted', account, 'done','将这次互助标记为已完成。']
  };
  const transition = allowed[action];
  if (!transition) return;
  const [before, actor, after, note] = transition;
  if (connection.state !== before || account !== actor) return;
  connection.state = after;
  matchNotice(matchPeer(connection), connection, member(account) + note);
  await update(connectionStates[after][0]);
}

async function matchSubmit(kind, id, form, values) {
  const field = name => String(values.get(name) || '').trim();
  if (kind === 'match-card-save') {
    const prior = matchCardFor(id);
    if (id && prior?.author !== account) return;
    const side = prior?.side || field('side');
    const title = field('title');
    const body = field('body');
    const topic = field('topic');
    const mode = field('mode');
    const grade = field('grade');
    const chosenTags = [...new Set(field('tags').split(/[，,、]/).map(tag => tag.trim().replace(/^#\s*/, '').slice(0, 18)).filter(Boolean))];
    if (!title || !body || chosenTags.length > 4 || !Object.hasOwn(matchSides, side) ||
        !Object.hasOwn(matchTopics, topic) || !Object.hasOwn(matchModes, mode) || (grade && !Object.hasOwn(matchGrades, grade))) {
      showToast('请填写标题、主题和说明，标签最多 4 个。');
      return;
    }
    const card = { id: newId(), author: account, active: true, created: now(), ...prior,
      title, body, side, topic, mode, grade, tags: chosenTags };
    db.matchCards = [card, ...db.matchCards.filter(item => item.id !== card.id)];
    await update(prior ? '资料已更新' : '互助资料已登记', form.closest('dialog'));
  } else if (kind === 'match-post-save') {
    await savePostInvite(id, field('message'));
  }
}
