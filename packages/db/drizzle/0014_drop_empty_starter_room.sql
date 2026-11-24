-- Migration 0009 made the room "rc2026" so an existing party had somewhere to move. A fresh
-- install has no party, so the room is removed when nobody owns it and nothing is in it.
DELETE FROM `rooms`
WHERE `id` = '4f055169-06e7-4393-82ab-f59f8fce9ba7'
  AND `owner_account_id` IS NULL
  AND NOT EXISTS (SELECT 1 FROM `players` WHERE `room_id` = `rooms`.`id`)
  AND NOT EXISTS (SELECT 1 FROM `teams` WHERE `room_id` = `rooms`.`id`)
  AND NOT EXISTS (SELECT 1 FROM `games` WHERE `room_id` = `rooms`.`id`)
  AND NOT EXISTS (SELECT 1 FROM `kv` WHERE `room_id` = `rooms`.`id`);
