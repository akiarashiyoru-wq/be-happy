-- 2026-12-21 首批中转站正式目录（6 站已上架）
-- 来源：《中转站上架清单（Bob 提供，2026-12-21 巡检）》5 站 + 《首批目录候选清单》词元神（站长已核实）。
-- 只写站点登记信息；不写指数快照 / 状态事件 / 点评，健康分保持 NULL（页面显示「样本不足」）。
INSERT INTO relays(code,name,source_url,invite_url,disclosure,owner_uses,listing_status,listed_at,retired_at) VALUES
  ('SOLEAPI','SoleAPI','https://soleapi.com','https://soleapi.com/r/s2xvbqyt','含推广关系：邀请链接由 Bob 提供。',0,'listed','2026-12-21T12:00:00+08:00',NULL),
  ('JUXING','飓星API','https://token.stellaisle.com','https://token.stellaisle.com/sign-up?aff=C2To','含推广关系：邀请链接由 Bob 提供。',0,'listed','2026-12-21T12:00:00+08:00',NULL),
  ('KEMENG','可萌中转站','https://api456.me','https://api456.me/sign-up?aff=I0yl','含推广关系：邀请链接由 Bob 提供。',0,'listed','2026-12-21T12:00:00+08:00',NULL),
  ('XISHU','xishuapi（希数 API）','https://www.xishuapi.com','https://www.xishuapi.com/register?aff=D56RQX7FNACA','含推广关系：邀请链接由 Bob 提供。',0,'listed','2026-12-21T12:00:00+08:00',NULL),
  ('EAZYDATA','EazyData API','https://eazydata.org','https://eazydata.org/sign-up?aff=tS7a','含推广关系：邀请链接由 Bob 提供。',0,'listed','2026-12-21T12:00:00+08:00',NULL),
  ('CIYUANSHEN','词元神','https://api.ciyuanshen.top',NULL,NULL,0,'listed','2026-12-21T12:00:00+08:00',NULL)
ON CONFLICT(code) DO UPDATE SET
  name=excluded.name,
  source_url=excluded.source_url,
  invite_url=excluded.invite_url,
  disclosure=excluded.disclosure,
  listing_status=excluded.listing_status,
  listed_at=excluded.listed_at,
  retired_at=NULL;
