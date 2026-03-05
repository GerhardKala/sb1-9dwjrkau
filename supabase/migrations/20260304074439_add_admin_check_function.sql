/*
  # Add Admin Check Function and Policies

  ## Problem
  Direct admin checks in RLS policies cause infinite recursion when querying
  the employees table from within employees table policies.

  ## Solution
  1. Store admin status in auth.users metadata (raw_app_meta_data)
  2. Check admin status via auth.jwt() function instead of querying employees table
  3. Create a helper function to safely check admin status

  ## New Approach
  - Admin flag will be set in user metadata when employee is created/updated
  - RLS policies check metadata instead of database table
  - No recursion because we're not querying employees from employees policies

  ## Changes
  1. Create function to sync admin status to user metadata
  2. Create trigger to automatically sync when employee record changes
  3. Add admin policies that use metadata checks
*/

-- Function to update user metadata when employee admin status changes
CREATE OR REPLACE FUNCTION sync_admin_status_to_metadata()
RETURNS TRIGGER AS $$
BEGIN
  -- Update the user's metadata with their admin status
  UPDATE auth.users
  SET raw_app_meta_data = 
    COALESCE(raw_app_meta_data, '{}'::jsonb) || 
    jsonb_build_object('is_admin', NEW.is_admin)
  WHERE id = NEW.user_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to sync admin status whenever employee record is inserted or updated
DROP TRIGGER IF EXISTS sync_admin_metadata_trigger ON employees;
CREATE TRIGGER sync_admin_metadata_trigger
  AFTER INSERT OR UPDATE OF is_admin ON employees
  FOR EACH ROW
  EXECUTE FUNCTION sync_admin_status_to_metadata();

-- Sync existing admin statuses to metadata
UPDATE auth.users u
SET raw_app_meta_data = 
  COALESCE(raw_app_meta_data, '{}'::jsonb) || 
  jsonb_build_object('is_admin', e.is_admin)
FROM employees e
WHERE u.id = e.user_id;

-- Now create admin policies using metadata checks (no recursion!)

-- Admin policies for employees table
CREATE POLICY "Admins can view all employees"
  ON employees FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  );

CREATE POLICY "Admins can insert employees"
  ON employees FOR INSERT
  TO authenticated
  WITH CHECK (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  );

CREATE POLICY "Admins can update employees"
  ON employees FOR UPDATE
  TO authenticated
  USING (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  )
  WITH CHECK (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  );

CREATE POLICY "Admins can delete employees"
  ON employees FOR DELETE
  TO authenticated
  USING (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  );

-- Admin policies for time_entries table
CREATE POLICY "Admins can view all time entries"
  ON time_entries FOR SELECT
  TO authenticated
  USING (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  );

CREATE POLICY "Admins can insert time entries"
  ON time_entries FOR INSERT
  TO authenticated
  WITH CHECK (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  );

CREATE POLICY "Admins can update time entries"
  ON time_entries FOR UPDATE
  TO authenticated
  USING (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  )
  WITH CHECK (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  );

CREATE POLICY "Admins can delete time entries"
  ON time_entries FOR DELETE
  TO authenticated
  USING (
    COALESCE((auth.jwt()->>'raw_app_meta_data')::jsonb->>'is_admin', 'false')::boolean = true
  );