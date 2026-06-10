
CREATE TABLE public.admin_reference_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list_type text NOT NULL,
  value text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(list_type, value)
);

ALTER TABLE public.admin_reference_lists ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage reference lists"
  ON public.admin_reference_lists FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated users can view reference lists"
  ON public.admin_reference_lists FOR SELECT
  TO authenticated
  USING (true);

-- Seed default data
INSERT INTO public.admin_reference_lists (list_type, value) VALUES
  ('college', 'College of Engineering'),
  ('college', 'College of Science'),
  ('college', 'College of Medicine and Health Sciences'),
  ('college', 'College of Information Technology'),
  ('college', 'College of Business and Economics'),
  ('college', 'College of Education'),
  ('college', 'College of Humanities and Social Sciences'),
  ('college', 'College of Law'),
  ('college', 'College of Food and Agriculture'),
  ('department', 'Department of Computer Science and Software Engineering'),
  ('department', 'Department of Electrical Engineering'),
  ('department', 'Department of Mechanical Engineering'),
  ('department', 'Department of Civil and Environmental Engineering'),
  ('department', 'Department of Chemical and Petroleum Engineering'),
  ('dean', 'Prof. Mohamed Al-Mualla'),
  ('religious_phrase', 'In the name of God'),
  ('religious_phrase', 'Bismillah'),
  ('religious_phrase', 'Alhamdulillah'),
  ('religious_phrase', 'Praise be to Allah'),
  ('religious_phrase', 'Peace be upon him'),
  ('declaration_template', 'I, [Name], hereby declare that this thesis entitled "[Title]" is my own original work. I further declare that I have not previously submitted this work, either in whole or in part, for a degree at this or any other institution.');
