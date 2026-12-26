-- Keep missing editions in the timeline so a gap interrupts both the chart and the rank change.
SELECT le.list_id, le.year, le.month, r.`rank`, r.rmax_tflops, r.rpeak_tflops, r.total_cores,
       LAG(CAST(r.`rank` AS SIGNED)) OVER (ORDER BY le.year, le.month)
         - CAST(r.`rank` AS SIGNED) AS movement
FROM list_edition AS le
LEFT JOIN ranked_entry AS r ON r.list_id = le.list_id AND r.system_id = ?
ORDER BY le.year, le.month;
