/*
  # Add Document Upload Support for Time Entries

  1. Changes to time_entries table
    - Add `document_url` column to store uploaded confirmation documents for sick leave and care leave

  2. Storage
    - Create a new storage bucket for medical and care leave documents
    - Configure RLS policies for secure document access

  3. Security
    - Employees can only upload/access their own documents
    - Admins can access all documents for reporting purposes
*/

-- Add document_url column to time_entries
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'time_entries' AND column_name = 'document_url'
  ) THEN
    ALTER TABLE time_entries ADD COLUMN document_url text;
  END IF;
END $$;

-- Create storage bucket for documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('time-entry-documents', 'time-entry-documents', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS Policies

-- Allow authenticated users to upload their own documents
CREATE POLICY "Users can upload own time entry documents"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'time-entry-documents' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- Allow users to view their own documents
CREATE POLICY "Users can view own time entry documents"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'time-entry-documents' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- Allow admins to view all documents
CREATE POLICY "Admins can view all time entry documents"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'time-entry-documents' AND
    (
      SELECT raw_app_meta_data->>'is_admin' = 'true'
      FROM auth.users
      WHERE id = auth.uid()
    )
  );

-- Allow users to delete their own documents
CREATE POLICY "Users can delete own time entry documents"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'time-entry-documents' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );
