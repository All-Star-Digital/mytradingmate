
-- User suspensions table
CREATE TABLE public.user_suspensions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  suspended_by uuid NOT NULL,
  reason text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  suspension_type text NOT NULL DEFAULT 'manual',
  created_at timestamptz NOT NULL DEFAULT now(),
  lifted_at timestamptz,
  UNIQUE (user_id, is_active)
);

ALTER TABLE public.user_suspensions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage user_suspensions"
  ON public.user_suspensions FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- User campaign assignments
CREATE TABLE public.user_campaign_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  campaign_id uuid REFERENCES public.admin_campaigns(id) ON DELETE CASCADE NOT NULL,
  assigned_by uuid NOT NULL,
  source text NOT NULL DEFAULT 'manual',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, campaign_id)
);

ALTER TABLE public.user_campaign_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage user_campaign_assignments"
  ON public.user_campaign_assignments FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Manual users added by admin
CREATE TABLE public.admin_manual_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text NOT NULL DEFAULT '',
  last_name text NOT NULL DEFAULT '',
  email text NOT NULL,
  phone text NOT NULL DEFAULT '',
  reason text NOT NULL DEFAULT '',
  added_by uuid NOT NULL,
  invited boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (email)
);

ALTER TABLE public.admin_manual_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage admin_manual_users"
  ON public.admin_manual_users FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Saved reasons for adding users
CREATE TABLE public.admin_add_user_reasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reason text NOT NULL DEFAULT '',
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reason)
);

ALTER TABLE public.admin_add_user_reasons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage admin_add_user_reasons"
  ON public.admin_add_user_reasons FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
