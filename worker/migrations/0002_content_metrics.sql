CREATE TABLE article_metrics (
  article_id TEXT PRIMARY KEY,
  views INTEGER NOT NULL DEFAULT 0 CHECK (views >= 0),
  updated_at TEXT NOT NULL
);

CREATE TABLE article_views (
  article_id TEXT NOT NULL,
  view_date TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (article_id, view_date, visitor_hash)
);

CREATE INDEX article_views_by_date ON article_views(view_date, article_id);

CREATE TRIGGER article_views_metrics_after_insert
AFTER INSERT ON article_views
BEGIN
  INSERT INTO article_metrics(article_id, views, updated_at)
  VALUES (NEW.article_id, 1, NEW.created_at)
  ON CONFLICT(article_id) DO UPDATE SET
    views = views + 1,
    updated_at = excluded.updated_at;
END;

CREATE TABLE article_pins (
  article_id TEXT PRIMARY KEY,
  pinned_at TEXT NOT NULL,
  pinned_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);
