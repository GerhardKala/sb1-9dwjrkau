/*
  # Add Month Closure Tracking

  1. New Tables
    - `month_closures`
      - `id` (uuid, primary key)
      - `employee_id` (uuid, foreign key to employees)
      - `year` (integer)
      - `month` (integer, 1-12)
      - `closed_at` (timestamptz)
      - `closed_by` (uuid, reference to auth.users)
      - `is_locked` (boolean, default true)
      - `unlocked_at` (timestamptz, nullable)
      - `unlocked_by` (uuid, nullable, reference to auth.users)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `month_closures` table
    - Add policy for employees to view their own closures
    - Add policy for employees to create their own closures
    - Add policy for admins to view all closures
    - Add policy for admins to unlock closures

  3. Constraints
    - Unique constraint on (employee_id, year, month)
*/

CREATE TABLE IF NOT EXISTS month_closures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid REFERENCES employees(id) ON DELETE CASCADE NOT NULL,
  year integer NOT NULL,
  month integer NOT NULL CHECK (month >= 1 AND month <= 12),
  closed_at timestamptz DEFAULT now(),
  closed_by uuid REFERENCES auth.users(id) NOT NULL,
  is_locked boolean DEFAULT true NOT NULL,
  unlocked_at timestamptz,
  unlocked_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(employee_id, year, month)
);

-- Enable RLS
ALTER TABLE month_closures ENABLE ROW LEVEL SECURITY;

-- Employees can view their own month closures
CREATE POLICY "Employees can view own month closures"
  ON month_closures FOR SELECT
  TO authenticated
  USING (
    employee_id IN (
      SELECT id FROM employees WHERE user_id = auth.uid()
    )
  );

-- Employees can create their own month closures
CREATE POLICY "Employees can create own month closures"
  ON month_closures FOR INSERT
  TO authenticated
  WITH CHECK (
    employee_id IN (
      SELECT id FROM employees WHERE user_id = auth.uid()
    )
    AND closed_by = auth.uid()
  );

-- Admins can view all month closures
CREATE POLICY "Admins can view all month closures"
  ON month_closures FOR SELECT
  TO authenticated
  USING (
    (auth.jwt()->>'email')::text IN (
      SELECT email FROM employees WHERE is_admin = true
    )
  );

-- Admins can update month closures to unlock them
CREATE POLICY "Admins can unlock month closures"
  ON month_closures FOR UPDATE
  TO authenticated
  USING (
    (auth.jwt()->>'email')::text IN (
      SELECT email FROM employees WHERE is_admin = true
    )
  )
  WITH CHECK (
    (auth.jwt()->>'email')::text IN (
      SELECT email FROM employees WHERE is_admin = true
    )
  );

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_month_closures_employee_year_month 
  ON month_closures(employee_id, year, month);

-- Create function to check if a month is locked for an employee
CREATE OR REPLACE FUNCTION is_month_locked(
  p_employee_id uuid,
  p_year integer,
  p_month integer
) RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM month_closures
    WHERE employee_id = p_employee_id
      AND year = p_year
      AND month = p_month
      AND is_locked = true
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
