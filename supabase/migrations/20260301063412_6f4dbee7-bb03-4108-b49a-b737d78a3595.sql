
-- Admin calendar events (manual events like Black Friday, promotions, etc.)
CREATE TABLE public.admin_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  event_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  color TEXT NOT NULL DEFAULT 'hsl(142, 71%, 45%)',
  icon TEXT NOT NULL DEFAULT '📅',
  category TEXT NOT NULL DEFAULT 'General',
  is_recurring BOOLEAN NOT NULL DEFAULT false,
  recurrence_frequency TEXT NOT NULL DEFAULT 'yearly',
  reminder_days_before INTEGER NOT NULL DEFAULT 3,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage admin_events"
  ON public.admin_events FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Admin tasks (manual or AI-generated task management)
CREATE TABLE public.admin_tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'todo',
  priority TEXT NOT NULL DEFAULT 'medium',
  category TEXT NOT NULL DEFAULT 'General',
  due_date DATE,
  completed_at TIMESTAMPTZ,
  is_recurring BOOLEAN NOT NULL DEFAULT false,
  recurrence_frequency TEXT NOT NULL DEFAULT 'daily',
  recurrence_next_date DATE,
  is_automated BOOLEAN NOT NULL DEFAULT false,
  automation_prompt TEXT NOT NULL DEFAULT '',
  parent_task_id UUID REFERENCES public.admin_tasks(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage admin_tasks"
  ON public.admin_tasks FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Task automation templates (predefined recurring AI task flows)
CREATE TABLE public.admin_task_automations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  prompt TEXT NOT NULL DEFAULT '',
  frequency TEXT NOT NULL DEFAULT 'daily',
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_run_at TIMESTAMPTZ,
  next_run_at TIMESTAMPTZ,
  category TEXT NOT NULL DEFAULT 'General',
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_task_automations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage admin_task_automations"
  ON public.admin_task_automations FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
