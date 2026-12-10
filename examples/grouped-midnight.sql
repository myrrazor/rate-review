WITH t(day_label, channel, events, opps) AS (VALUES ('2026-09-07', 'Direct', 665, 3500),
             ('2026-09-07', 'Organic search', 276, 2400),
             ('2026-09-07', 'Paid social', 85, 2500),
             ('2026-09-07', 'Referral', 144, 1600),
             ('2026-10-07', 'Direct', 1000, 5000),
             ('2026-10-07', 'Organic search', 300, 2500),
             ('2026-10-07', 'Paid social', 60, 1500),
             ('2026-10-07', 'Referral', 100, 1000),
             ('2026-11-07', 'Direct', 528, 2400),
             ('2026-11-07', 'Organic search', 312, 2400),
             ('2026-11-07', 'Paid social', 300, 6000),
             ('2026-11-07', 'Referral', 132, 1200))
SELECT datetime(t.day_label, 'start of month') AS "Month", t.channel AS "Channel",
       SUM(t.events) AS "Conversions", SUM(t.opps) AS "Sessions"
FROM t GROUP BY 1, 2 ORDER BY 1, 2
