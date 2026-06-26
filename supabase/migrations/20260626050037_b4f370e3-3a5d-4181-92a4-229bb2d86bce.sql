-- Attach the existing guard function as a BEFORE UPDATE trigger on profiles
-- so non-service_role callers cannot modify subscription/premium columns.
DROP TRIGGER IF EXISTS trg_prevent_profile_subscription_self_upgrade ON public.profiles;

CREATE TRIGGER trg_prevent_profile_subscription_self_upgrade
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.prevent_profile_subscription_self_upgrade();