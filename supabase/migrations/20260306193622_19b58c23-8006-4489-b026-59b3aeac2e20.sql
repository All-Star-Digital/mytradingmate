
ALTER TABLE public.health_supplements
ADD COLUMN product_size text NOT NULL DEFAULT '',
ADD COLUMN serves_per_product integer NULL,
ADD COLUMN cost numeric NOT NULL DEFAULT 0,
ADD COLUMN serves_per_day integer NULL,
ADD COLUMN website text NOT NULL DEFAULT '',
ADD COLUMN in_stock integer NOT NULL DEFAULT 0;
