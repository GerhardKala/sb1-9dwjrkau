/*
  # Add Care Leave Status Constraint

  1. Changes
    - Update check constraint on time_entries.status to include 'care_leave'
    - This allows tracking of Pflegefreistellung (care leave days)

  2. Notes
    - Status field is text type with check constraint
    - Existing statuses: work, vacation, sick, homeoffice
    - New status: care_leave
*/

DO $$
BEGIN
  -- Drop existing constraint if it exists
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'time_entries_status_check'
  ) THEN
    ALTER TABLE time_entries DROP CONSTRAINT time_entries_status_check;
  END IF;

  -- Add updated constraint with care_leave
  ALTER TABLE time_entries ADD CONSTRAINT time_entries_status_check 
    CHECK (status IN ('work', 'vacation', 'sick', 'homeoffice', 'care_leave'));
END $$;