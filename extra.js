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






//addcompany
import React, { useState } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import Navbar from '../../../modules/Navbar';
import Sidebar from '../../../modules/Sidebar';
import { useRef } from 'react';

const AddDevice = () => {
    const { id } = useParams();

  const formRef = useRef();
  const [deviceData, setDeviceData] = useState({
    serialNumber: '',
    type: '',
    mac: '',
    version: '',
    model: '',
    status: '',
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setDeviceData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const response = await fetch('http://localhost:5000/api/device/addDevice', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(deviceData),
      });

      const result = await response.json();
      console.log(result);
      if (!response.ok) throw new Error(result.message || "Failed to add device");

      alert("Device added successfully");

      
      formRef.current.reset();
      
      setDeviceData({
        serialNumber: '',
        type: '',
        mac: '',
        version: '',
        model: '',
        status: '',
      });

    } catch (err) {
      console.error("Add device error:", err.message);
      alert(`❌ ${err.message}`);
    }
  };


  return (
    <div className="min-h-screen bg-gray-50">
        <Navbar/>
        <Sidebar/>
      {/* Navigation */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex justify-between items-center">
          <h1 className="text-lg font-medium text-gray-900">Add Device</h1>
          <nav className="text-sm">
            <span className="text-blue-600 hover:text-blue-800 cursor-pointer">Home</span>
            <span className="text-gray-500 mx-2">/</span>
            <span className="text-gray-700">Add Device</span>
          </nav>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          {/* Form Header */}
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-gray-400 rounded-full flex items-center justify-center text-white text-sm font-medium mr-3">
                1
              </div>
              <h2 className="text-lg font-medium text-gray-700">Add Device</h2>
            </div>
          </div>

          {/* Form Content */}
          <form ref={formRef} onSubmit={handleSubmit} className="p-6 space-y-6">
            {/* Serial Number */}
            <div>
              <label htmlFor="serialNumber" className="block text-sm font-medium text-gray-700 mb-2">
                Serial Number
              </label>
              <input
                type="text"
                id="serialNumber"
                name="serialNumber"
                value={setDeviceData.serialNumber}
                onChange={handleInputChange}
                placeholder="Device Serial Number"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Device Type */}
            <div>
              <label htmlFor="deviceType" className="block text-sm font-medium text-gray-700 mb-2">
                Device Type
              </label>
              <input
                type="text"
                id="deviceType"
                name="deviceType"
                value={setDeviceData.deviceType}
                onChange={handleInputChange}
                placeholder="Device Device Type"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Device Mac */}
            <div>
              <label htmlFor="deviceMac" className="block text-sm font-medium text-gray-700 mb-2">
                Device Mac
              </label>
              <input
                type="text"
                id="deviceMac"
                name="deviceMac"
                value={setDeviceData.deviceMac}
                onChange={handleInputChange}
                placeholder="Device Mac"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Device Version */}
            <div>
              <label htmlFor="deviceVersion" className="block text-sm font-medium text-gray-700 mb-2">
                Device Version
              </label>
              <input
                type="text"
                id="deviceVersion"
                name="deviceVersion"
                value={setDeviceData.deviceVersion}
                onChange={handleInputChange}
                placeholder="Device Version"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Device Model */}
            <div>
              <label htmlFor="deviceModel" className="block text-sm font-medium text-gray-700 mb-2">
                Device Model
              </label>
              <input
                type="text"
                id="deviceModel"
                name="deviceModel"
                value={setDeviceData.deviceModel}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Status */}
            <div>
              <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-2">
                Status
              </label>
              <select
                id="status"
                name="status"
                value={setDeviceData.status}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-400"
              >
                <option value="">Select</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            {/* Submit Button */}
            <div className="pt-4">
              <button
                type="submit"
                className="bg-blue-600 text-white px-6 py-2 rounded-md font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
              >
                Submit
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AddDevice;*/







import React, { useState } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import Navbar from '../../../modules/Navbar';
import Sidebar from '../../../modules/Sidebar';
import { useRef } from 'react';

const AddDevice = () => {
    const { id } = useParams();

  const formRef = useRef();
  const [deviceData, setDeviceData] = useState({
    serialNumber: '',
    type: '',
    mac: '',
    version: '',
    model: '',
    status: '',
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setDeviceData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const response = await fetch('http://localhost:5000/api/device/addDevice', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(deviceData),
      });

      const result = await response.json();
      console.log(result);
      if (!response.ok) throw new Error(result.message || "Failed to add device");

      alert("Device added successfully");

      
      formRef.current.reset();
      
      setDeviceData({
        serialNumber: '',
        type: '',
        mac: '',
        version: '',
        model: '',
        status: '',
      });

    } catch (err) {
      console.error("Add device error:", err.message);
      alert(`❌ ${err.message}`);
    }
  };


  return (
    <div className="min-h-screen bg-gray-50">
        <Navbar/>
        <Sidebar/>
      {/* Navigation */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex justify-between items-center">
          <h1 className="text-lg font-medium text-gray-900">Add Device</h1>
          <nav className="text-sm">
            <span className="text-blue-600 hover:text-blue-800 cursor-pointer">Home</span>
            <span className="text-gray-500 mx-2">/</span>
            <span className="text-gray-700">Add Device</span>
          </nav>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          {/* Form Header */}
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-gray-400 rounded-full flex items-center justify-center text-white text-sm font-medium mr-3">
                1
              </div>
              <h2 className="text-lg font-medium text-gray-700">Add Device</h2>
            </div>
          </div>

          {/* Form Content */}
          <form ref={formRef} onSubmit={handleSubmit} className="p-6 space-y-6">
            {/* Serial Number */}
            <div>
              <label htmlFor="serialNumber" className="block text-sm font-medium text-gray-700 mb-2">
                Serial Number
              </label>
              <input
                type="text"
                id="serialNumber"
                name="serialNumber"
                value={setDeviceData.serialNumber}
                onChange={handleInputChange}
                placeholder="Device Serial Number"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Device Type */}
            <div>
              <label htmlFor="deviceType" className="block text-sm font-medium text-gray-700 mb-2">
                Device Type
              </label>
              <input
                type="text"
                id="deviceType"
                name="deviceType"
                value={setDeviceData.deviceType}
                onChange={handleInputChange}
                placeholder="Device Device Type"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Device Mac */}
            <div>
              <label htmlFor="deviceMac" className="block text-sm font-medium text-gray-700 mb-2">
                Device Mac
              </label>
              <input
                type="text"
                id="deviceMac"
                name="deviceMac"
                value={setDeviceData.deviceMac}
                onChange={handleInputChange}
                placeholder="Device Mac"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Device Version */}
            <div>
              <label htmlFor="deviceVersion" className="block text-sm font-medium text-gray-700 mb-2">
                Device Version
              </label>
              <input
                type="text"
                id="deviceVersion"
                name="deviceVersion"
                value={setDeviceData.deviceVersion}
                onChange={handleInputChange}
                placeholder="Device Version"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Device Model */}
            <div>
              <label htmlFor="deviceModel" className="block text-sm font-medium text-gray-700 mb-2">
                Device Model
              </label>
              <input
                type="text"
                id="deviceModel"
                name="deviceModel"
                value={setDeviceData.deviceModel}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Status */}
            <div>
              <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-2">
                Status
              </label>
              <select
                id="status"
                name="status"
                value={setDeviceData.status}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-400"
              >
                <option value="">Select</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            {/* Submit Button */}
            <div className="pt-4">
              <button
                type="submit"
                className="bg-blue-600 text-white px-6 py-2 rounded-md font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
              >
                Submit
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AddDevice;



import React from 'react';
import { 
  Copy, FileText as FileTextIcon, File, Printer, Columns, 
  Plus, X, ChevronLeft, ChevronRight ,ChevronDown
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import Sidebar from '../../modules/Sidebar';
import Navbar from '../../modules/Navbar';

const UnidentifiedEvents = () => {
  const location = useLocation();

  const isActive = (path) => location.pathname === path;

  return (
    <div className="flex flex-col h-screen bg-gray-100">
      {/* Navbar - fixed at top */}
      <Navbar />
      
      <div className="flex flex-1 overflow-hidden pt-15"> {/* pt-15 to account for navbar height */}
        {/* Sidebar - fixed below navbar */}
        <Sidebar />
        
        {/* Main Content - needs margin for sidebar */}
        <div className="flex-1 flex flex-col overflow-hidden ml-60"> {/* ml-60 to account for sidebar width */}
          {/* Breadcrumb */}
          <div className="bg-white px-6 py-3 border-b border-slate-200 text-sm">
            <Link to="#" className="text-blue-600 hover:underline">Home</Link>
            <span className="mx-2 text-slate-400">/</span>
            <span className="text-slate-600">Unidentified Events</span>
          </div>

          {/* Page Title */}
          <div className="px-6 py-4 bg-white">
            <h1 className="text-2xl font-semibold text-slate-800">Unidentified Events</h1>
          </div>

          {/* Main Card */}
          <div className="flex-1 overflow-auto p-6">
            <div className="bg-white rounded-lg shadow border border-slate-200 flex flex-col h-full">
              {/* Card Header */}
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-lg font-semibold text-slate-800">Unidentified Events</h2>
              </div>
              
              {/* Toolbar */}
              <div className="px-6 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <button className="px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 text-sm font-medium flex items-center hover:bg-slate-50">
                    <Copy className="w-4 h-4 mr-2" />
                    Copy
                  </button>
                  <button className="px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 text-sm font-medium flex items-center hover:bg-slate-50">
                    <FileTextIcon className="w-4 h-4 mr-2" />
                    CSV
                  </button>
                  <button className="px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 text-sm font-medium flex items-center hover:bg-slate-50">
                    <FileTextIcon className="w-4 h-4 mr-2" />
                    Excel
                  </button>
                  <button className="px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 text-sm font-medium flex items-center hover:bg-slate-50">
                    <File className="w-4 h-4 mr-2" />
                    PDF
                  </button>
                  <button className="px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 text-sm font-medium flex items-center hover:bg-slate-50">
                    <Printer className="w-4 h-4 mr-2" />
                    Print
                  </button>
                  <div className="relative">
                    <button className="px-3 py-2 rounded border border-slate-200 bg-white text-slate-700 text-sm font-medium flex items-center hover:bg-slate-50">
                      <Columns className="w-4 h-4 mr-2" />
                      Column visibility
                      <ChevronDown className="w-4 h-4 ml-2" />
                    </button>
                  </div>
                </div>
                
                <div className="relative">
                  <input 
                    type="text" 
                    placeholder="Search..." 
                    className="pl-3 pr-4 py-2 rounded border border-slate-300 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
              
              {/* Table */}
             
              
              {/* Table Footer */}
             
              
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UnidentifiedEvents;













import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import Navbar from '../../modules/Navbar';
import Sidebar from '../../modules/Sidebar';

const UnidentifiedEvents = () => {
  const { id } = useParams();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchEvents();
    const interval = setInterval(fetchEvents, 30000); // Auto-refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const fetchEvents = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/unidentified/getEvents', {
        withCredentials: true
      });
      setEvents(response.data);
      console.log('📊 Fetched events:', response.data);
    } catch (error) {
      console.error('Error fetching unidentified events:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleResolve = async (eventId) => {
    if (!window.confirm('Mark this event as resolved?')) return;
    
    try {
      await axios.patch(
        `http://localhost:5000/api/unidentified/resolve/${eventId}`,
        { notes: 'Resolved by user' },
        { withCredentials: true }
      );
      setEvents(events.filter(e => e.id !== eventId));
      alert('Event resolved successfully');
    } catch (error) {
      console.error('Error resolving event:', error);
      alert('Failed to resolve event');
    }
  };

  const formatDateTime = (timestamp) => {
    return new Date(timestamp).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getSeverityColor = (severity) => {
    const colors = {
      CRITICAL: 'bg-red-100 text-red-800 border-red-300',
      WARNING: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      INFO: 'bg-blue-100 text-blue-800 border-blue-300'
    };
    return colors[severity] || colors.INFO;
  };

  const getSeverityIcon = (severity) => {
    const icons = {
      CRITICAL: '🔴',
      WARNING: '🟡',
      INFO: '🔵'
    };
    return icons[severity] || '⚪';
  };

  const filteredEvents = events.filter(event => {
    const searchLower = searchTerm.toLowerCase();
    return (
      event.vehicle_unit_number?.toLowerCase().includes(searchLower) ||
      event.event_type?.toLowerCase().includes(searchLower) ||
      event.description?.toLowerCase().includes(searchLower) ||
      event.location?.toLowerCase().includes(searchLower)
    );
  });

  const exportToCSV = () => {
    const headers = ['Time', 'Vehicle', 'Event', 'Status', 'Odometer', 'Engine Hours', 'Location', 'Notes'];
    const rows = filteredEvents.map(e => [
      formatDateTime(e.event_time),
      e.vehicle_unit_number || 'N/A',
      e.event_type.replace(/_/g, ' '),
      e.severity,
      e.odometer || 'N/A',
      e.engine_hours || 'N/A',
      e.location || 'N/A',
      e.description || ''
    ]);
    const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unidentified-events-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="flex flex-col h-screen bg-gray-100">
      <Navbar />
      
      <div className="flex flex-1 overflow-hidden pt-16">
        <Sidebar />
        
        <div className="flex-1 flex flex-col overflow-hidden ml-60">
          {/* Breadcrumb */}
          <div className="flex items-center px-5 py-4 text-sm bg-white border-b">
            <a href={`/dashboard/${id}`} className="text-blue-600 font-medium hover:underline">Home</a>
            <span className="mx-2 text-gray-500">/</span>
            <span className="text-gray-700">Unidentified Events</span>
          </div>

          {/* Page Title */}
          <div className="px-5 py-4 bg-white border-b">
            <h1 className="text-2xl font-semibold text-gray-800">Unidentified Events</h1>
            <p className="text-sm text-gray-600 mt-1">
              {filteredEvents.length} unresolved events requiring attention
            </p>
          </div>

          {/* Main Card */}
          <div className="flex-1 overflow-auto p-5">
            <div className="bg-white rounded-lg shadow border border-gray-200">
              {/* Card Header */}
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-800">Unidentified Events</h2>
              </div>

              {/* Toolbar */}
              <div className="px-6 py-3 border-b border-gray-200 flex items-center justify-between flex-wrap gap-3">
                <div className="flex gap-2 flex-wrap">
                  <button className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                    </svg>
                    Copy
                  </button>
                  <button 
                    onClick={exportToCSV}
                    className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                    </svg>
                    CSV
                  </button>
                  <button className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                    </svg>
                    Excel
                  </button>
                  <button className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 00 2 2h12a2 2 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                    </svg>
                    PDF
                  </button>
                  <button className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <polyline points="6 9 6 2 18 2 18 9"></polyline>
                      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                      <rect x="6" y="14" width="12" height="8"></rect>
                    </svg>
                    Print
                  </button>
                  <div className="relative">
                    <button className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center">
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                        <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path>
                      </svg>
                      Column visibility
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="ml-2">
                        <polyline points="6 9 12 15 18 9"></polyline>
                      </svg>
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search..."
                    className="pl-3 pr-4 py-2 rounded border border-gray-300 text-sm w-52 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                {loading ? (
                  <div className="flex justify-center items-center h-64">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                  </div>
                ) : (
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b-2 border-gray-200">
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">ID</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">
                          <input type="checkbox" className="w-4 h-4 rounded border-gray-300" />
                        </th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Time</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Vehicle</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Event</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Status</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Odometer (MI)</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Engine Hours</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Location</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Notes</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEvents.length === 0 ? (
                        <tr>
                          <td colSpan="11" className="px-4 py-8 text-center text-gray-500">
                            No data available in table
                          </td>
                        </tr>
                      ) : (
                        filteredEvents.map((event, index) => (
                          <tr key={event.id} className="hover:bg-gray-50 border-b border-gray-200">
                            <td className="px-4 py-3.5 border-b text-sm">{index + 1}</td>
                            <td className="px-4 py-3.5 border-b">
                              <input type="checkbox" className="w-4 h-4 rounded border-gray-300" />
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm whitespace-nowrap">
                              {formatDateTime(event.event_time)}
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm">
                              <div>
                                <div className="font-medium">{event.vehicle_unit_number || 'N/A'}</div>
                                {event.device_serial && (
                                  <div className="text-xs text-gray-500">Device: {event.device_serial}</div>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm">
                              <div className="flex items-center gap-2">
                                <span>{getSeverityIcon(event.severity)}</span>
                                <span>{event.event_type.replace(/_/g, ' ')}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm">
                              <span className={`px-2 py-1 text-xs font-semibold rounded border ${getSeverityColor(event.severity)}`}>
                                {event.severity}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm">
                              {event.odometer || 'N/A'}
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm">
                              {event.engine_hours || 'N/A'}
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm max-w-xs truncate" title={event.location}>
                              {event.location || 'N/A'}
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm max-w-xs truncate" title={event.description}>
                              {event.description || ''}
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm">
                              <button
                                onClick={() => handleResolve(event.id)}
                                className="px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 font-medium"
                              >
                                Resolve
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Pagination Footer */}
              <div className="p-3.5 border-t border-gray-200 flex justify-between items-center text-sm">
                <div className="text-gray-500">
                  Showing {filteredEvents.length === 0 ? 0 : 1} to {filteredEvents.length} of {events.length} entries
                </div>
                <div className="flex gap-1.5">
                  <button className="px-2.5 py-1.5 rounded border border-gray-200 text-blue-600 hover:bg-gray-50">
                    Previous
                  </button>
                  <button className="px-2.5 py-1.5 rounded border border-blue-600 bg-blue-600 text-white">
                    1
                  </button>
                  <button className="px-2.5 py-1.5 rounded border border-gray-200 text-blue-600 hover:bg-gray-50">
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UnidentifiedEvents;




/*
export async function getUnidentifiedEventsByCompany(companyId, filters = {}) {
  let query = `
    SELECT 
      ue.id,
      ue.event_time,
      ue.event_type,
      ue.status,
      ue.odometer,
      ue.engine_hours,
      ue.location,
      ue.latitude,
      ue.longitude,
      ue.notes,
      ue.is_resolved,
      ue.created_at,
      d.username as driver_username,
      d.first_name as driver_first_name,
      d.last_name as driver_last_name,
      v.vehicle_unit_number,
      v.make as vehicle_make,
      v.model as vehicle_model,
      dev.serial_number as device_serial
    FROM unidentified_events ue
    LEFT JOIN drivers d ON ue.driver_id = d.id
    LEFT JOIN vehicles v ON ue.vehicle_id = v.id
    LEFT JOIN devices dev ON ue.device_id = dev.id
    WHERE ue.company_id = $1
  `;

  const values = [companyId];
  let paramIndex = 2;


  // Add filters

  */


  import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import Navbar from '../../modules/Navbar';
import Sidebar from '../../modules/Sidebar';

const UnidentifiedEvents = () => {
  const { id } = useParams();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchEvents();
    const interval = setInterval(fetchEvents, 30000); // Auto-refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const fetchEvents = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/unidentified/getEvents', {
        withCredentials: true
      });
      //setEvents(response.data);
      console.log('📊 Fetched events:', response.data);
      setEvents(response.data.data || []);
    } catch (error) {
      console.error('Error fetching unidentified events:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleResolve = async (eventId) => {
    if (!window.confirm('Mark this event as resolved?')) return;
    
    try {
      await axios.patch(
        `http://localhost:5000/api/unidentified/resolve/${eventId}`,
        { notes: 'Resolved by user' },
        { withCredentials: true }
      );
      setEvents(events.filter(e => e.id !== eventId));
      alert('Event resolved successfully');
    } catch (error) {
      console.error('Error resolving event:', error);
      alert('Failed to resolve event');
    }
  };

  const formatDateTime = (timestamp) => {
    return new Date(timestamp).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getSeverityColor = (severity) => {
    const colors = {
      CRITICAL: 'bg-red-100 text-red-800 border-red-300',
      WARNING: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      INFO: 'bg-blue-100 text-blue-800 border-blue-300'
    };
    return colors[severity] || colors.INFO;
  };

  const getSeverityIcon = (severity) => {
    const icons = {
      CRITICAL: '🔴',
      WARNING: '🟡',
      INFO: '🔵'
    };
    return icons[severity] || '⚪';
  };

  const filteredEvents = events.filter(event => {
    const searchLower = searchTerm.toLowerCase();
    return (
      event.vehicle_unit_number?.toLowerCase().includes(searchLower) ||
      event.event_type?.toLowerCase().includes(searchLower) ||
      event.description?.toLowerCase().includes(searchLower) ||
      event.location?.toLowerCase().includes(searchLower)
    );
  });

  const exportToCSV = () => {
    const headers = ['Time', 'Vehicle', 'Event', 'Status', 'Odometer', 'Engine Hours', 'Location', 'Notes'];
    const rows = filteredEvents.map(e => [
      formatDateTime(e.event_time),
      e.vehicle_unit_number || 'N/A',
      e.event_type.replace(/_/g, ' '),
      e.severity,
      e.odometer || 'N/A',
      e.engine_hours || 'N/A',
      e.location || 'N/A',
      e.description || ''
    ]);
    const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unidentified-events-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="flex flex-col h-screen bg-gray-100">
      <Navbar />
      
      <div className="flex flex-1 overflow-hidden pt-16">
        <Sidebar />
        
        <div className="flex-1 flex flex-col overflow-hidden ml-60">
          {/* Breadcrumb */}
          <div className="flex items-center px-5 py-4 text-sm bg-white border-b">
            <a href={`/dashboard/${id}`} className="text-blue-600 font-medium hover:underline">Home</a>
            <span className="mx-2 text-gray-500">/</span>
            <span className="text-gray-700">Unidentified Events</span>
          </div>

          {/* Page Title */}
          <div className="px-5 py-4 bg-white border-b">
            <h1 className="text-2xl font-semibold text-gray-800">Unidentified Events</h1>
            <p className="text-sm text-gray-600 mt-1">
              {filteredEvents.length} unresolved events requiring attention
            </p>
          </div>

          {/* Main Card */}
          <div className="flex-1 overflow-auto p-5">
            <div className="bg-white rounded-lg shadow border border-gray-200">
              {/* Card Header */}
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-800">Unidentified Events</h2>
              </div>

              {/* Toolbar */}
              <div className="px-6 py-3 border-b border-gray-200 flex items-center justify-between flex-wrap gap-3">
                <div className="flex gap-2 flex-wrap">
                  <button className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                    </svg>
                    Copy
                  </button>
                  <button 
                    onClick={exportToCSV}
                    className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                    </svg>
                    CSV
                  </button>
                  <button className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                    </svg>
                    Excel
                  </button>
                  <button className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                    </svg>
                    PDF
                  </button>
                  <button className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <polyline points="6 9 6 2 18 2 18 9"></polyline>
                      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                      <rect x="6" y="14" width="12" height="8"></rect>
                    </svg>
                    Print
                  </button>
                  <div className="relative">
                    <button className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center">
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                        <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path>
                      </svg>
                      Column visibility
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="ml-2">
                        <polyline points="6 9 12 15 18 9"></polyline>
                      </svg>
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search..."
                    className="pl-3 pr-4 py-2 rounded border border-gray-300 text-sm w-52 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                {loading ? (
                  <div className="flex justify-center items-center h-64">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                  </div>
                ) : (
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b-2 border-gray-200">
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">ID</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">
                          <input type="checkbox" className="w-4 h-4 rounded border-gray-300" />
                        </th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Time</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Vehicle</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Event</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Status</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Odometer (MI)</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Engine Hours</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Location</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Notes</th>
                        <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEvents.length === 0 ? (
                        <tr>
                          <td colSpan="11" className="px-4 py-8 text-center text-gray-500">
                            No data available in table
                          </td>
                        </tr>
                      ) : (
                        filteredEvents.map((event, index) => (
                          <tr key={event.id} className="hover:bg-gray-50 border-b border-gray-200">
                            <td className="px-4 py-3.5 border-b text-sm">{index + 1}</td>
                            <td className="px-4 py-3.5 border-b">
                              <input type="checkbox" className="w-4 h-4 rounded border-gray-300" />
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm whitespace-nowrap">
                              {formatDateTime(event.event_time)}
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm">
                              <div>
                                <div className="font-medium">{event.vehicle_unit_number || 'N/A'}</div>
                                {event.device_serial && (
                                  <div className="text-xs text-gray-500">Device: {event.device_serial}</div>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm">
                              <div className="flex items-center gap-2">
                                <span>{getSeverityIcon(event.severity)}</span>
                                <span>{event.event_type.replace(/_/g, ' ')}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm">
                              <span className={`px-2 py-1 text-xs font-semibold rounded border ${getSeverityColor(event.severity)}`}>
                                {event.severity}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm">
                              {event.odometer || 'N/A'}
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm">
                              {event.engine_hours || 'N/A'}
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm max-w-xs truncate" title={event.location}>
                              {event.location || 'N/A'}
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm max-w-xs truncate" title={event.description}>
                              {event.description || ''}
                            </td>
                            <td className="px-4 py-3.5 border-b text-sm">
                              <button
                                onClick={() => handleResolve(event.id)}
                                className="px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 font-medium"
                              >
                                Resolve
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Pagination Footer */}
              <div className="p-3.5 border-t border-gray-200 flex justify-between items-center text-sm">
                <div className="text-gray-500">
                  Showing {filteredEvents.length === 0 ? 0 : 1} to {filteredEvents.length} of {events.length} entries
                </div>
                <div className="flex gap-1.5">
                  <button className="px-2.5 py-1.5 rounded border border-gray-200 text-blue-600 hover:bg-gray-50">
                    Previous
                  </button>
                  <button className="px-2.5 py-1.5 rounded border border-blue-600 bg-blue-600 text-white">
                    1
                  </button>
                  <button className="px-2.5 py-1.5 rounded border border-gray-200 text-blue-600 hover:bg-gray-50">
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UnidentifiedEvents;













import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import Signature from 'react-native-signature-canvas';

export default function InsertDVIRScreen({ navigation }) {
  const [form, setForm] = useState({
    time: new Date().toLocaleString(),
    location: '',
    odometer: '',
    vehicle: '123',
    vDefect: '',
    trailer: '',
    tDefect: '',
    company: '',
    remarks: '',
    status: 'Vehicle Condition Satisfactory',
    signature: null,
  });

  const sigRef = useRef();
  const [scrollEnabled, setScrollEnabled] = useState(true);

  const handleChange = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  const handleSignature = signature => handleChange('signature', signature);
  const handleClear = () => {
    sigRef.current.clearSignature();
    handleChange('signature', null);
  };
  const handleSubmit = () => {
    // Handle submit logic here (e.g., send to backend or Firebase)
    navigation.goBack();
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      {/* <ScrollView contentContainerStyle={styles.container} scrollEnabled={scrollEnabled}> */}
        <View style={styles.row}>
          <CompactInput label="Time" value={form.time} editable={false} />
          <CompactInput label="Odometer" value={form.odometer} onChangeText={v => handleChange('odometer', v)} keyboardType="numeric" />
        </View>

        <CompactInput label="Location" value={form.location} onChangeText={v => handleChange('location', v)} />
        <CompactInput label="Company" value={form.company} onChangeText={v => handleChange('company', v)} />
        <CompactInput label="Remarks" value={form.remarks} onChangeText={v => handleChange('remarks', v)} />
        <CompactInput label="Status" value={form.status} onChangeText={v => handleChange('status', v)} />

        <View style={styles.row}>
          <CompactInput label="Vehicle" value={form.vehicle} onChangeText={v => handleChange('vehicle', v)} />
          <PickerBox label="V Defect" value={form.vDefect} onChange={v => handleChange('vDefect', v)} />
        </View>

        <View style={styles.row}>
          <CompactInput label="Trailer" value={form.trailer} onChangeText={v => handleChange('trailer', v)} />
          <PickerBox label="T Defect" value={form.tDefect} onChange={v => handleChange('tDefect', v)} />
        </View>

        <Text style={styles.label}>Signature</Text>
        <View style={styles.signature}>
          <Signature
            ref={sigRef}
            onOK={handleSignature}
            onBegin={() => setScrollEnabled(false)}
            onEnd={() => setScrollEnabled(true)}
            autoClear={false}
            webStyle={sigStyle} // removes footer buttons
          />
        </View>

        <TouchableOpacity style={styles.clearButton} onPress={handleClear}>
          <Text style={styles.clearText}>CLEAR SIGNATURE</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.submitButton} onPress={handleSubmit}>
          <Text style={styles.submitText}>SUBMIT</Text>
        </TouchableOpacity>
      {/* </ScrollView> */}
    </KeyboardAvoidingView>
  );
}

const CompactInput = ({ label, value, onChangeText, keyboardType = 'default', editable = true }) => (
  <View style={styles.inputBlock}>
    <Text style={styles.label}>{label}</Text>
    <TextInput
      style={styles.input}
      value={value}
      onChangeText={onChangeText}
      keyboardType={keyboardType}
      editable={editable}
      placeholder={label}
    />
  </View>
);

const PickerBox = ({ label, value, onChange }) => (
  <View style={styles.inputBlock}>
    <Text style={styles.label}>{label}</Text>
    <Picker
      selectedValue={value}
      onValueChange={onChange}
      style={styles.picker}
    >
      <Picker.Item label="Select" value="" />
      <Picker.Item label="Brake Failure" value="Brake Failure" />
      <Picker.Item label="Tire Failure" value="Tire Failure" />
      <Picker.Item label="Steering Failure" value="Steering Failure" />
      <Picker.Item label="Missing Light" value="Missing Light" />
      <Picker.Item label="Mirrors" value="Mirrors" />
    </Picker>
  </View>
);

// Hide the signature pad buttons (Save / Clear footer)
const sigStyle = `
  .m-signature-pad {
    border: 1px solid #007AFF;
    border-radius: 4px;
    height: 120px;
  }
  .m-signature-pad--footer {
    display: none;
  }
`;

const styles = StyleSheet.create({
  container: {
    padding: 10,
    backgroundColor: '#fff',
  },
  inputBlock: {
    marginBottom: 8,
    flex: 1,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    color: '#007AFF',
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#007AFF',
    borderRadius: 4,
    padding: 6,
    fontSize: 12,
  },
  picker: {
    height: 40,
    backgroundColor: '#f0f8ff',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  signature: {
    height: 130,
    marginBottom: 8,
  },
  clearButton: {
    backgroundColor: '#8e8eff',
    paddingVertical: 10,
    borderRadius: 6,
    alignItems: 'center',
    marginBottom: 10,
  },
  clearText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  submitButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
    marginBottom: 30,
  },
  submitText: {
    color: '#fff',
    fontWeight: 'bold',
  },
});















// screens/DrawerScreens/DVIRScreens/DVIRListScreen.js
import React from 'react';
import { SafeAreaView, View, Text, FlatList, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

const sampleDVIRs = [
  { id:'1', time:'11 Apr 25 8:26 pm', vehicle:'Vehicle 23', tDefect:'No Defects' },
  { id:'2', time:'12 Apr 25 9:26 pm', vehicle:'Vehicle 24', tDefect:'No Defects' },
  // … more sample items …
];

export default function DVIRListScreen() {
  const navigation = useNavigation();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      <View style={styles.header}>
        <Ionicons name="menu" size={28} color="#007AFF" onPress={() => navigation.openDrawer()} />
        <Text style={styles.title}>DVIRs</Text>
        <Ionicons name="add-circle-outline" size={28} color="#007AFF" onPress={() => navigation.navigate('InsertDVIR')} />
      </View>
      <FlatList
        data={sampleDVIRs}
        keyExtractor={i => i.id}
        contentContainerStyle={{ padding: 16 }}
        renderItem={({item}) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => navigation.navigate('DVIRDetail', { dvir: item })}
          >
            <View>
              <Text style={styles.time}>{item.time}</Text>
              <Text style={styles.subText}>{item.vehicle}</Text>
              <Text style={styles.subText}>{item.tDefect}</Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#007AFF" />
          </TouchableOpacity>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:'#fff' },
  header: {
    flexDirection:'row', justifyContent:'space-between', alignItems:'center',
    padding:16, borderBottomWidth:1, borderColor:'#eee'
  },
  title: { fontSize:20, fontWeight:'600', color:'#007AFF' },
  card: {
    flexDirection:'row', justifyContent:'space-between', alignItems:'center',
    backgroundColor:'#E6F0FF', padding:16, borderRadius:8, marginBottom:12
  },
  time:{ fontSize:16, fontWeight:'500', color:'#333' },
  subText:{ fontSize:14, color:'#555', marginTop:4 },
});



import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Navbar from '../../modules/Navbar';
import Sidebar from '../../modules/Sidebar';

const UnidentifiedEvents = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEvents, setSelectedEvents] = useState([]);
  const [showBulkMenu, setShowBulkMenu] = useState(false);
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  
  // ✅ Column visibility state
  const [visibleColumns, setVisibleColumns] = useState({
    id: true,
    checkbox: true,
    time: true,
    vehicle: true,
    event: true,
    status: true,
    odometer: true,
    engineHours: true,
    location: true,
    notes: true,
    action: true
  });

  useEffect(() => {
    fetchEvents();
    const interval = setInterval(fetchEvents, 30000);
    return () => clearInterval(interval);
  }, []);

  // ✅ Refresh button handler
  const handleRefresh = () => {
    setLoading(true);
    fetchEvents();
  };

  const fetchEvents = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/unidentified/getEvents', {
        withCredentials: true
      });
      setEvents(response.data.data || []);
    } catch (error) {
      console.error('Error fetching unidentified events:', error);
    } finally {
      setLoading(false);
    }
  };

  // ✅ Logout handler
  const handleLogout = async () => {
    if (window.confirm('Are you sure you want to logout?')) {
      try {
        // Clear cookies by making logout request
        await axios.post('http://localhost:5000/api/user/logout', {}, {
          withCredentials: true
        });
        
        // Clear local storage if any
        localStorage.clear();
        
        // Redirect to login
        navigate('/');
      } catch (error) {
        console.error('Logout error:', error);
        // Even if API fails, redirect to login
        navigate('/');
      }
    }
  };

  // ✅ Toggle column visibility
  const toggleColumn = (columnKey) => {
    setVisibleColumns(prev => ({
      ...prev,
      [columnKey]: !prev[columnKey]
    }));
  };

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedEvents(filteredEvents.map(event => event.id));
    } else {
      setSelectedEvents([]);
    }
  };

  const handleSelectEvent = (eventId) => {
    if (selectedEvents.includes(eventId)) {
      setSelectedEvents(selectedEvents.filter(id => id !== eventId));
    } else {
      setSelectedEvents([...selectedEvents, eventId]);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedEvents.length === 0) {
      alert('Please select events to delete');
      return;
    }
    
    if (!window.confirm(`Delete ${selectedEvents.length} selected event(s)?`)) return;
    
    try {
      await Promise.all(
        selectedEvents.map(eventId =>
          axios.delete(`http://localhost:5000/api/unidentified/delete/${eventId}`, {
            withCredentials: true
          })
        )
      );
      setEvents(events.filter(e => !selectedEvents.includes(e.id)));
      setSelectedEvents([]);
      setShowBulkMenu(false);
      alert('Events deleted successfully');
    } catch (error) {
      console.error('Error deleting events:', error);
      alert('Failed to delete some events');
    }
  };

  const handleBulkCopy = () => {
    if (selectedEvents.length === 0) {
      alert('Please select events to copy');
      return;
    }

    const selectedData = events.filter(e => selectedEvents.includes(e.id));
    const text = selectedData.map(e => 
      `${formatDateTime(e.event_time)} | ${e.vehicle_unit_number || 'N/A'} | ${e.event_type} | ${e.location || 'N/A'}`
    ).join('\n');
    
    navigator.clipboard.writeText(text);
    alert(`${selectedEvents.length} event(s) copied to clipboard`);
    setShowBulkMenu(false);
  };

  const handleResolve = async (eventId) => {
    if (!window.confirm('Mark this event as resolved?')) return;
    
    try {
      await axios.patch(
        `http://localhost:5000/api/unidentified/resolve/${eventId}`,
        { notes: 'Resolved by user' },
        { withCredentials: true }
      );
      setEvents(events.filter(e => e.id !== eventId));
      alert('Event resolved successfully');
    } catch (error) {
      console.error('Error resolving event:', error);
      alert('Failed to resolve event');
    }
  };

  const formatDateTime = (timestamp) => {
    return new Date(timestamp).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getSeverityColor = (severity) => {
    const colors = {
      CRITICAL: 'bg-red-100 text-red-800 border-red-300',
      WARNING: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      INFO: 'bg-blue-100 text-blue-800 border-blue-300'
    };
    return colors[severity] || colors.INFO;
  };

  const getSeverityIcon = (severity) => {
    const icons = {
      CRITICAL: '🔴',
      WARNING: '🟡',
      INFO: '🔵'
    };
    return icons[severity] || '⚪';
  };

  const filteredEvents = events.filter(event => {
    const searchLower = searchTerm.toLowerCase();
    return (
      event.vehicle_unit_number?.toLowerCase().includes(searchLower) ||
      event.event_type?.toLowerCase().includes(searchLower) ||
      event.description?.toLowerCase().includes(searchLower) ||
      event.location?.toLowerCase().includes(searchLower)
    );
  });

  // ✅ Copy to clipboard
  const handleCopy = () => {
    const headers = Object.keys(visibleColumns).filter(key => visibleColumns[key] && key !== 'checkbox');
    const headerText = headers.map(h => h.toUpperCase()).join('\t');
    const rows = filteredEvents.map(e => {
      const row = [];
      if (visibleColumns.id) row.push(e.id);
      if (visibleColumns.time) row.push(formatDateTime(e.event_time));
      if (visibleColumns.vehicle) row.push(e.vehicle_unit_number || 'N/A');
      if (visibleColumns.event) row.push(e.event_type.replace(/_/g, ' '));
      if (visibleColumns.status) row.push(e.severity);
      if (visibleColumns.odometer) row.push(e.odometer || 'N/A');
      if (visibleColumns.engineHours) row.push(e.engine_hours || 'N/A');
      if (visibleColumns.location) row.push(e.location || 'N/A');
      if (visibleColumns.notes) row.push(e.description || '');
      return row.join('\t');
    });
    const text = [headerText, ...rows].join('\n');
    navigator.clipboard.writeText(text);
    alert('Table data copied to clipboard');
  };

  // ✅ Export to CSV
  const exportToCSV = () => {
    const headers = [];
    if (visibleColumns.id) headers.push('ID');
    if (visibleColumns.time) headers.push('Time');
    if (visibleColumns.vehicle) headers.push('Vehicle');
    if (visibleColumns.event) headers.push('Event');
    if (visibleColumns.status) headers.push('Status');
    if (visibleColumns.odometer) headers.push('Odometer');
    if (visibleColumns.engineHours) headers.push('Engine Hours');
    if (visibleColumns.location) headers.push('Location');
    if (visibleColumns.notes) headers.push('Notes');

    const rows = filteredEvents.map(e => {
      const row = [];
      if (visibleColumns.id) row.push(e.id);
      if (visibleColumns.time) row.push(formatDateTime(e.event_time));
      if (visibleColumns.vehicle) row.push(e.vehicle_unit_number || 'N/A');
      if (visibleColumns.event) row.push(e.event_type.replace(/_/g, ' '));
      if (visibleColumns.status) row.push(e.severity);
      if (visibleColumns.odometer) row.push(e.odometer || 'N/A');
      if (visibleColumns.engineHours) row.push(e.engine_hours || 'N/A');
      if (visibleColumns.location) row.push(e.location || 'N/A');
      if (visibleColumns.notes) row.push(e.description || '');
      return row;
    });

    const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unidentified-events-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // ✅ Export to Excel (as CSV)
  const exportToExcel = () => {
    exportToCSV(); // Same as CSV but with .xls extension
  };

  // ✅ Export to PDF
  const exportToPDF = () => {
    const headerCells = [];
    if (visibleColumns.id) headerCells.push('<th>ID</th>');
    if (visibleColumns.time) headerCells.push('<th>Time</th>');
    if (visibleColumns.vehicle) headerCells.push('<th>Vehicle</th>');
    if (visibleColumns.event) headerCells.push('<th>Event Type</th>');
    if (visibleColumns.status) headerCells.push('<th>Status</th>');
    if (visibleColumns.odometer) headerCells.push('<th>Odometer (MI)</th>');
    if (visibleColumns.engineHours) headerCells.push('<th>Engine Hours</th>');
    if (visibleColumns.location) headerCells.push('<th>Location</th>');
    if (visibleColumns.notes) headerCells.push('<th>Notes</th>');

    const bodyRows = filteredEvents.map(e => {
      const cells = [];
      if (visibleColumns.id) cells.push(`<td>${e.id}</td>`);
      if (visibleColumns.time) cells.push(`<td>${formatDateTime(e.event_time)}</td>`);
      if (visibleColumns.vehicle) cells.push(`<td>${e.vehicle_unit_number || 'N/A'}</td>`);
      if (visibleColumns.event) cells.push(`<td>${e.event_type?.replace(/_/g, ' ') || 'N/A'}</td>`);
      if (visibleColumns.status) cells.push(`<td>${e.severity || 'N/A'}</td>`);
      if (visibleColumns.odometer) cells.push(`<td>${e.odometer || 'N/A'}</td>`);
      if (visibleColumns.engineHours) cells.push(`<td>${e.engine_hours || 'N/A'}</td>`);
      if (visibleColumns.location) cells.push(`<td>${e.location || 'N/A'}</td>`);
      if (visibleColumns.notes) cells.push(`<td>${e.description || ''}</td>`);
      return `<tr>${cells.join('')}</tr>`;
    }).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Unidentified Events Report</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          h1 { color: #1f2937; margin-bottom: 10px; }
          .meta { color: #6b7280; margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #ddd; padding: 12px 8px; text-align: left; font-size: 13px; }
          th { background-color: #f3f4f6; font-weight: bold; color: #374151; }
          tr:nth-child(even) { background-color: #f9fafb; }
          tr:hover { background-color: #f3f4f6; }
          @media print {
            body { margin: 0; }
            @page { margin: 1cm; }
          }
        </style>
      </head>
      <body>
        <h1>🚛 Unidentified Events Report</h1>
        <div class="meta">
          <p><strong>Generated:</strong> ${new Date().toLocaleString()}</p>
          <p><strong>Total Events:</strong> ${filteredEvents.length}</p>
        </div>
        <table>
          <thead>
            <tr>${headerCells.join('')}</tr>
          </thead>
          <tbody>
            ${bodyRows}
          </tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unidentified-events-report-${new Date().toISOString().split('T')[0]}.html`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // ✅ Print function
  const handlePrint = () => {
    const headerCells = [];
    if (visibleColumns.id) headerCells.push('<th>ID</th>');
    if (visibleColumns.time) headerCells.push('<th>Time</th>');
    if (visibleColumns.vehicle) headerCells.push('<th>Vehicle</th>');
    if (visibleColumns.event) headerCells.push('<th>Event Type</th>');
    if (visibleColumns.status) headerCells.push('<th>Status</th>');
    if (visibleColumns.odometer) headerCells.push('<th>Odometer (MI)</th>');
    if (visibleColumns.engineHours) headerCells.push('<th>Engine Hours</th>');
    if (visibleColumns.location) headerCells.push('<th>Location</th>');
    if (visibleColumns.notes) headerCells.push('<th>Notes</th>');

    const bodyRows = filteredEvents.map(e => {
      const cells = [];
      if (visibleColumns.id) cells.push(`<td>${e.id}</td>`);
      if (visibleColumns.time) cells.push(`<td>${formatDateTime(e.event_time)}</td>`);
      if (visibleColumns.vehicle) cells.push(`<td>${e.vehicle_unit_number || 'N/A'}</td>`);
      if (visibleColumns.event) cells.push(`<td>${e.event_type?.replace(/_/g, ' ') || 'N/A'}</td>`);
      if (visibleColumns.status) cells.push(`<td>${e.severity || 'N/A'}</td>`);
      if (visibleColumns.odometer) cells.push(`<td>${e.odometer || 'N/A'}</td>`);
      if (visibleColumns.engineHours) cells.push(`<td>${e.engine_hours || 'N/A'}</td>`);
      if (visibleColumns.location) cells.push(`<td>${e.location || 'N/A'}</td>`);
      if (visibleColumns.notes) cells.push(`<td>${e.description || ''}</td>`);
      return `<tr>${cells.join('')}</tr>`;
    }).join('');

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Print - Unidentified Events</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          h1 { color: #1f2937; margin-bottom: 10px; }
          .meta { color: #6b7280; margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 12px; }
          th { background-color: #f3f4f6; font-weight: bold; }
          @media print {
            body { margin: 0; }
            @page { margin: 1cm; }
          }
        </style>
      </head>
      <body>
        <h1>🚛 Unidentified Events Report</h1>
        <div class="meta">
          <p><strong>Generated:</strong> ${new Date().toLocaleString()}</p>
          <p><strong>Total Events:</strong> ${filteredEvents.length}</p>
        </div>
        <table>
          <thead><tr>${headerCells.join('')}</tr></thead>
          <tbody>${bodyRows}</tbody>
        </table>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  const allSelected = filteredEvents.length > 0 && selectedEvents.length === filteredEvents.length;

  return (
    <div className="flex flex-col h-screen bg-gray-100">
      {/* Top Navigation Bar */}
      <div className="bg-white border-b border-gray-200 px-5 py-3 flex items-center justify-between fixed top-0 left-0 right-0 z-50">
        <div className="flex items-center gap-4">
          <button className="text-gray-600 hover:text-gray-900">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16"></path>
            </svg>
          </button>
          
          {/* ✅ Home button */}
          <button
            onClick={() => navigate('/ManageCompany')}
            className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-blue-600 flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path>
            </svg>
            Home
          </button>
          
          {/* ✅ Refresh button */}
          <button
            onClick={handleRefresh}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-blue-600 flex items-center gap-2 disabled:opacity-50"
          >
            <svg className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
            </svg>
            Refresh
          </button>
        </div>

        {/* ✅ User menu with logout */}
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-700">Gurdit@xpertlogs.com</span>
          <button
            onClick={handleLogout}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded hover:bg-red-700 flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path>
            </svg>
            Logout
          </button>
        </div>
      </div>
      
      <div className="flex flex-1 overflow-hidden pt-16">
        <Sidebar />
        
        <div className="flex-1 flex flex-col overflow-hidden ml-60">
          {/* Breadcrumb */}
          <div className="flex items-center px-5 py-4 text-sm bg-white border-b">
            <a href="/ManageCompany" className="text-blue-600 font-medium hover:underline">Home</a>
            <span className="mx-2 text-gray-500">/</span>
            <span className="text-gray-700">Unidentified Events</span>
          </div>

          {/* Page Title */}
          <div className="px-5 py-4 bg-white border-b">
            <h1 className="text-2xl font-semibold text-gray-800">Unidentified Events</h1>
            <p className="text-sm text-gray-600 mt-1">
              {filteredEvents.length} unresolved events requiring attention
            </p>
          </div>

          {/* Main Card */}
          <div className="flex-1 overflow-auto p-5">
            <div className="bg-white rounded-lg shadow border border-gray-200">
              {/* Card Header */}
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-800">Unidentified Events</h2>
              </div>

              {/* Toolbar */}
              <div className="px-6 py-3 border-b border-gray-200 flex items-center justify-between flex-wrap gap-3">
                <div className="flex gap-2 flex-wrap items-center">
                  {/* Bulk Actions Dropdown */}
                  {selectedEvents.length > 0 && (
                    <div className="relative">
                      <button
                        onClick={() => setShowBulkMenu(!showBulkMenu)}
                        className="px-4 py-2 rounded bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 flex items-center gap-2"
                      >
                        <span>Actions ({selectedEvents.length})</span>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
                        </svg>
                      </button>
                      
                      {showBulkMenu && (
                        <div className="absolute top-full mt-1 left-0 bg-white border border-gray-200 rounded shadow-lg z-10 min-w-[150px]">
                          <button
                            onClick={handleBulkDelete}
                            className="w-full px-4 py-2 text-left text-sm hover:bg-red-50 text-red-600 flex items-center gap-2"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                            </svg>
                            Delete
                          </button>
                          <button
                            onClick={handleBulkCopy}
                            className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
                            </svg>
                            Copy
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ✅ Copy button */}
                  <button 
                    onClick={handleCopy}
                    className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                    </svg>
                    Copy
                  </button>
                  
                  {/* ✅ CSV Export */}
                  <button 
                    onClick={exportToCSV}
                    className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                    </svg>
                    CSV
                  </button>
                  
                  {/* ✅ Excel Export */}
                  <button 
                    onClick={exportToExcel}
                    className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                    </svg>
                    Excel
                  </button>
                  
                  {/* ✅ PDF Export */}
                  <button 
                    onClick={exportToPDF}
                    className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                    </svg>
                    PDF
                  </button>
                  
                  {/* ✅ Print Button */}
                  <button 
                    onClick={handlePrint}
                    className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                      <polyline points="6 9 6 2 18 2 18 9"></polyline>
                      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                      <rect x="6" y="14" width="12" height="8"></rect>
                    </svg>
                    Print
                  </button>
                  
                  {/* ✅ Column Visibility Dropdown */}
                  <div className="relative">
                    <button 
                      onClick={() => setShowColumnMenu(!showColumnMenu)}
                      className="px-3 py-2 rounded border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 flex items-center"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
                        <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path>
                      </svg>
                      Column visibility
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="ml-2">
                        <polyline points="6 9 12 15 18 9"></polyline>
                      </svg>
                    </button>
                    
                    {showColumnMenu && (
                      <div className="absolute top-full mt-1 right-0 bg-white border border-gray-200 rounded shadow-lg z-10 min-w-[200px] max-h-[400px] overflow-y-auto">
                        <div className="p-2">
                          <div className="text-xs font-semibold text-gray-500 px-2 py-1">Toggle Columns</div>
                          {[
                            { key: 'id', label: 'ID' },
                            { key: 'checkbox', label: 'Select' },
                            { key: 'time', label: 'Time' },
                            { key: 'vehicle', label: 'Vehicle' },
                            { key: 'event', label: 'Event' },
                            { key: 'status', label: 'Status' },
                            { key: 'odometer', label: 'Odometer (MI)' },
                            { key: 'engineHours', label: 'Engine Hours' },
                            { key: 'location', label: 'Location' },
                            { key: 'notes', label: 'Notes' },
                            { key: 'action', label: 'Action' }
                          ].map(col => (
                            <label 
                              key={col.key}
                              className={`flex items-center px-2 py-2 cursor-pointer hover:bg-gray-50 rounded ${
                                visibleColumns[col.key] ? 'bg-blue-50' : ''
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={visibleColumns[col.key]}
                                onChange={() => toggleColumn(col.key)}
                                className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                              />
                              <span className={`ml-2 text-sm ${
                                visibleColumns[col.key] ? 'font-medium text-blue-700' : 'text-gray-700'
                              }`}>
                                {col.label}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="relative">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search..."
                    className="pl-3 pr-4 py-2 rounded border border-gray-300 text-sm w-52 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                {loading ? (
                  <div className="flex justify-center items-center h-64">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                  </div>
                ) : (
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b-2 border-gray-200">
                        {visibleColumns.id && (
                          <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">ID</th>
                        )}
                        {visibleColumns.checkbox && (
                          <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">
                            <input 
                              type="checkbox" 
                              className="w-4 h-4 rounded border-gray-300 cursor-pointer"
                              checked={allSelected}
                              onChange={handleSelectAll}
                            />
                          </th>
                        )}
                        {visibleColumns.time && (
                          <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Time</th>
                        )}
                        {visibleColumns.vehicle && (
                          <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Vehicle</th>
                        )}
                        {visibleColumns.event && (
                          <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Event</th>
                        )}
                        {visibleColumns.status && (
                          <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Status</th>
                        )}
                        {visibleColumns.odometer && (
                          <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Odometer (MI)</th>
                        )}
                        {visibleColumns.engineHours && (
                          <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Engine Hours</th>
                        )}
                        {visibleColumns.location && (
                          <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Location</th>
                        )}
                        {visibleColumns.notes && (
                          <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Notes</th>
                        )}
                        {visibleColumns.action && (
                          <th className="px-4 py-3.5 text-left font-medium text-gray-500 border-b text-sm whitespace-nowrap">Action</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEvents.length === 0 ? (
                        <tr>
                          <td colSpan="11" className="px-4 py-8 text-center text-gray-500">
                            No data available in table
                          </td>
                        </tr>
                      ) : (
                        filteredEvents.map((event, index) => (
                          <tr key={event.id} className="hover:bg-gray-50 border-b border-gray-200">
                            {visibleColumns.id && (
                              <td className="px-4 py-3.5 border-b text-sm">{index + 1}</td>
                            )}
                            {visibleColumns.checkbox && (
                              <td className="px-4 py-3.5 border-b">
                                <input 
                                  type="checkbox" 
                                  className="w-4 h-4 rounded border-gray-300 cursor-pointer"
                                  checked={selectedEvents.includes(event.id)}
                                  onChange={() => handleSelectEvent(event.id)}
                                />
                              </td>
                            )}
                            {visibleColumns.time && (
                              <td className="px-4 py-3.5 border-b text-sm whitespace-nowrap">
                                {formatDateTime(event.event_time)}
                              </td>
                            )}
                            {visibleColumns.vehicle && (
                              <td className="px-4 py-3.5 border-b text-sm">
                                <div>
                                  <div className="font-medium">{event.vehicle_unit_number || 'N/A'}</div>
                                  {event.device_serial && (
                                    <div className="text-xs text-gray-500">Device: {event.device_serial}</div>
                                  )}
                                </div>
                              </td>
                            )}
                            {visibleColumns.event && (
                              <td className="px-4 py-3.5 border-b text-sm">
                                <div className="flex items-center gap-2">
                                  <span>{getSeverityIcon(event.severity)}</span>
                                  <span>{event.event_type.replace(/_/g, ' ')}</span>
                                </div>
                              </td>
                            )}
                            {visibleColumns.status && (
                              <td className="px-4 py-3.5 border-b text-sm">
                                <span className={`px-2 py-1 text-xs font-semibold rounded border ${getSeverityColor(event.severity)}`}>
                                  {event.severity}
                                </span>
                              </td>
                            )}
                            {visibleColumns.odometer && (
                              <td className="px-4 py-3.5 border-b text-sm">
                                {event.odometer || 'N/A'}
                              </td>
                            )}
                            {visibleColumns.engineHours && (
                              <td className="px-4 py-3.5 border-b text-sm">
                                {event.engine_hours || 'N/A'}
                              </td>
                            )}
                            {visibleColumns.location && (
                              <td className="px-4 py-3.5 border-b text-sm max-w-xs truncate" title={event.location}>
                                {event.location || 'N/A'}
                              </td>
                            )}
                            {visibleColumns.notes && (
                              <td className="px-4 py-3.5 border-b text-sm max-w-xs truncate" title={event.description}>
                                {event.description || ''}
                              </td>
                            )}
                            {visibleColumns.action && (
                              <td className="px-4 py-3.5 border-b text-sm">
                                <button
                                  onClick={() => handleResolve(event.id)}
                                  className="px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 font-medium"
                                >
                                  Resolve
                                </button>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Pagination Footer */}
              <div className="p-3.5 border-t border-gray-200 flex justify-between items-center text-sm">
                <div className="text-gray-500">
                  Showing {filteredEvents.length === 0 ? 0 : 1} to {filteredEvents.length} of {events.length} entries
                </div>
                <div className="flex gap-1.5">
                  <button className="px-2.5 py-1.5 rounded border border-gray-200 text-blue-600 hover:bg-gray-50">
                    Previous
                  </button>
                  <button className="px-2.5 py-1.5 rounded border border-blue-600 bg-blue-600 text-white">
                    1
                  </button>
                  <button className="px-2.5 py-1.5 rounded border border-gray-200 text-blue-600 hover:bg-gray-50">
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UnidentifiedEvents;

