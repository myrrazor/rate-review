-- SQLite example. Each row represents one eligible checkout session.
-- occurred_at is a UTC timestamp, converted is 0 or 1 and channel has one
-- mutually exclusive value per session. Change names to match your schema.
SELECT strftime('%Y-%m', occurred_at) AS Period,
       channel AS Channel,
       SUM(converted) AS Conversions,
       COUNT(*) AS Sessions
FROM checkout_sessions
WHERE occurred_at >= '2026-09-01' AND occurred_at < '2026-12-01'
GROUP BY strftime('%Y-%m', occurred_at), channel
ORDER BY Period, Channel;
