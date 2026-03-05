/*
  # Remove unique constraint from on_call_duties

  1. Changes
    - Drop the unique constraint on (employee_id, date) to allow multiple on-call duties per day
    - This enables employees to have multiple on-call time periods on the same day
  
  2. Notes
    - Employees can now add on-call duties before, during, or after their regular work hours
*/

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'on_call_duties_employee_id_date_key'
  ) THEN
    ALTER TABLE on_call_duties DROP CONSTRAINT on_call_duties_employee_id_date_key;
  END IF;
END $$;