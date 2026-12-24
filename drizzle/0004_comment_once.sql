CREATE UNIQUE INDEX IF NOT EXISTS comments_one_top_per_user_idx
  ON comments (post_id, author_id)
  WHERE parent_id IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS comments_one_reply_per_user_idx
  ON comments (post_id, author_id, parent_id)
  WHERE parent_id IS NOT NULL;
