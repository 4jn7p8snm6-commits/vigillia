ALTER POLICY "Public approximate camera events" ON public.detection_map_events
USING (
  kind IN ('wildfires', 'floods')
  AND observed_at >= now() - interval '30 days'
  AND observed_at <= now()
  AND latitude BETWEEN -90 AND 90
  AND longitude BETWEEN -180 AND 180
  AND latitude = round(latitude::numeric, 2)::double precision
  AND longitude = round(longitude::numeric, 2)::double precision
);
