/*
  # Fix JWT Metadata Path in Admin Policies

  1. Changes
    - Update all admin policies to use correct JWT path: app_metadata instead of raw_app_meta_data
    - Supabase JWT structure uses app_metadata at the root level
    
  2. Security
    - Maintains restrictive RLS policies
    - Only users with is_admin=true in JWT can access admin features
*/

-- Drop existing admin policies
DROP POLICY IF EXISTS "Admins can view all employees" ON employees;
DROP POLICY IF EXISTS "Admins can insert employees" ON employees;
DROP POLICY IF EXISTS "Admins can update employees" ON employees;
DROP POLICY IF EXISTS "Admins can delete employees" ON employees;

-- Recreate with correct JWT path
CREATE POLICY "Admins can view all employees"
  ON employees FOR SELECT
  TO authenticated
  USING (
    COALESCE(
      (auth.jwt()->'app_metadata'->>'is_admin')::boolean,
      false
    ) = true
  );

CREATE POLICY "Admins can insert employees"
  ON employees FOR INSERT
  TO authenticated
  WITH CHECK (
    COALESCE(
      (auth.jwt()->'app_metadata'->>'is_admin')::boolean,
      false
    ) = true
  );

CREATE POLICY "Admins can update employees"
  ON employees FOR UPDATE
  TO authenticated
  USING (
    COALESCE(
      (auth.jwt()->'app_metadata'->>'is_admin')::boolean,
      false
    ) = true
  )
  WITH CHECK (
    COALESCE(
      (auth.jwt()->'app_metadata'->>'is_admin')::boolean,
      false
    ) = true
  );

CREATE POLICY "Admins can delete employees"
  ON employees FOR DELETE
  TO authenticated
  USING (
    COALESCE(
      (auth.jwt()->'app_metadata'->>'is_admin')::boolean,
      false
    ) = true
  );