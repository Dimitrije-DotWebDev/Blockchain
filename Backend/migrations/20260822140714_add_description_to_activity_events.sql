-- Add migration script here
ALTER TABLE activity_events
ADD COLUMN description TEXT NOT NULL DEFAULT '';