/*{
  "name": "backend",
  "version": "1.0.0",
  "type": "module",
  "main": "index.js",
  "scripts": {
    "start": "nodemon index.js",
    "dev": "nodemon index.js"
  },
  "dependencies": {
    "bcrypt": "^6.0.0",
    "cookie-parser": "^1.4.7",
    "cors": "^2.8.5",
    "dotenv": "^16.6.1",
    "ejs": "^3.1.10",
    "exceljs": "^4.4.0",
    "express": "^5.1.0",
    "jsonwebtoken": "^9.0.2",
    "jspdf": "^3.0.1",
    "jspdf-autotable": "^5.0.2",
    "pg": "^8.16.3",
    "sequelize": "^6.37.7",
    "sequelize-cli": "^6.6.3"
  },
  "devDependencies": {
    "nodemon": "^3.0.2"
  }
}*/
/*{
  "name": "frontend",
  "private": true,
  "version": "0.0.0",
  "type": "module",

 "scripts": {
    "dev": "vite",
    "build": "vite build",
    "lint": "eslint .",
    "preview": "vite preview",
  },
  "dependencies": {
    "@fortawesome/fontawesome-svg-core": "^6.7.2",
    "@fortawesome/free-solid-svg-icons": "^6.7.2",
    "@fortawesome/react-fontawesome": "^0.2.2",
    "axios": "^1.9.0",
    "lodash.debounce": "^4.0.8",
    "lucide-react": "^0.511.0",
    "next": "^15.3.2",
    "react": "^19.1.0",
    "react-dom": "^19.1.0",
    "react-icons": "^5.5.0",
    "react-router-dom": "^7.6.1"
  },
  "devDependencies": {
    "@eslint/js": "^9.25.0",
    "@types/react": "^19.1.2",
    "@types/react-dom": "^19.1.2",
    "@vitejs/plugin-react": "^4.4.1",
    "autoprefixer": "^10.4.21",
    "eslint": "^9.25.0",
    "eslint-plugin-react-hooks": "^5.2.0",
    "eslint-plugin-react-refresh": "^0.4.19",
    "globals": "^16.0.0",
    "postcss": "^8.5.3",
    "tailwindcss": "^3.4.1",
    "vite": "^6.3.5"
  },
 
}
*/4



// db/setup.js (Fixed)

import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

// --- 1. DB Connection Configuration (Pool) ---
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

pool.on('connect', () => {
  console.log('✅ PostgreSQL client connected successfully.');
});

pool.on('error', (err) => {
  console.error('❌ Unexpected error on idle client:', err);
});


// --- 2. Drivers Table Schema (Logs ke liye Zaroori) ---
const createDriversTable = `
    CREATE TABLE IF NOT EXISTS drivers (
        id SERIAL PRIMARY KEY,  /* <-- FIX: Removed the extra PRIMARY */
        username VARCHAR(50) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE,
        first_name VARCHAR(100),
        last_name VARCHAR(100),
        phone VARCHAR(20),
        country VARCHAR(50),
        state VARCHAR(50),
        license_number VARCHAR(50),
        password TEXT NOT NULL,
        home_terminal TEXT,
        assigned_vehicles TEXT,
        exempt_driver BOOLEAN DEFAULT FALSE,
        hos_rules VARCHAR(50),
        cargo_type VARCHAR(50),
        restart VARCHAR(50),
        short_haul_exception BOOLEAN DEFAULT FALSE,
        allow_personal_use BOOLEAN DEFAULT FALSE,
        allow_yard_moves BOOLEAN DEFAULT FALSE,
        unlimited_trailer BOOLEAN DEFAULT FALSE,
        unlimited_shipping_docs BOOLEAN DEFAULT FALSE,
        allow_split_sleep BOOLEAN DEFAULT FALSE,
        reset_break BOOLEAN DEFAULT FALSE,
        added_by_user_id INTEGER,
        added_by_username VARCHAR(100),
        added_by_company_id INTEGER,
        added_by_company_name VARCHAR(255),
        status VARCHAR(50) DEFAULT 'Active',
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    DROP TRIGGER IF EXISTS update_drivers_updated_at ON drivers;
    CREATE TRIGGER update_drivers_updated_at 
    BEFORE UPDATE ON drivers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
`;

// --- 3. Logs and Log Events Table Schema ---
const createLogsTable = `
    -- Update function definition
    CREATE OR REPLACE FUNCTION update_updated_at_column()
    RETURNS TRIGGER AS $$
    BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
    END;
    $$ language 'plpgsql';

    -- Logs Table
    CREATE TABLE IF NOT EXISTS logs (
        id SERIAL PRIMARY KEY,
        driver_id INTEGER NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
        log_date DATE NOT NULL,
        metadata JSONB DEFAULT '{}'::jsonb,
        certified BOOLEAN DEFAULT FALSE,
        certified_at TIMESTAMPTZ,
        certified_by VARCHAR(255),
        signature TEXT,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(driver_id, log_date)
    );

    -- Log Events Table
    CREATE TABLE IF NOT EXISTS log_events (
        id SERIAL PRIMARY KEY,
        log_id INTEGER NOT NULL REFERENCES logs(id) ON DELETE CASCADE,
        status VARCHAR(50) NOT NULL,
        event_time TIMESTAMPTZ NOT NULL,
        location VARCHAR(500),
        odometer DECIMAL(10, 2),
        engine_hours DECIMAL(10, 2),
        eld_identifier VARCHAR(100),
        client_event_id VARCHAR(255) UNIQUE,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT valid_status CHECK (status IN ('OFF', 'SLEEPER', 'DRIVING', 'ON', 'YM', 'PC', 'PCD')) 
    );
    
    -- Indexes
    CREATE INDEX IF NOT EXISTS idx_logs_driver_date ON logs(driver_id, log_date DESC);
    CREATE INDEX IF NOT EXISTS idx_log_events_log_id ON log_events(log_id);
    CREATE INDEX IF NOT EXISTS idx_log_events_time ON log_events(event_time);
    CREATE INDEX IF NOT EXISTS idx_log_events_client_id ON log_events(client_event_id);


    -- Triggers for logs table
    DROP TRIGGER IF EXISTS update_logs_updated_at ON logs;
    CREATE TRIGGER update_logs_updated_at 
    BEFORE UPDATE ON logs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
`;

// --- 4. Initialization Function ---
export async function initializeDatabase() {
  console.log('Starting database initialization...');
  try {
    // 1. Update function banayein
    // Function definition ko extract karke execute karein
    const updateFunctionQuery = createLogsTable.match(/CREATE OR REPLACE FUNCTION[\s\S]*?plpgsql';/)[0];
    await pool.query(updateFunctionQuery);
    
    // 2. Drivers table banayein (logs se pehle zaroori)
    await pool.query(createDriversTable);
    
    // 3. Logs aur Log Events tables banayein
    await pool.query(createLogsTable);
    
    console.log('Database tables and triggers created/updated successfully.');
  } catch (error) {
    console.error('CRITICAL: Failed to initialize database schema:', error);
    // Yahan aapko process.exit(1) karna pad sakta hai agar database zaroori hai
  }
}

export default pool;