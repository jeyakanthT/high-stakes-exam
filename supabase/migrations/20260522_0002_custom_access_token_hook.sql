-- W1: Custom access token hook for Supabase JWT enrichment
-- Extends user_roles with institute identity fields and creates the hook function
-- that embeds role + identity into app_metadata claims at JWT issuance time.
--
-- Manual step after applying this migration:
--   Supabase Dashboard → Authentication → Hooks → Custom Access Token
--   → set Function to: public.custom_access_token

ALTER TABLE public.user_roles
  ADD COLUMN IF NOT EXISTS institute_code text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS member_sequence text NOT NULL DEFAULT '0001';

-- Fast lookup inside the hook (called at every JWT issuance / refresh)
CREATE INDEX IF NOT EXISTS idx_user_roles_auth_user_id
  ON public.user_roles (auth_user_id);

-- Hook function: reads user_roles and adds role + identity to app_metadata.
-- If no matching row or institute_code is blank (onboarding incomplete),
-- the JWT is issued without custom claims → API returns 401 for that user.
CREATE OR REPLACE FUNCTION public.custom_access_token(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  claims    jsonb;
  user_data record;
BEGIN
  claims := event -> 'claims';

  SELECT role, institute_code, member_sequence
    INTO user_data
    FROM public.user_roles
   WHERE auth_user_id = (event ->> 'user_id')::uuid;

  IF FOUND AND user_data.institute_code <> '' THEN
    claims := jsonb_set(
      claims,
      '{app_metadata}',
      COALESCE(claims -> 'app_metadata', '{}'::jsonb) ||
      jsonb_build_object(
        'role',            user_data.role::text,
        'institute_code',  user_data.institute_code,
        'member_sequence', user_data.member_sequence
      )
    );
  END IF;

  RETURN jsonb_set(event, '{claims}', claims);
END;
$$;

-- Required: supabase_auth_admin must be able to invoke this hook
GRANT EXECUTE ON FUNCTION public.custom_access_token(jsonb) TO supabase_auth_admin;
REVOKE EXECUTE ON FUNCTION public.custom_access_token(jsonb) FROM PUBLIC;
