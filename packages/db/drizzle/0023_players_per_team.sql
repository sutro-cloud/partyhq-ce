ALTER TABLE `games` ADD `players_per_team` text;--> statement-breakpoint
-- A game whose host already picked its players suggests that many per team: the most any team sends.
UPDATE `games` SET `players_per_team` = (
	SELECT CAST(MAX(`n`) AS TEXT) FROM (
		SELECT COUNT(*) AS `n` FROM json_each(`games`.`participants`) AS `j`
		JOIN `players` AS `p` ON `p`.`id` = `j`.`value`
		WHERE `p`.`team_id` IS NOT NULL
		GROUP BY `p`.`team_id`
	)
) WHERE `participants` IS NOT NULL;
