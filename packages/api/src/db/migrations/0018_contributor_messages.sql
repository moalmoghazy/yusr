-- «رسائل المساهمين»: once a case is funded or closed, the team sends everyone who gave to it the latest
-- update, or a thank-you video (an https MP4 link), on WhatsApp (email when a donor left no number); each
-- registered donor also finds it in the app under «آخر تحديثات تبرعاتك». The log is append-only. Recipients
-- are not stored here: the dispatcher reads them from the case's gifts when it delivers.
CREATE TABLE case_contributor_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES cases (id),
  kind text NOT NULL CHECK (kind IN ('update', 'thanks_video')),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 5 AND 600),
  video_url text CHECK (video_url IS NULL OR video_url ~ '^https://\S+$'),
  recipients integer NOT NULL CHECK (recipients >= 0),
  sent_by uuid NOT NULL REFERENCES users (id),
  sent_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind <> 'thanks_video' OR video_url IS NOT NULL)
);

CREATE INDEX case_contributor_messages_case_idx ON case_contributor_messages (case_id, sent_at DESC);

CREATE TRIGGER case_contributor_messages_case_guard BEFORE INSERT ON case_contributor_messages FOR EACH ROW EXECUTE FUNCTION enforce_followup_case();
CREATE TRIGGER case_contributor_messages_append_only BEFORE UPDATE OR DELETE ON case_contributor_messages FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
