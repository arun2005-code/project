const { Pool } = require('pg');

let pool = null;
let schemaInitialized = false;

const getPool = () => {
  if (pool) return pool;
  const connectionString =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    '';

  if (!connectionString) {
    const err = new Error('DATABASE_URL environment variable is not configured.');
    err.statusCode = 503;
    throw err;
  }

  pool = new Pool({
    connectionString,
    ssl: connectionString.includes('localhost') || connectionString.includes('127.0.0.1')
      ? false
      : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 25000,
    keepAlive: true,
  });

  pool.on('error', (err) => {
    console.error('Unexpected PostgreSQL pool error:', err.message);
  });

  return pool;
};

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS employees (
  id TEXT PRIMARY KEY,
  employee_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT NOT NULL,
  department TEXT NOT NULL,
  shop TEXT NOT NULL DEFAULT 'Chennai Shop (T. Nagar)',
  designation TEXT NOT NULL,
  joining_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'Active',
  base_salary INTEGER NOT NULL DEFAULT 35000,
  fine_amount INTEGER NOT NULL DEFAULT 0,
  fine_reason TEXT NOT NULL DEFAULT '',
  avatar_color TEXT NOT NULL DEFAULT '#2563EB',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'employee',
  shop TEXT NOT NULL DEFAULT '',
  employee_id TEXT REFERENCES employees(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attendances (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  login_time TEXT NOT NULL DEFAULT '',
  logout_time TEXT NOT NULL DEFAULT '',
  work_duration_minutes INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Present',
  notes TEXT NOT NULL DEFAULT '',
  marked_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(employee_id, date)
);

CREATE TABLE IF NOT EXISTS daily_work_reports (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  report_date TEXT NOT NULL,
  login_time TEXT NOT NULL DEFAULT '',
  logout_time TEXT NOT NULL DEFAULT '',
  work_description TEXT NOT NULL,
  tasks_assigned INTEGER NOT NULL DEFAULT 0,
  tasks_completed JSONB NOT NULL DEFAULT '[]'::jsonb,
  tasks_pending JSONB NOT NULL DEFAULT '[]'::jsonb,
  work_in_progress JSONB NOT NULL DEFAULT '[]'::jsonb,
  employee_remarks TEXT NOT NULL DEFAULT '',
  manager_remarks TEXT NOT NULL DEFAULT '',
  manager_reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  manager_reviewed_at TIMESTAMPTZ,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'Submitted',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(employee_id, report_date)
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  report_id TEXT REFERENCES daily_work_reports(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending',
  priority TEXT NOT NULL DEFAULT 'Medium',
  assigned_date TEXT NOT NULL,
  due_date TEXT NOT NULL DEFAULT '',
  completed_at TIMESTAMPTZ,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS employee_requests (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  shop TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'Leave Request',
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  start_date TEXT NOT NULL DEFAULT '',
  end_date TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'Medium',
  status TEXT NOT NULL DEFAULT 'Pending',
  admin_response TEXT NOT NULL DEFAULT '',
  responded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

const connectDB = async () => {
  const p = getPool();
  if (!schemaInitialized) {
    await p.query(SCHEMA_SQL);
    schemaInitialized = true;
  }
  return p;
};

const query = async (text, params = []) => {
  const p = await connectDB();
  return p.query(text, params);
};

module.exports = connectDB;
module.exports.query = query;
module.exports.getPool = getPool;
