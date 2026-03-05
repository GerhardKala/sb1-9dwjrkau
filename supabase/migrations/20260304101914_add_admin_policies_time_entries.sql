/*
  # Add Admin Policies for Time Entries and On-Call Duties

  1. Changes
    - Add admin policies for time_entries table (SELECT, INSERT, UPDATE, DELETE)
    - Add admin policies for on_call_duties table (SELECT, INSERT, UPDATE, DELETE)
    - Admins can manage all employees' time entries and on-call duties

  2. Security
    - Maintains existing user policies (users can only manage their own data)
    - Adds parallel admin policies (admins can manage all data)
    - Uses JWT app_metadata to check admin status
*/

-- Add admin policies for time_entries
CREATE POLICY "Admins can view all time entries"
  ON time_entries FOR SELECT
  TO authenticated
  USING (
    COALESCE(
      (auth.jwt()->'app_metadata'->>'is_admin')::boolean,
      false
    ) = true
  );

CREATE POLICY "Admins can insert all time entries"
  ON time_entries FOR INSERT
  TO authenticated
  WITH CHECK (
    COALESCE(
      (auth.jwt()->'app_metadata'->>'is_admin')::boolean,
      false
    ) = true
  );

CREATE POLICY "Admins can update all time entries"
  ON time_entries FOR UPDATE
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

CREATE POLICY "Admins can delete all time entries"
  ON time_entries FOR DELETE
  TO authenticated
  USING (
    COALESCE(
      (auth.jwt()->'app_metadata'->>'is_admin')::boolean,
      false
    ) = true
  );

-- Add admin policies for on_call_duties
CREATE POLICY "Admins can view all on call duties"
  ON on_call_duties FOR SELECT
  TO authenticated
  USING (
    COALESCE(
      (auth.jwt()->'app_metadata'->>'is_admin')::boolean,
      false
    ) = true
  );

CREATE POLICY "Admins can insert all on call duties"
  ON on_call_duties FOR INSERT
  TO authenticated
  WITH CHECK (
    COALESCE(
      (auth.jwt()->'app_metadata'->>'is_admin')::boolean,
      false
    ) = true
  );

CREATE POLICY "Admins can update all on call duties"
  ON on_call_duties FOR UPDATE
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

CREATE POLICY "Admins can delete all on call duties"
  ON on_call_duties FOR DELETE
  TO authenticated
  USING (
    COALESCE(
      (auth.jwt()->'app_metadata'->>'is_admin')::boolean,
      false
    ) = true
  );
