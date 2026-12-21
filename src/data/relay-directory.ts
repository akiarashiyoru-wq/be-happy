// 2026-12-21 首批中转站目录数据。
// 来源：站长提供的《中转站上架清单（Bob 提供，2026-12-21 巡检）》《首批目录候选清单》《站点巡检报告 2026-12-21 09:29》。
// 约定：正式目录只收录已上架站点；待核实候选不进正式目录、不进大盘与指数；巡检异常只记录带时间戳事实。
export type ListedRelay = {
  code: string;
  name: string;
  domain: string;
  sourceUrl: string;
  inviteUrl: string | null;
  disclosure: string | null;
  type: string;
  verification: string;
  inspection: string;
  claims: string;
  claimsPending: boolean;
  thresholds: string;
  risks: string[];
  verifiedByOwner: boolean;
  thresholdBadge: string;
  personalPool: string;
};

export const listedRelays: ListedRelay[] = [
  {
    code: 'SOLEAPI',
    name: 'SoleAPI',
    domain: 'soleapi.com',
    sourceUrl: 'https://soleapi.com',
    inviteUrl: 'https://soleapi.com/r/s2xvbqyt',
    disclosure: '含推广关系：邀请链接由 Bob 提供。',
    type: 'LLM API 中转站（Claude/GPT/Gemini 聚合，一个 Key 通用）',
    verification: 'Bob 提供邀请链接，待实测赠额',
    inspection: '2026-12-21 注册页可达，存活。',
    claims:
      '页面/站方宣称（未实测）：Google/GitHub 授权注册送 $1，Linux DO 账号注册送 $5；回帖+加 QQ 群再送 $5；1 Credit = ¥1，支付宝/Stripe/虚拟币充值。',
    claimsPending: false,
    thresholds: '额外 $5 需加群（加群门槛）；Linux DO 注册赠额更高；签到情况待核实；充值/消费门槛待核实。',
    risks: [],
    verifiedByOwner: false,
    thresholdBadge: '',
    personalPool: '',
  },
  {
    code: 'JUXING',
    name: '飓星API',
    domain: 'token.stellaisle.com',
    sourceUrl: 'https://token.stellaisle.com',
    inviteUrl: 'https://token.stellaisle.com/sign-up?aff=C2To',
    disclosure: '含推广关系：邀请链接由 Bob 提供。',
    type: 'API 中转站 + 拼车/租号聚合（注意：含账号出租/拼车业务）',
    verification: 'Bob 提供邀请链接，待实测赠额',
    inspection: '2026-12-21 注册页可达，存活；注册页要求确认非中国大陆地区用户（地区限制提示）。',
    claims:
      '站方宣称（未实测，口径冲突）：注册送约 $5、回帖留 ID/进 QQ 群再送 $5、新用户可领 10 刀（活动口径不一）；已上线每日签到领免费额度；双十二至元旦 0.01 倍率分组限时活动（需加群开通）。',
    claimsPending: true,
    thresholds: '福利多绑 QQ 群与回帖（加群门槛）；地区确认门槛；签到是否需充值/消费待核实。',
    risks: ['含账号出租/拼车业务。', '注册页要求确认非中国大陆地区用户（地区限制提示）。'],
    verifiedByOwner: false,
    thresholdBadge: '',
    personalPool: '',
  },
  {
    code: 'KEMENG',
    name: '可萌中转站',
    domain: 'api456.me',
    sourceUrl: 'https://api456.me',
    inviteUrl: 'https://api456.me/sign-up?aff=I0yl',
    disclosure: '含推广关系：邀请链接由 Bob 提供。',
    type: 'New API 中转站（OpenAI/Anthropic 协议）',
    verification: 'Bob 提供邀请链接，待实测赠额',
    inspection:
      '2026-12-21 注册页抓取无可读文本（疑 JS 渲染/WAF），第三方导航 2026-12-20 快照显示在线；存活待人工复核。',
    claims:
      '第三方宣称（未实测，口径冲突）：注册送 $20、每日签到 $10（导航口径）；另一导航称注册 20 硬币、签到随机约 1 硬币。金额以注册后后台到账为准。',
    claimsPending: true,
    thresholds: '登录方式口径冲突（GitHub 登录 / QQ 邮箱），待核实；签到门槛待核实。',
    risks: ['注册页抓取无可读文本（疑 JS 渲染/WAF），存活待人工复核。'],
    verifiedByOwner: false,
    thresholdBadge: '',
    personalPool: '',
  },
  {
    code: 'XISHU',
    name: 'xishuapi（希数 API）',
    domain: 'www.xishuapi.com',
    sourceUrl: 'https://www.xishuapi.com',
    inviteUrl: 'https://www.xishuapi.com/register?aff=D56RQX7FNACA',
    disclosure: '含推广关系：邀请链接由 Bob 提供。',
    type: 'API 中转站（Claude/Gemini/OpenAI 协议）',
    verification: 'Bob 提供邀请链接，待实测赠额',
    inspection:
      '2026-12-21 注册页抓取无可读文本；第三方检测站 2026-12-16 仍有实测记录（中位分 96/100，Claude 思维签名通过率仅 40%，提示可能非原生 Claude）；存活待人工复核。',
    claims: '注册赠额/签到未查到公开口径，待核实。',
    claimsPending: true,
    thresholds: '全部待核实；Claude 渠道验真存疑，上架需标注风险。',
    risks: [
      'Claude 渠道验真存疑：第三方检测显示 Claude 思维签名通过率仅 40%，提示可能非原生 Claude。',
      '注册页抓取无可读文本，存活待人工复核。',
    ],
    verifiedByOwner: false,
    thresholdBadge: '',
    personalPool: '',
  },
  {
    code: 'EAZYDATA',
    name: 'EazyData API',
    domain: 'eazydata.org',
    sourceUrl: 'https://eazydata.org',
    inviteUrl: 'https://eazydata.org/sign-up?aff=tS7a',
    disclosure: '含推广关系：邀请链接由 Bob 提供。',
    type: 'API 中转站（多模型聚合，按量计费）',
    verification: 'Bob 提供邀请链接，待实测赠额',
    inspection:
      '2026-12-21 注册页抓取无可读文本；2026-12-21 第三方收录帖显示模型广场 67 个模型在架；存活待人工复核。',
    claims:
      '第三方宣称（未实测，口径冲突）：注册送 50 / 100r / 合计 $60（主钱包 $10+优享钱包 $50，优享限 DeepSeek 渠道）；无签到（用户提供）；分组倍率 default 1x、vip 0.9、svip 0.8。',
    claimsPending: true,
    thresholds: '邮箱验证+验证码；有「模型破甲提示词注入」用户反馈，隐私场景慎用，上架需标注；签到无（待核实）。',
    risks: [
      '有「模型破甲提示词注入」用户反馈，隐私场景慎用。',
      '注册页抓取无可读文本，存活待人工复核。',
    ],
    verifiedByOwner: false,
    thresholdBadge: '',
    personalPool: '',
  },
  {
    code: 'CIYUANSHEN',
    name: '词元神',
    domain: 'api.ciyuanshen.top',
    sourceUrl: 'https://api.ciyuanshen.top',
    inviteUrl: null,
    disclosure: null,
    type: '',
    verification: 'Bob 已核实（站长已核实）',
    inspection: '2026-12-21 首批目录候选清单：Bob 已核实。',
    claims: '注册 0.5 额度；签到需实际调用。',
    claimsPending: false,
    thresholds: '公开目录标注门槛收录，个人账号池排除。',
    risks: [],
    verifiedByOwner: true,
    thresholdBadge: '注册 0.5 额度 · 签到需实际调用',
    personalPool: '个人账号池排除',
  },
];

export type PendingRelay = {
  name: string;
  status: string;
  note: string;
};

// 其余候选尚未核实：只进待核实区，不进正式目录、不进大盘与指数；不展示未公开的赠额、价格与健康分。
export const pendingRelays: PendingRelay[] = [
  {
    name: 'aliyun5211.top',
    status: '待 Bob 注册核实',
    note: '官网称注册赠 $1、签到已开启，金额门槛未公开',
  },
  { name: 'zhiyunapi.cc', status: '待核实', note: '历史帖称注册赠+签到，现是否有效未核实' },
  { name: 'umiluxury.com', status: '待核实', note: '限时体验说法含糊，签到金额未公开' },
  { name: '1for.cc', status: '待核实', note: '有签到页，金额门槛未公开；条款面向非大陆用户' },
  { name: 'Ikhdev API', status: '待核实', note: '官网称有 bonus，条件未公开' },
  { name: 'AgentRouter', status: '巡检可达，未核实赠额签到', note: '种子站，待 Bob 确认是否在用' },
  { name: '橘子API', status: '巡检可达，未核实', note: '种子站，待 Bob 确认是否在用' },
  { name: '星见雅API', status: '巡检可达，未核实', note: '种子站，待 Bob 确认是否在用' },
  { name: 'COCO API', status: '巡检可达，未核实', note: '种子站，待 Bob 确认是否在用' },
];

export const inspectionFacts = {
  checkedAt: '2026-12-21 09:29',
  summary: '站点巡检报告（2026-12-21 09:29）：共 34 站，可达 30，异常 4。',
  note: '仅记录巡检时刻的连通性事实，不等于跑路，需人工复核；以下站点未进正式目录、不计入大盘与指数。',
  items: [
    {
      name: 'Yezi API',
      status: '无响应',
      latency: '452ms',
      detail: 'RemoteDisconnected: Remote end closed connection without response',
    },
    {
      name: '风绘API',
      status: '无响应',
      latency: '1164ms',
      detail: 'RemoteDisconnected: Remote end closed connection without response',
    },
    {
      name: 'Piu酱',
      status: '无响应',
      latency: '692ms',
      detail: 'RemoteDisconnected: Remote end closed connection without response',
    },
    {
      name: 'xxzl公益站',
      status: 'HTTP 521',
      latency: '1946ms',
      detail: 'HTTP 521',
    },
    {
      name: '大白饭',
      status: 'HTTP 200（标题：服务已关闭）',
      latency: '982ms',
      detail: '巡检时刻首页可访问，首页标题为「服务已关闭」',
    },
  ],
};

export const directoryNotes = {
  updatedAt: '2026-12-21',
  listedRule: '已上架站点进入跑路币大盘与老登指数计算；健康分按公开算法计算，样本不足标「样本不足」。',
  inviteDisclosure: '含推广关系：邀请链接由 Bob 提供。',
};
