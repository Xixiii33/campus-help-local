const sections = [
  { id: 'partner', name: '找搭子', description: '自习、运动、组队', icon: 'Users', color: 'violet' },
  { id: 'study', name: '学习互助', description: '课程、资料、答疑', icon: 'BookOpen', color: 'blue' },
  { id: 'market', name: '出闲置', description: '二手转让、物品交换', icon: 'Package', color: 'orange' },
  { id: 'tips', name: '种草避雷', description: '校园生活经验', icon: 'Sparkles', color: 'green' }
];

const roles = [
  { id: 'ask', member: 'lin', name: '求助者', description: '搜索已有答案，发布及管理求助', icon: 'LifeBuoy', color: 'violet' },
  { id: 'share', member: 'chen', name: '分享者', description: '查看未解决的求助，给同学支招', icon: 'Heart', color: 'orange' },
  { id: 'explore', member: 'zhou', name: '探索者', description: '优先查看已解决的帖子，收藏经验', icon: 'Compass', color: 'green' },
  { id: 'admin', member: 'admin', name: '管理员', description: '审核帖子、处理举报、查看数据', icon: 'ClipboardCheck', color: 'blue' }
];

const members = {
  lin: { name: '林小满', color: 'violet' },
  chen: { name: '陈时雨', color: 'blue' },
  admin: { name: '校园管理员', color: 'green' },
  zhou: { name: '周同学', color: 'orange' },
  yu: { name: '余同学', color: 'green' }
};

const seedPosts = [
  { id: 'study-together', author: 'lin', category: 'partner', title: '找一位期末图书馆自习搭子', tags: ['期末复习','图书馆'], state: 'open', daysAgo: 0,
    body: '最近准备期末，想找一位同学一起在图书馆三楼自习。工作日下午两点以后都可以，我们可以各自学习，结束前花十分钟互相打卡。感兴趣的同学可以留言或私信。', comments: [{ author: 'chen', text: '我周三和周五下午有空，也常去三楼。可以一起！' }], likes: ['chen', 'yu'] },
  { id: 'campus-print', author: 'chen', category: 'tips', title: '图书馆附近哪里可以自助打印？', tags: ['校园指南','图书馆'], state: 'solved', daysAgo: 1,
    body: '要打印一份课程作业，想问一下图书馆附近有没有支持自助双面打印的地方？已经解决，具体位置见下方回复。', comments: [{ author: 'lin', text: '图书馆一楼进门右侧有自助打印机。屏幕上可以选择双面，黑白打印也支持。' }], likes: ['lin','zhou','yu'] },
  { id: 'linear-algebra', author: 'zhou', category: 'study', title: '线代复习卡在特征值，有没有同学能讲一下？', tags: ['期末复习','课程答疑'], state: 'open', daysAgo: 2,
    body: '复习到矩阵相似对角化，有点弄混了特征值和特征向量的求法。希望有同学能用一道二阶矩阵的例题帮我理一遍，线上或图书馆都可以。', comments: [], likes: ['chen'] },
  { id: 'desk-lamp', author: 'yu', category: 'market', title: '出九成新护眼台灯，东区宿舍自提', tags: ['二手好物','宿舍生活'], state: 'open', daysAgo: 3,
    body: '换了新的台灯，这盏三档亮度的台灯闲置了。功能完好，可以先在东区宿舍门口验货。需要的同学可以私信约时间。', comments: [], likes: [] },
  { id: 'badminton', author: 'chen', category: 'partner', title: '周末想约一场羽毛球，适合新手', tags: ['运动','周末'], state: 'open', daysAgo: 4,
    body: '周日下午想在体育馆打一小时羽毛球，我会带球，球拍请自带。水平不限，主要是一起活动一下。', comments: [], likes: ['lin'] },
  { id: 'workshop', author: 'lin', category: 'study', title: '如何预约学校的创客空间？', tags: ['校园指南','课程答疑'], state: 'solved', daysAgo: 5,
    body: '课程模型需要用到 3D 打印，之前没去过创客空间。已经预约成功，回复里记录了预约入口。', comments: [{ author: 'chen', text: '在校园服务平台搜索「创新实践中心」，选创客空间预约。第一次去需要先完成安全培训。' }], likes: ['chen','yu'] },
  { id: 'illustration', author: 'chen', category: 'study', title: '求一位同学帮忙看课程展示排版', tags: ['课程答疑'], state: 'pending', daysAgo: 0,
    body: '我做了四页课程展示，希望找一位同学帮我看看标题层级和图文比例，时间可以约在午休。', comments: [], likes: [] }
];

const now = () => new Date().toISOString();
const dateAgo = days => new Date(Date.now() - days * 86400000).toISOString();
const createDemo = () => ({
  posts: seedPosts.map(({ daysAgo, ...post }) => ({
    ...post, created: dateAgo(daysAgo),
    comments: post.comments.map(comment => ({ ...comment, created: dateAgo(daysAgo) }))
  })),
  profiles: {},
  favorites: {},
  follows: {},
  notes: [
    { id: 'demo-note-1', to: 'lin', post: 'study-together', type: 'activity', text: '陈时雨回复了你的求助「找一位期末图书馆自习搭子」。', created: dateAgo(0), read: false },
    { id: 'demo-note-2', to: 'lin', post: 'campus-print', type: 'status', text: '「图书馆附近哪里可以自助打印？」已标记为已解决。', created: dateAgo(1), read: false }
  ],
  messages: [{ from: 'chen', to: 'lin', text: '你好，期末自习的话，周三下午在图书馆三楼见可以吗？', created: dateAgo(0) }],
  reports: [],
  matchCards: seedMatchCards(),
  connections: []
});

const roleKey = 'campus-help-local-role';
function readRole() {
  try {
    return roles.find(role => role.id === sessionStorage.getItem(roleKey)) || roles[0];
  } catch {
    return roles[0];
  }
}
