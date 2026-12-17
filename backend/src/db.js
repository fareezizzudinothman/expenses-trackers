// DB connection pool. Credentials come from database/connection/db.env (gitignored).
const { Pool, types } = require('pg');
types.setTypeParser(1082, (v) => v); // keep DATE as 'YYYY-MM-DD' string

module.exports = new Pool({
  host: process.env.POSTGRES_HOST || 'postgres',
  port: Number(process.env.POSTGRES_PORT || 5432),
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
});
