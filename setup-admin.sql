-- WICHTIG: Admin Delete Policies hinzufügen
-- Diese Policies ermöglichen es Admins, Zeiteinträge und Bereitschaftsdienste zu löschen

-- Policy für time_entries DELETE
CREATE POLICY IF NOT EXISTS "Admins can delete all time entries"
  ON time_entries FOR DELETE
  TO authenticated
  USING (
    COALESCE(
      (auth.jwt()->'app_metadata'->>'is_admin')::boolean,
      false
    ) = true
  );

-- Policy für on_call_duties DELETE
CREATE POLICY IF NOT EXISTS "Admins can delete all on call duties"
  ON on_call_duties FOR DELETE
  TO authenticated
  USING (
    COALESCE(
      (auth.jwt()->'app_metadata'->>'is_admin')::boolean,
      false
    ) = true
  );

-- Anleitung: Ersten Admin-Account erstellen
--
-- Option 1: Über die Supabase Console
-- 1. Gehen Sie zu https://atjzisihtfzsozvpfxkz.supabase.co
-- 2. Navigieren Sie zu "Authentication" -> "Users"
-- 3. Klicken Sie "Add user" -> "Create new user"
-- 4. Geben Sie E-Mail und Passwort ein (z.B. admin@firma.at)
-- 5. Kopieren Sie die User-ID (uuid)
-- 6. Führen Sie dann folgenden SQL-Befehl in der SQL Editor aus:

INSERT INTO employees (
  user_id,
  email,
  full_name,
  daily_target_hours,
  vacation_days_current_year,
  vacation_days_carryover,
  hours_carryover,
  is_admin
) VALUES (
  'IHRE-USER-ID-HIER',  -- Ersetzen Sie dies mit der kopierten User-ID
  'admin@firma.at',      -- Die E-Mail des Admin-Users
  'Administrator',       -- Name des Admins
  8.00,
  25.0,
  0.0,
  0.00,
  true                   -- WICHTIG: true für Admin-Rechte
);

-- Option 2: Wenn Sie bereits einen User erstellt haben
-- Aktualisieren Sie einfach einen bestehenden Mitarbeiter zu Admin:

-- UPDATE employees
-- SET is_admin = true
-- WHERE email = 'ihre-email@firma.at';
