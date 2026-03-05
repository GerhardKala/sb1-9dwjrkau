/*
  # HR Time Tracking System - Initial Schema
  
  ## Overview
  Creates the database schema for an Austrian time tracking system with employee management
  and daily time entries.
  
  ## New Tables
  
  ### `employees`
  Master data table for all employees (managed by admin only)
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users) - Link to authentication user
  - `email` (text, unique) - Login email
  - `full_name` (text) - Full name displayed on monthly sheets
  - `daily_target_hours` (decimal) - Daily target hours (e.g., 8.00)
  - `vacation_days_current_year` (decimal) - Vacation entitlement for current year
  - `vacation_days_carryover` (decimal) - Vacation carryover from previous year
  - `hours_carryover` (decimal) - Hours carryover from previous year (+/-)
  - `is_admin` (boolean) - Administrator flag
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)
  
  ### `time_entries`
  Daily time entries for each employee
  - `id` (uuid, primary key)
  - `employee_id` (uuid, references employees) - Link to employee
  - `entry_date` (date) - Date of the entry
  - `time_from` (time) - Start time
  - `time_to` (time) - End time
  - `break_hours` (decimal) - Break duration in hours (decimal)
  - `status` (text) - Status: 'work', 'vacation', 'sick', 'homeoffice'
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)
  
  ## Security
  - Enable RLS on all tables
  - Employees table:
    - Admins can do everything
    - Users can only read their own record
  - Time entries table:
    - Admins can do everything
    - Users can only manage their own entries
*/

-- Create employees table
CREATE TABLE IF NOT EXISTS employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text NOT NULL,
  daily_target_hours decimal(4,2) NOT NULL DEFAULT 8.00,
  vacation_days_current_year decimal(4,1) NOT NULL DEFAULT 25.0,
  vacation_days_carryover decimal(4,1) NOT NULL DEFAULT 0.0,
  hours_carryover decimal(6,2) NOT NULL DEFAULT 0.00,
  is_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create time_entries table
CREATE TABLE IF NOT EXISTS time_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  time_from time,
  time_to time,
  break_hours decimal(4,2) DEFAULT 0.00,
  status text NOT NULL DEFAULT 'work' CHECK (status IN ('work', 'vacation', 'sick', 'homeoffice')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(employee_id, entry_date)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_employees_user_id ON employees(user_id);
CREATE INDEX IF NOT EXISTS idx_employees_email ON employees(email);
CREATE INDEX IF NOT EXISTS idx_time_entries_employee_id ON time_entries(employee_id);
CREATE INDEX IF NOT EXISTS idx_time_entries_date ON time_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_time_entries_employee_date ON time_entries(employee_id, entry_date);

-- Enable Row Level Security
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE time_entries ENABLE ROW LEVEL SECURITY;

-- RLS Policies for employees table

-- Admins can select all employees
CREATE POLICY "Admins can view all employees"
  ON employees FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.user_id = auth.uid()
      AND employees.is_admin = true
    )
  );

-- Users can view their own employee record
CREATE POLICY "Users can view own employee record"
  ON employees FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Admins can insert employees
CREATE POLICY "Admins can insert employees"
  ON employees FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.user_id = auth.uid()
      AND employees.is_admin = true
    )
  );

-- Admins can update employees
CREATE POLICY "Admins can update employees"
  ON employees FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.user_id = auth.uid()
      AND employees.is_admin = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.user_id = auth.uid()
      AND employees.is_admin = true
    )
  );

-- Admins can delete employees
CREATE POLICY "Admins can delete employees"
  ON employees FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.user_id = auth.uid()
      AND employees.is_admin = true
    )
  );

-- RLS Policies for time_entries table

-- Admins can view all time entries
CREATE POLICY "Admins can view all time entries"
  ON time_entries FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.user_id = auth.uid()
      AND employees.is_admin = true
    )
  );

-- Users can view their own time entries
CREATE POLICY "Users can view own time entries"
  ON time_entries FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.id = time_entries.employee_id
      AND employees.user_id = auth.uid()
    )
  );

-- Admins can insert all time entries
CREATE POLICY "Admins can insert all time entries"
  ON time_entries FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.user_id = auth.uid()
      AND employees.is_admin = true
    )
  );

-- Users can insert their own time entries
CREATE POLICY "Users can insert own time entries"
  ON time_entries FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.id = time_entries.employee_id
      AND employees.user_id = auth.uid()
    )
  );

-- Admins can update all time entries
CREATE POLICY "Admins can update all time entries"
  ON time_entries FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.user_id = auth.uid()
      AND employees.is_admin = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.user_id = auth.uid()
      AND employees.is_admin = true
    )
  );

-- Users can update their own time entries
CREATE POLICY "Users can update own time entries"
  ON time_entries FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.id = time_entries.employee_id
      AND employees.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.id = time_entries.employee_id
      AND employees.user_id = auth.uid()
    )
  );

-- Admins can delete all time entries
CREATE POLICY "Admins can delete all time entries"
  ON time_entries FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.user_id = auth.uid()
      AND employees.is_admin = true
    )
  );

-- Users can delete their own time entries
CREATE POLICY "Users can delete own time entries"
  ON time_entries FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees
      WHERE employees.id = time_entries.employee_id
      AND employees.user_id = auth.uid()
    )
  );

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
CREATE TRIGGER update_employees_updated_at
  BEFORE UPDATE ON employees
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_time_entries_updated_at
  BEFORE UPDATE ON time_entries
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
