CREATE OR REPLACE FUNCTION public.surveillance_overview()
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
SELECT jsonb_build_object(
 'synced_at', now(),
 'stats', (SELECT jsonb_build_object('total', count(*), 'fires', count(*) FILTER (WHERE fire), 'floods', count(*) FILTER (WHERE flood), 'false_alerts', count(*) FILTER (WHERE false_alert = true), 'unreviewed', count(*) FILTER (WHERE false_alert IS NULL)) FROM public.detections),
 'trend', COALESCE((SELECT jsonb_agg(t ORDER BY t.day) FROM (SELECT created_at::date AS day, count(*) AS total, count(*) FILTER (WHERE fire) AS fires, count(*) FILTER (WHERE flood) AS floods FROM public.detections WHERE created_at >= now() - interval '30 days' GROUP BY created_at::date) t), '[]'::jsonb),
 'camera', (SELECT jsonb_build_object('configured', camera_url IS NOT NULL AND camera_url <> '', 'enabled', enabled, 'checked_at', camera_checked_at, 'ok', camera_ok, 'last_run_at', last_run_at) FROM public.monitor_settings WHERE id = 1),
 'ai', COALESCE((SELECT jsonb_build_object('checked_at', ai_checked_at, 'ok', ai_ok) FROM public.system_health WHERE id = 1), jsonb_build_object('checked_at', NULL, 'ok', NULL))
);
$function$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;