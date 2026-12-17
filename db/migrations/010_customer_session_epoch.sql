-- Every session a customer holds carries the epoch it was signed in at.
--
-- A password reset has to end the sessions that were opened with the old
-- password, or a stolen session survives the very act meant to shut it out. The
-- session store may be Postgres or Redis, so this cannot be done by deleting
-- rows in one table: the account itself carries a number, a session carries the
-- number it was signed in with, and a session whose number is stale is refused
-- and dropped on its next request.

ALTER TABLE customers ADD COLUMN session_epoch INTEGER NOT NULL DEFAULT 0;
