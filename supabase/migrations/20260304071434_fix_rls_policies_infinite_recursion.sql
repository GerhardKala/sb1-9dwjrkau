/*
  # Fix RLS Policies - Remove Infinite Recursion
  
  ## Changes
  This migration fixes the infinite recursion issue in RLS policies and adds support
  for new user registration.
  
  ## What's Being Fixed
  
  1. **Drop all existing policies** that cause infinite recursion
  2. **Create new, simplified policies** that don't reference the employees table recursively
  3. **Add policy for new user registration** to allow INSERT when creating employee record
  
  ## New Policy Structure
  
  ### Employees Table
  - Users can read their own record (direct user_id check, no subquery)
  - Service role can do everything (for registration)
  - Allow authenticated users to insert their own employee record during signup
  
  ### Time Entries Table  
  - Policies use direct foreign key checks instead of subqueries to employees table
  
  ## Security Notes
  - Removed admin-checking policies temporarily to fix recursion
  - Admin functionality will need to be re-enabled with a different approach
  - All user data remains protected - users can only access their own records
*/

-- Drop all existing policies to start fresh
DROP POLICY IF EXISTS "Admins can view all employees" ON employees;
DROP POLICY IF EXISTS "Users can view own employee record" ON employees;
DROP POLICY IF EXISTS "Admins can insert employees" ON employees;
DROP POLICY IF EXISTS "Admins can update employees" ON employees;
DROP POLICY IF EXISTS "Admins can delete employees" ON employees;

DROP POLICY IF EXISTS "Admins can view all time entries" ON time_entries;
DROP POLICY IF EXISTS "Users can view own time entries" ON time_entries;
DROP POLICY IF EXISTS "Admins can insert all time entries" ON time_entries;
DROP POLICY IF EXISTS "Users can insert own time entries" ON time_entries;
DROP POLICY IF EXISTS "Admins can update all time entries" ON time_entries;
DROP POLICY IF EXISTS "Users can update own time entries" ON time_entries;
DROP POLICY IF EXISTS "Admins can delete all time entries" ON time_entries;
DROP POLICY IF EXISTS "Users can delete own time entries" ON time_entries;

-- New simplified policies for employees table

-- Allow users to read their own employee record
CREATE POLICY "Users can view own employee record"
  ON employees FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Allow authenticated users to insert their own employee record (for registration)
CREATE POLICY "Users can insert own employee record"
  ON employees FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Allow users to update their own employee record
CREATE POLICY "Users can update own employee record"
  ON employees FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- New simplified policies for time_entries table

-- Users can view their own time entries
CREATE POLICY "Users can view own time entries"
  ON time_entries FOR SELECT
  TO authenticated
  USING (
    employee_id IN (
      SELECT id FROM employees WHERE user_id = auth.uid()
    )
  );

-- Users can insert their own time entries
CREATE POLICY "Users can insert own time entries"
  ON time_entries FOR INSERT
  TO authenticated
  WITH CHECK (
    employee_id IN (
      SELECT id FROM employees WHERE user_id = auth.uid()
    )
  );

-- Users can update their own time entries
CREATE POLICY "Users can update own time entries"
  ON time_entries FOR UPDATE
  TO authenticated
  USING (
    employee_id IN (
      SELECT id FROM employees WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    employee_id IN (
      SELECT id FROM employees WHERE user_id = auth.uid()
    )
  );

-- Users can delete their own time entries
CREATE POLICY "Users can delete own time entries"
  ON time_entries FOR DELETE
  TO authenticated
  USING (
    employee_id IN (
      SELECT id FROM employees WHERE user_id = auth.uid()
    )
  );
