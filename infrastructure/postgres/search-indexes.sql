CREATE EXTENSION IF NOT EXISTS "pg_trgm";

CREATE OR REPLACE FUNCTION immutable_text_array_to_string(arr text[])
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT COALESCE(array_to_string(arr, ' '), '');
$$;

CREATE INDEX IF NOT EXISTS "SearchIndexEntry_search_vector_idx"
ON "SearchIndexEntry"
USING GIN (
  to_tsvector(
    'simple',
    coalesce("title", '') || ' ' ||
    coalesce("subtitle", '') || ' ' ||
    coalesce("description", '') || ' ' ||
    coalesce("badge", '') || ' ' ||
    coalesce("categorySlug", '') || ' ' ||
    coalesce("city", '') || ' ' ||
    immutable_text_array_to_string("tags")
  )
);

CREATE INDEX IF NOT EXISTS "SearchIndexEntry_tags_array_gin_idx"
ON "SearchIndexEntry" USING GIN ("tags");

CREATE INDEX IF NOT EXISTS "SearchIndexEntry_title_trgm_idx"
ON "SearchIndexEntry" USING GIN (lower("title") gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "SearchIndexEntry_subtitle_trgm_idx"
ON "SearchIndexEntry" USING GIN (lower("subtitle") gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "SearchIndexEntry_description_trgm_idx"
ON "SearchIndexEntry" USING GIN (lower("description") gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "SearchIndexEntry_badge_trgm_idx"
ON "SearchIndexEntry" USING GIN (lower("badge") gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "SearchIndexEntry_tags_trgm_idx"
ON "SearchIndexEntry"
USING GIN (lower(immutable_text_array_to_string("tags")) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Category_name_trgm_idx"
ON "Category" USING GIN (lower("name") gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Product_name_trgm_idx"
ON "Product" USING GIN (lower("name") gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "VendorService_name_trgm_idx"
ON "VendorService" USING GIN (lower("name") gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Vendor_businessName_trgm_idx"
ON "Vendor" USING GIN (lower("businessName") gin_trgm_ops);
