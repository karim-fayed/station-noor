-- ============================================================================
-- Migration: 20261223_field_monitoring_system.sql
-- Description: Lightweight, SQL-Server-portable Field Monitoring &
--              Pre-Contract Franchise Evaluation system (Zero Free-Tier Bloat).
-- ============================================================================

BEGIN;

-- 1. Inspector <-> Station Assignments (optional scoping for field inspectors)
CREATE TABLE IF NOT EXISTS public.inspector_station_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inspector_id UUID NOT NULL REFERENCES public.admin_users(id) ON DELETE CASCADE,
  station_id UUID NOT NULL REFERENCES public.stations(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (inspector_id, station_id)
);

CREATE INDEX IF NOT EXISTS idx_inspector_assignments_inspector
  ON public.inspector_station_assignments (inspector_id);

-- 2. Periodic / Surprise Field Inspections (97-item checklist, 1 row per visit)
CREATE TABLE IF NOT EXISTS public.field_inspections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES public.stations(id) ON DELETE CASCADE,
  inspector_id UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  inspector_name TEXT NOT NULL,
  visit_type TEXT NOT NULL DEFAULT 'periodic', -- periodic | surprise | follow_up | reopen
  station_category TEXT DEFAULT 'ب',           -- أ1 | أ2 | ب | ج | د
  operation_type TEXT,                         -- COCO | Franchise | Partners
  visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
  compliance_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  total_applicable INTEGER NOT NULL DEFAULT 0,
  compliant_count INTEGER NOT NULL DEFAULT 0,
  non_compliant_count INTEGER NOT NULL DEFAULT 0,
  critical_count INTEGER NOT NULL DEFAULT 0,
  high_count INTEGER NOT NULL DEFAULT 0,
  medium_count INTEGER NOT NULL DEFAULT 0,
  low_count INTEGER NOT NULL DEFAULT 0,
  licenses_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  answers_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  summary_notes TEXT,
  inspector_signature TEXT,                    -- lightweight SVG/data URL
  approver_signature TEXT,
  approval_status TEXT NOT NULL DEFAULT 'submitted', -- submitted | supervisor_approved | approved | rejected
  approved_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  gps_lat NUMERIC(10,6),
  gps_lng NUMERIC(10,6),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_field_inspections_station
  ON public.field_inspections (station_id, visit_date DESC);

CREATE INDEX IF NOT EXISTS idx_field_inspections_status
  ON public.field_inspections (approval_status, created_at DESC);

-- 3. Non-Compliant Findings Only (CAPA tracking without 97-row bloat)
CREATE TABLE IF NOT EXISTS public.field_monitoring_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id UUID NOT NULL REFERENCES public.field_inspections(id) ON DELETE CASCADE,
  station_id UUID NOT NULL REFERENCES public.stations(id) ON DELETE CASCADE,
  item_number INTEGER NOT NULL,
  section TEXT NOT NULL,
  item_title TEXT NOT NULL,
  severity TEXT NOT NULL,                      -- جسيمة | عالية | متوسطة | منخفضة
  evidence_note TEXT,
  photo_url TEXT,
  corrective_deadline TEXT,
  responsible_party TEXT,
  due_date DATE,
  closure_status TEXT NOT NULL DEFAULT 'open', -- open | in_progress | closed
  closed_at TIMESTAMPTZ,
  closed_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_findings_open
  ON public.field_monitoring_findings (closure_status, severity);

-- 4. Pre-Contract Franchise / New Station Evaluations (76-item + equipment + 50% rule)
CREATE TABLE IF NOT EXISTS public.pre_contract_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_name TEXT NOT NULL,
  administrative_region TEXT,
  region TEXT NOT NULL,
  sub_region TEXT,
  latitude NUMERIC(10,6),
  longitude NUMERIC(10,6),
  station_category TEXT DEFAULT 'ب',
  operator_name TEXT,
  operator_cr TEXT,
  evaluator_id UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  evaluator_name TEXT NOT NULL,
  visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
  station_weighted_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  operator_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  blockers_count INTEGER NOT NULL DEFAULT 0,
  conditions_count INTEGER NOT NULL DEFAULT 0,
  rehab_count INTEGER NOT NULL DEFAULT 0,
  auto_decision TEXT NOT NULL DEFAULT 'pending', -- eligible | conditional | rejected | pending
  final_recommendation TEXT,
  estimated_rehab_cost NUMERIC(12,2),
  estimated_rehab_days INTEGER,
  equipment_json JSONB NOT NULL DEFAULT '{"pumps":[],"tanks":[]}'::jsonb,
  operator_eval_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  answers_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  evaluator_signature TEXT,
  promoted_station_id UUID REFERENCES public.stations(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pre_contract_decision
  ON public.pre_contract_evaluations (auto_decision, created_at DESC);

-- 5. Enable RLS & strict policies (Zero anon access)
ALTER TABLE public.inspector_station_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.field_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.field_monitoring_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pre_contract_evaluations ENABLE ROW LEVEL SECURITY;

-- Assignments policies
DROP POLICY IF EXISTS "Admins manage inspector assignments" ON public.inspector_station_assignments;
CREATE POLICY "Admins manage inspector assignments"
ON public.inspector_station_assignments FOR ALL TO authenticated
USING (public.is_owner() OR public.is_admin() OR inspector_id = (select auth.uid()))
WITH CHECK (public.is_owner() OR public.is_admin());

-- Field Inspections policies
DROP POLICY IF EXISTS "Staff read field inspections" ON public.field_inspections;
CREATE POLICY "Staff read field inspections"
ON public.field_inspections FOR SELECT TO authenticated
USING (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('view_field_monitoring')
  OR inspector_id = (select auth.uid())
);

DROP POLICY IF EXISTS "Inspectors insert field inspections" ON public.field_inspections;
CREATE POLICY "Inspectors insert field inspections"
ON public.field_inspections FOR INSERT TO authenticated
WITH CHECK (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('conduct_inspection')
);

DROP POLICY IF EXISTS "Admins update field inspections" ON public.field_inspections;
CREATE POLICY "Admins update field inspections"
ON public.field_inspections FOR UPDATE TO authenticated
USING (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('approve_inspection')
)
WITH CHECK (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('approve_inspection')
);

DROP POLICY IF EXISTS "Owners delete field inspections" ON public.field_inspections;
CREATE POLICY "Owners delete field inspections"
ON public.field_inspections FOR DELETE TO authenticated
USING (public.is_owner() OR public.has_permission('approve_inspection'));

-- Findings policies
DROP POLICY IF EXISTS "Staff read findings" ON public.field_monitoring_findings;
CREATE POLICY "Staff read findings"
ON public.field_monitoring_findings FOR SELECT TO authenticated
USING (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('view_field_monitoring')
  OR public.has_permission('conduct_inspection')
);

DROP POLICY IF EXISTS "Staff insert findings" ON public.field_monitoring_findings;
CREATE POLICY "Staff insert findings"
ON public.field_monitoring_findings FOR INSERT TO authenticated
WITH CHECK (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('conduct_inspection')
);

DROP POLICY IF EXISTS "Staff update findings" ON public.field_monitoring_findings;
CREATE POLICY "Staff update findings"
ON public.field_monitoring_findings FOR UPDATE TO authenticated
USING (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('conduct_inspection')
  OR public.has_permission('approve_inspection')
)
WITH CHECK (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('conduct_inspection')
  OR public.has_permission('approve_inspection')
);

-- Pre-contract evaluations policies
DROP POLICY IF EXISTS "Staff read pre_contract" ON public.pre_contract_evaluations;
CREATE POLICY "Staff read pre_contract"
ON public.pre_contract_evaluations FOR SELECT TO authenticated
USING (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('view_field_monitoring')
  OR evaluator_id = (select auth.uid())
);

DROP POLICY IF EXISTS "Staff insert pre_contract" ON public.pre_contract_evaluations;
CREATE POLICY "Staff insert pre_contract"
ON public.pre_contract_evaluations FOR INSERT TO authenticated
WITH CHECK (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('conduct_inspection')
);

DROP POLICY IF EXISTS "Admins update pre_contract" ON public.pre_contract_evaluations;
CREATE POLICY "Admins update pre_contract"
ON public.pre_contract_evaluations FOR UPDATE TO authenticated
USING (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('approve_inspection')
)
WITH CHECK (
  public.is_owner()
  OR public.is_admin()
  OR public.has_permission('approve_inspection')
);

-- 6. Storage bucket for compressed evidence photos (<= 100 KB each)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'field-monitoring-evidence',
  'field-monitoring-evidence',
  false,
  524288,
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Authenticated upload monitoring evidence" ON storage.objects;
CREATE POLICY "Authenticated upload monitoring evidence"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'field-monitoring-evidence');

DROP POLICY IF EXISTS "Authenticated read monitoring evidence" ON storage.objects;
CREATE POLICY "Authenticated read monitoring evidence"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'field-monitoring-evidence');

COMMIT;
