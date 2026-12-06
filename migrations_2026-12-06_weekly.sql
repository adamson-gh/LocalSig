-- (Dec 6, owner: "Yes") LocalSig Weekly's episodes: the week's day, the video link (and its YouTube id, if it is one), the title and
-- the script, shown as the transcript on /weekly
CREATE TABLE IF NOT EXISTS weekly_episode (day TEXT PRIMARY KEY, published TEXT NOT NULL, url TEXT NOT NULL, video_id TEXT, title TEXT, script TEXT NOT NULL);
