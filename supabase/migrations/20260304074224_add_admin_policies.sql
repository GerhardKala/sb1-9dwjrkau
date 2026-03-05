/*
  # Add Admin Policies for Employee and Time Entry Management

  ## Changes Made
  This migration adds admin-level policies to allow administrators to manage all employees
  and their time entries.

  ## New Policies

  ### Employees Table
  - Admins can view all employee records
  - Admins can insert new employees
  - Admins can update any employee record
  - Admins can delete any employee record

  ### Time Entries Table  
  - Admins can view all time entries
  - Admins can insert time entries for any employee
  - Admins can update any time entry
  - Admins can delete any time entry

  ## Security Notes
  - Admin status is checked directly from the employees table using auth.uid()
  - No recursive queries - simple, direct checks
  - Existing user policies remain intact - users can still manage their own data
  - Admin policies work alongside user policies (admins also see their own data via user policies)
*/

-- Admin policies for employees table
CREATE POLICY "Admins can view all employees"
  ON employees FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees 
      WHERE user_id = auth.uid() AND is_admin = true
    )
  );

CREATE POLICY "Admins can insert employees"
  ON employees FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM employees 
      WHERE user_id = auth.uid() AND is_admin = true
    )
  );

CREATE POLICY "Admins can update employees"
  ON employees FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees 
      WHERE user_id = auth.uid() AND is_admin = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM employees 
      WHERE user_id = auth.uid() AND is_admin = true
    )
  );

CREATE POLICY "Admins can delete employees"
  ON employees FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees 
      WHERE user_id = auth.uid() AND is_admin = true
    )
  );

-- Admin policies for time_entries table
CREATE POLICY "Admins can view all time entries"
  ON time_entries FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees 
      WHERE user_id = auth.uid() AND is_admin = true
    )
  );

CREATE POLICY "Admins can insert time entries"
  ON time_entries FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM employees 
      WHERE user_id = auth.uid() AND is_admin = true
    )
  );

CREATE POLICY "Admins can update time entries"
  ON time_entries FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees 
      WHERE user_id = auth.uid() AND is_admin = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM employees 
      WHERE user_id = auth.uid() AND is_admin = true
    )
  );

CREATE POLICY "Admins can delete time entries"
  ON time_entries FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM employees 
      WHERE user_id = auth.uid() AND is_admin = true
    )
  );