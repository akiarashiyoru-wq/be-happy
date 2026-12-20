PRAGMA foreign_keys = ON;
CREATE TABLE users(id TEXT PRIMARY KEY, display_name TEXT NOT NULL, avatar_url TEXT, role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin')), status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','frozen')), created_at TEXT NOT NULL);
CREATE TABLE auth_identities(provider TEXT NOT NULL, subject TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id), PRIMARY KEY(provider,subject), UNIQUE(provider,user_id));
CREATE TABLE sessions(token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT);
CREATE INDEX sessions_user_idx ON sessions(user_id,expires_at);
CREATE TABLE auth_challenges(state_hash TEXT PRIMARY KEY, verifier TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL);
CREATE TABLE content_registry(article_id TEXT PRIMARY KEY, category TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE favorites(user_id TEXT NOT NULL REFERENCES users(id), article_id TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY(user_id,article_id));
CREATE TABLE relays(code TEXT PRIMARY KEY CHECK(length(code) BETWEEN 2 AND 20 AND code=upper(code)), name TEXT NOT NULL, source_url TEXT NOT NULL, invite_url TEXT, disclosure TEXT, owner_uses INTEGER NOT NULL DEFAULT 0 CHECK(owner_uses IN (0,1)), listed_at TEXT NOT NULL, retired_at TEXT, CHECK(invite_url IS NULL OR (disclosure IS NOT NULL AND length(trim(disclosure))>0)));
CREATE TABLE relay_events(id INTEGER PRIMARY KEY, relay_code TEXT NOT NULL REFERENCES relays(code), observed_at TEXT NOT NULL, old_status TEXT, new_status TEXT NOT NULL CHECK(new_status IN ('normal','watch','alert','retired')), fact TEXT NOT NULL, evidence_url TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'owner', credibility TEXT NOT NULL DEFAULT 'verified', corrected_event_id INTEGER REFERENCES relay_events(id), created_by TEXT NOT NULL REFERENCES users(id));
CREATE INDEX relay_events_history ON relay_events(relay_code,observed_at DESC,id DESC);
CREATE TABLE verifications(id INTEGER PRIMARY KEY, relay_code TEXT NOT NULL REFERENCES relays(code), observed_at TEXT NOT NULL, fact TEXT NOT NULL, source_url TEXT NOT NULL, created_by TEXT NOT NULL REFERENCES users(id));
CREATE TABLE probe_results(id INTEGER PRIMARY KEY, relay_code TEXT NOT NULL REFERENCES relays(code), observed_at TEXT NOT NULL, success INTEGER NOT NULL CHECK(success IN (0,1)), latency_ms INTEGER CHECK(latency_ms>=0), first_token_ms INTEGER CHECK(first_token_ms>=0), method TEXT NOT NULL CHECK(method IN ('manual','automatic')), credibility TEXT NOT NULL CHECK(credibility IN ('verified','blocked','limited','uncertain')), details TEXT NOT NULL, created_by TEXT REFERENCES users(id));
CREATE TABLE reviews(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), relay_code TEXT NOT NULL REFERENCES relays(code), stability INTEGER NOT NULL CHECK(stability BETWEEN 1 AND 5), quality INTEGER NOT NULL CHECK(quality BETWEEN 1 AND 5), support INTEGER NOT NULL CHECK(support BETWEEN 1 AND 5), price INTEGER NOT NULL CHECK(price BETWEEN 1 AND 5), tags TEXT NOT NULL, summary TEXT NOT NULL CHECK(length(summary)<=240), weight REAL NOT NULL DEFAULT 1 CHECK(weight IN (0,0.25,1)), status TEXT NOT NULL DEFAULT 'visible' CHECK(status IN ('visible','hidden','pending')), created_at TEXT NOT NULL);
CREATE INDEX reviews_public ON reviews(relay_code,status,created_at DESC);
CREATE INDEX reviews_rate_limit ON reviews(user_id,relay_code,created_at DESC);
CREATE TABLE review_moderation_events(id INTEGER PRIMARY KEY,review_id TEXT NOT NULL REFERENCES reviews(id),admin_id TEXT NOT NULL REFERENCES users(id),action TEXT NOT NULL,reason TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE index_rule_versions(version INTEGER PRIMARY KEY, effective_at TEXT NOT NULL, verification_weight REAL NOT NULL, probe_weight REAL NOT NULL, review_weight REAL NOT NULL, formula TEXT NOT NULL, created_by TEXT NOT NULL REFERENCES users(id));
CREATE TABLE index_snapshots(id INTEGER PRIMARY KEY, relay_code TEXT NOT NULL REFERENCES relays(code), observed_at TEXT NOT NULL, verification_score REAL, probe_score REAL, review_score REAL, health REAL CHECK(health BETWEEN 0 AND 100), rule_version INTEGER NOT NULL REFERENCES index_rule_versions(version), sample_json TEXT NOT NULL);
CREATE INDEX index_snapshots_history ON index_snapshots(relay_code,observed_at DESC,id DESC);
CREATE TABLE markets(id TEXT PRIMARY KEY, title TEXT NOT NULL, relay_code TEXT REFERENCES relays(code), closes_at TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('open','locked','settled','cancelled','refunded')), evidence_url TEXT NOT NULL, created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL, settled_at TEXT, settled_option_id TEXT);
CREATE TABLE market_options(market_id TEXT NOT NULL REFERENCES markets(id),option_id TEXT NOT NULL,label TEXT NOT NULL,PRIMARY KEY(market_id,option_id));
CREATE INDEX markets_public ON markets(status,closes_at DESC);
CREATE TABLE point_accounts(user_id TEXT PRIMARY KEY REFERENCES users(id), balance INTEGER NOT NULL DEFAULT 300 CHECK(balance>=0), updated_at TEXT NOT NULL);
CREATE TABLE bets(id TEXT PRIMARY KEY, market_id TEXT NOT NULL REFERENCES markets(id), user_id TEXT NOT NULL REFERENCES users(id), option_id TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount IN (10,50,100)), status TEXT NOT NULL CHECK(status IN ('active','withdrawn','won','lost','refunded')), created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE UNIQUE INDEX bets_one_active_per_user ON bets(market_id,user_id) WHERE status='active';
CREATE INDEX bets_market_active ON bets(market_id,status,option_id);
CREATE TABLE point_ledger(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), amount INTEGER NOT NULL, kind TEXT NOT NULL, object_id TEXT, idempotency_key TEXT NOT NULL UNIQUE, details TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX ledger_user_history ON point_ledger(user_id,created_at DESC);
CREATE TABLE settlement_results(market_id TEXT NOT NULL REFERENCES markets(id), user_id TEXT NOT NULL REFERENCES users(id), bet_id TEXT REFERENCES bets(id), amount INTEGER NOT NULL, reason TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY(market_id,user_id,reason));
CREATE TABLE poll_votes(market_id TEXT NOT NULL REFERENCES markets(id), user_id TEXT NOT NULL REFERENCES users(id), choice TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY(market_id,user_id));
CREATE TABLE admin_audit_log(id INTEGER PRIMARY KEY, admin_id TEXT NOT NULL REFERENCES users(id), action TEXT NOT NULL, object_type TEXT NOT NULL, object_id TEXT NOT NULL, before_json TEXT, after_json TEXT, reason TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE cron_runs(idempotency_key TEXT PRIMARY KEY, job TEXT NOT NULL, observed_at TEXT NOT NULL, status TEXT NOT NULL, details TEXT NOT NULL);

CREATE TRIGGER bets_guard_before_insert BEFORE INSERT ON bets
BEGIN
  SELECT CASE WHEN NEW.status <> 'active' THEN RAISE(ABORT,'invalid_initial_bet_status') END;
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM markets m WHERE m.id=NEW.market_id AND m.status='open' AND m.closes_at>NEW.created_at) THEN RAISE(ABORT,'market_closed') END;
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM market_options o WHERE o.market_id=NEW.market_id AND o.option_id=NEW.option_id) THEN RAISE(ABORT,'invalid_market_option') END;
  SELECT CASE WHEN COALESCE((SELECT balance FROM point_accounts WHERE user_id=NEW.user_id),0)<NEW.amount THEN RAISE(ABORT,'insufficient_points') END;
END;
CREATE TRIGGER bets_after_insert_debit AFTER INSERT ON bets
BEGIN
  UPDATE point_accounts SET balance=balance-NEW.amount,updated_at=NEW.created_at WHERE user_id=NEW.user_id;
  INSERT INTO point_ledger(id,user_id,amount,kind,object_id,idempotency_key,details,created_at) VALUES('bet:'||NEW.id,NEW.user_id,-NEW.amount,'bet',NEW.id,'bet:'||NEW.id,'{"marketId":"'||NEW.market_id||'"}',NEW.created_at);
END;
CREATE TRIGGER bets_guard_before_update BEFORE UPDATE ON bets
BEGIN
  SELECT CASE WHEN NEW.user_id<>OLD.user_id OR NEW.market_id<>OLD.market_id OR NEW.option_id<>OLD.option_id OR NEW.amount<>OLD.amount THEN RAISE(ABORT,'bet_terms_immutable') END;
  SELECT CASE WHEN OLD.status<>'active' THEN RAISE(ABORT,'bet_not_active') END;
  SELECT CASE WHEN NEW.status='withdrawn' AND NOT EXISTS (SELECT 1 FROM markets m WHERE m.id=OLD.market_id AND m.status='open' AND m.closes_at>NEW.updated_at) THEN RAISE(ABORT,'market_closed') END;
  SELECT CASE WHEN NEW.status IN ('won','lost','refunded') AND NOT EXISTS (SELECT 1 FROM markets m WHERE m.id=OLD.market_id AND m.status IN ('settled','refunded')) THEN RAISE(ABORT,'market_not_settled') END;
  SELECT CASE WHEN NEW.status NOT IN ('withdrawn','won','lost','refunded') THEN RAISE(ABORT,'invalid_bet_transition') END;
END;
CREATE TRIGGER bets_after_withdraw AFTER UPDATE OF status ON bets WHEN NEW.status='withdrawn'
BEGIN
  UPDATE point_accounts SET balance=balance+NEW.amount,updated_at=NEW.updated_at WHERE user_id=NEW.user_id;
  INSERT INTO point_ledger(id,user_id,amount,kind,object_id,idempotency_key,details,created_at) VALUES('withdraw:'||NEW.id,NEW.user_id,NEW.amount,'bet_withdrawal',NEW.id,'withdraw:'||NEW.id,'{"marketId":"'||NEW.market_id||'"}',NEW.updated_at);
END;
CREATE TRIGGER bets_after_settlement AFTER UPDATE OF status ON bets WHEN NEW.status IN ('won','refunded')
BEGIN
  UPDATE point_accounts SET balance=balance+COALESCE((SELECT amount FROM settlement_results WHERE market_id=NEW.market_id AND user_id=NEW.user_id AND bet_id=NEW.id AND reason=NEW.status),0),updated_at=NEW.updated_at WHERE user_id=NEW.user_id;
  INSERT INTO point_ledger(id,user_id,amount,kind,object_id,idempotency_key,details,created_at)
  SELECT 'settlement:'||NEW.id,NEW.user_id,s.amount,CASE WHEN NEW.status='won' THEN 'bet_win' ELSE 'bet_refund' END,NEW.id,'settlement:'||NEW.id,'{"marketId":"'||NEW.market_id||'"}',NEW.updated_at FROM settlement_results s WHERE s.market_id=NEW.market_id AND s.user_id=NEW.user_id AND s.bet_id=NEW.id AND s.reason=NEW.status AND s.amount>0;
END;
CREATE TRIGGER review_rate_limit BEFORE INSERT ON reviews
WHEN EXISTS (SELECT 1 FROM reviews r WHERE r.user_id=NEW.user_id AND r.relay_code=NEW.relay_code AND r.created_at>strftime('%Y-%m-%dT%H:%M:%fZ',NEW.created_at,'-7 days'))
BEGIN SELECT RAISE(ABORT,'review_rate_limit'); END;

CREATE TRIGGER poll_vote_guard BEFORE INSERT ON poll_votes
BEGIN
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM markets m WHERE m.id=NEW.market_id AND m.status='open' AND m.closes_at>NEW.created_at) THEN RAISE(ABORT,'poll_closed') END;
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM market_options o WHERE o.market_id=NEW.market_id AND o.option_id=NEW.choice) THEN RAISE(ABORT,'invalid_poll_choice') END;
END;

