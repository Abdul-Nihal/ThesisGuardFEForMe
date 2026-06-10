
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS college text,
ADD COLUMN IF NOT EXISTS department text,
ADD COLUMN IF NOT EXISTS student_id text;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, email, college, department, student_id, university)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    NEW.raw_user_meta_data->>'college',
    NEW.raw_user_meta_data->>'department',
    NEW.raw_user_meta_data->>'student_id',
    NEW.raw_user_meta_data->>'college'
  );
  RETURN NEW;
END;
$function$;
