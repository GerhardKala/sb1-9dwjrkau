/*
  # Add On-Call Duty Times Table

  1. New Tables
    - `on_call_duties`
      - `id` (uuid, primary key) - Unique identifier for each on-call duty entry
      - `employee_id` (uuid, foreign key) - References the employee
      - `date` (date) - The date of the on-call duty
      - `start_time` (time) - Start time of the on-call duty
      - `end_time` (time) - End time of the on-call duty
      - `created_at` (timestamptz) - When the entry was created
      - `updated_at` (timestamptz) - When the entry was last updated

  2. Security
    - Enable RLS on `on_call_duties` table
    - Add policy for employees to read their own on-call duties
    - Add policy for employees to insert their own on-call duties
    - Add policy for employees to update their own on-call duties
    - Add policy for employees to delete their own on-call duties
    - Add policy for admins to read all on-call duties
    - Add policy for admins to manage all on-call duties

  3. Indexes
    - Add index on employee_id for faster lookups
    - Add index on date for faster date-based queries
*/

CREATE TABLE IF NOT EXISTS on_call_duties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT valid_time_range CHECK (end_time > start_time)
);

ALTER TABLE on_call_duties ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_on_call_duties_employee_id ON on_call_duties(employee_id);
CREATE INDEX IF NOT EXISTS idx_on_call_duties_date ON on_call_duties(date);

CREATE POLICY "Employees can view own on-call duties"
  ON on_call_duties FOR SELECT
  TO authenticated
  USING (employee_id IN (
    SELECT id FROM employees WHERE user_id = auth.uid()
  ));

CREATE POLICY "Employees can insert own on-call duties"
  ON on_call_duties FOR INSERT
  TO authenticated
  WITH CHECK (employee_id IN (
    SELECT id FROM employees WHERE user_id = auth.uid()
  ));

CREATE POLICY "Employees can update own on-call duties"
  ON on_call_duties FOR UPDATE
  TO authenticated
  USING (employee_id IN (
    SELECT id FROM employees WHERE user_id = auth.uid()
  ))
  WITH CHECK (employee_id IN (
    SELECT id FROM employees WHERE user_id = auth.uid()
  ));

CREATE POLICY "Employees can delete own on-call duties"
  ON on_call_duties FOR DELETE
  TO authenticated
  USING (employee_id IN (
    SELECT id FROM employees WHERE user_id = auth.uid()
  ));

CREATE POLICY "Admins can view all on-call duties"
  ON on_call_duties FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  );

CREATE POLICY "Admins can insert all on-call duties"
  ON on_call_duties FOR INSERT
  TO authenticated
  WITH CHECK (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  );

CREATE POLICY "Admins can update all on-call duties"
  ON on_call_duties FOR UPDATE
  TO authenticated
  USING (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  )
  WITH CHECK (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  );

CREATE POLICY "Admins can delete all on-call duties"
  ON on_call_duties FOR DELETE
  TO authenticated
  USING (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  );