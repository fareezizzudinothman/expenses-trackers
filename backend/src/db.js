// DB connection pool. Credentials come from database/connection/db.env (gitignored).
const { Pool, types } = require('pg');
types.setTypeParser(1082, (v) => v); // keep DATE as 'YYYY-MM-DD' string

// All tables live in one named schema (POSTGRES_SCHEMA, default "expenses_trackers"), not in "public".
const schema = process.env.POSTGRES_SCHEMA || 'expenses_trackers';
if (!/^[a-z_][a-z0-9_]*$/.test(schema)) throw new Error('POSTGRES_SCHEMA must be lowercase letters, digits or _');

module.exports = new Pool({
  host: process.env.POSTGRES_HOST || 'postgres',
  port: Number(process.env.POSTGRES_PORT || 5432),
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
  options: `-c search_path=${schema}`,
});
module.exports.schema = schema;
