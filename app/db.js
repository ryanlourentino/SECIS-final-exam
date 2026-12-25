const mysql = require('mysql2/promise');

module.exports = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  serverPublicKey: process.env.DB_PUBLIC_KEY,
  database: 'top500_exam',
  connectionLimit: 5
});
