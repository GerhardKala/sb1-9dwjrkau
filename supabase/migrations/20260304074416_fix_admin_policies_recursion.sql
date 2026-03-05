/*
  # Fix Admin Policies - Remove Infinite Recursion

  ## Problem
  The admin policies created previously cause infinite recursion because they query
  the employees table while being policies ON the employees table.

  ## Solution
  Drop the recursive admin policies and implement admin functionality differently.
  For now, we'll use a simpler approach where admins must use the service role key
  for admin operations, or we store admin status in auth metadata.

  ## Changes
  1. Drop all admin policies that cause recursion
  2. Keep only the basic user policies that allow users to see their own data
  3. Admin functionality will be handled via service role or metadata checks

  ## Security Notes
  - Users can only see their own employee record
  - Users can only manage their own time entries
  - Admin operations will need special handling in the application layer
*/

-- Drop all admin policies that cause infinite recursion
DROP POLICY IF EXISTS "Admins can view all employees" ON employees;
DROP POLICY IF EXISTS "Admins can insert employees" ON employees;
DROP POLICY IF EXISTS "Admins can update employees" ON employees;
DROP POLICY IF EXISTS "Admins can delete employees" ON employees;

DROP POLICY IF EXISTS "Admins can view all time entries" ON time_entries;
DROP POLICY IF EXISTS "Admins can insert time entries" ON time_entries;
DROP POLICY IF EXISTS "Admins can update time entries" ON time_entries;
DROP POLICY IF EXISTS "Admins can delete time entries" ON time_entries;