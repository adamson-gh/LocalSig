-- (Dec 12, owner: "put the shorts video below the zip code search bar under the map") the daily Shorts, posted from Morty
CREATE TABLE IF NOT EXISTS daily_short (day TEXT PRIMARY KEY, published TEXT NOT NULL, url TEXT NOT NULL, video_id TEXT, title TEXT);
