-- (Dec 28) community outreach: HOAs and civic associations
ALTER TABLE outreach ADD COLUMN kind TEXT DEFAULT 'installer';
ALTER TABLE outreach ADD COLUMN zip TEXT;
