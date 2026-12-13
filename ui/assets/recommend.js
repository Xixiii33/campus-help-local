const helperPreferences = [
  { author: 'chen', category: 'tips', grade: '4', mode: 'campus', title: '熟悉校园生活和图书馆服务', tags: ['图书馆','打印','新生','办事','宿舍'] },
  { author: 'chen', category: 'study', grade: '4', mode: 'either', title: '可以协助课程复习和课程展示', tags: ['线代','线性代数','矩阵','特征值','课程项目','期末','排版','设计','复习'] },
  { author: 'chen', category: 'partner', grade: '4', mode: 'campus', title: '有空一起自习、跑步或打羽毛球', tags: ['自习','图书馆','羽毛球','跑步','运动','周末','期末'] },
  { author: 'chen', category: 'market', grade: '4', mode: 'campus', title: '愿意在校内流转教材或二手物品', tags: ['教材','二手','闲置','资源流转','教材转让'] },
  { author: 'lin', category: 'tips', grade: '1', mode: 'campus', title: '可以分享图书馆、打印及校园摄影经验', tags: ['图书馆','打印','校园指南','摄影'] },
  { author: 'lin', category: 'study', grade: '1', mode: 'either', title: '可以分享建模资料，协助做课程模型', tags: ['建模','模型','课程项目','设计','3D 打印'] },
  { author: 'lin', category: 'partner', grade: '1', mode: 'campus', title: '愿意约图书馆自习或校园摄影', tags: ['自习','摄影','周末','组队','图书馆'] },
  { author: 'lin', category: 'market', grade: '1', mode: 'campus', title: '愿意交换教材和课程用品', tags: ['教材','二手','课程用品','闲置'] }
];

function recommendFor(post) {
  const text = [post.title, post.body, ...post.tags].join(' ').toLowerCase();
  const fromCards = db.matchCards.filter(card => card.active && (card.side === 'offer' || (post.category === 'partner' && card.topic === 'interest')))
    .map(card => ({ ...card, category: matchTopics[card.topic].category }));
  const candidates = [...helperPreferences, ...fromCards]
    .filter(item => item.author !== post.author && item.author !== 'admin' && item.category === post.category)
    .map(item => {
      const tags = item.tags.filter(tag => text.includes(tag.toLowerCase()));
      return { author: item.author, grade: item.grade, mode: item.mode, title: item.title, tags, score: tags.length };
    })
    .filter(item => item.score > 0)
    .sort((a,b) => b.score - a.score);
  return candidates.filter((item,index) => candidates.findIndex(other => other.author === item.author) === index).slice(0,3);
}

function sendApprovalRecommendations(post) {
  post.recommendations = recommendFor(post);
  if (!post.recommendations.length) {
    notify(post.author, 'recommendation', `「${post.title}」已上架，暂时没有符合条件的同学。其他同学仍可在互助大厅看到你的帖子。`, post.id);
    return;
  }
  const partner = post.category === 'partner';
  notify(post.author, 'recommendation', `「${post.title}」已上架。系统推荐了 ${post.recommendations.length} 位${partner ? '潜在搭子' : '可以询问的同学'}。`, post.id);
  for (const candidate of post.recommendations) {
    const reasons = candidate.tags.length ? `，与「${candidate.tags.join('、')}」相关` : '';
    notify(candidate.author, 'recommendation', `有同学发布了「${post.title}」${reasons}。${partner ? '感兴趣的话，可以联系对方做搭子。' : '如果你能帮忙，可以打开帖子回复。'}`, post.id);
  }
}

function postConnection(post, peer) {
  return myConnections().find(item => item.post === post.id && matchPeer(item) === peer);
}

function postInviteButton(post, peer, label) {
  const existing = postConnection(post, peer);
  return existing ? link(connectionHref(existing.id), '查看连接', 'button secondary small', 'Handshake') :
    button('match-post-invite', label, 'button primary small', 'Handshake', `data-id="${h(post.id + '~' + peer)}"`);
}

function recommendedPeople(post) {
  if (account !== post.author || !isPublished(post) || !Array.isArray(post.recommendations)) return '';
  const partner = post.category === 'partner';
  return `<section id="recommendations" class="panel recommendation-panel">
    <div class="spread"><h2>${partner ? '你可以与之成为搭子的人' : '你可以询问的人'}</h2><span class="pill violet">${icon('Sparkles')}系统推荐</span></div>
    ${post.recommendations.length ? `<p class="muted">帖子通过审核后，系统也向这些同学发送了站内通知。</p>
    ${post.recommendations.map(person => `<article class="recommend-person">
      ${avatar(person.author)}<div><strong>${h(member(person.author))}</strong> ${person.grade ? `<span class="tag">${matchGrades[person.grade]}</span>` : ''}
      <p>${h(person.title)}</p><small>相关词 · ${h(person.tags.join('、'))}${person.mode ? ' · ' + matchModes[person.mode] : ''}</small></div>
      ${post.state === 'open' ? postInviteButton(post, person.author, partner ? '邀请做搭子' : '发起询问') : ''}
    </article>`).join('')}` : '<p class="muted">暂时没有相符的同学，帖子已在互助大厅公开。</p>'}
  </section>`;
}

function inviteFromPost(id) {
  const [postId, peer] = id.split('~');
  const post = postFor(postId);
  if (!canView(post) || post.state !== 'open' || postConnection(post, peer) || account === peer) return;
  const ownerEligible = account === post.author && post.recommendations?.some(person => person.author === peer);
  const partnerEligible = account !== post.author && peer === post.author && post.category === 'partner';
  if (!(ownerEligible || partnerEligible)) return;
  return { post, peer };
}

function openPostInvite(id) {
  const available = inviteFromPost(id);
  if (!available) return;
  const { post, peer } = available;
  const partner = post.category === 'partner';
  dialog(partner ? '邀请做搭子' : '发起询问', 'match-post-save', id,
    `<p>发给 ${h(member(peer))} · ${h(post.title)}</p><label for="match-message">给对方留言</label>
    <textarea id="match-message" name="message" rows="3" maxlength="250" required placeholder="${partner ? '介绍一下想一起做的事和方便的时间' : '介绍一下你遇到的问题'}"></textarea>`, '发送连接请求');
}

async function savePostInvite(id, message) {
  const available = inviteFromPost(id);
  if (!available || !message) {
    showToast('请填写留言，并确认帖子仍在招募。');
    return;
  }
  const { post, peer } = available;
  const item = { id: newId(), post: post.id, from: account, to: peer, title: post.title, message, state: 'pending', created: now() };
  db.connections.unshift(item);
  matchNotice(peer, item, `${member(account)}就「${post.title}」发来了连接请求。`, 'activity');
  if (await save()) location.href = connectionHref(item.id);
}
