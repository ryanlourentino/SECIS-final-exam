-- The image creates the user without database privileges. Give it read access after ETL.
GRANT SELECT ON `top500\_exam`.* TO 'explorer'@'%';
