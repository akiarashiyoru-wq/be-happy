export const categories = {
  deals: '羊毛', news: '快报', cloud: '云主机', llm: 'LLM 额度', guides: '教程', pitfalls: '避坑',
} as const;
export type Category = keyof typeof categories;
export const categoryKeys = Object.keys(categories) as Category[];
export const relayWarning = '中转站随时可能跑路或降智，只充小额、随充随用，余额别囤，建议单站余额不超过一周用量';
export const marketNotice = '跑路币不上链、不是虚拟货币，不可交易、不可提现，只是站内健康指数。竞猜积分无现金价值，不能充值购买，也不能兑换现金。';
export const formatDate = (date: Date | string) => {
  const value = new Date(date);
  const dateOnly = typeof date === 'string' ? /^\d{4}-\d{2}-\d{2}$/.test(date) : value.getUTCHours() === 0 && value.getUTCMinutes() === 0 && value.getUTCSeconds() === 0 && value.getUTCMilliseconds() === 0;
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', dateStyle: 'medium', ...(dateOnly ? {} : { timeStyle: 'short' }),
  }).format(value);
};
