CREATE TABLE IF NOT EXISTS applications (
 reference TEXT PRIMARY KEY, restaurant TEXT NOT NULL, area TEXT NOT NULL, contact TEXT NOT NULL,
 phone TEXT NOT NULL, email TEXT NOT NULL, submitted TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(restaurant,area,phone,email)
);
CREATE TABLE IF NOT EXISTS owners(ref TEXT PRIMARY KEY REFERENCES applications(reference), digest TEXT UNIQUE, approved INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS customers(id SERIAL PRIMARY KEY,email TEXT UNIQUE,name TEXT,salt TEXT,verifier BYTEA);
CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY,customer INTEGER REFERENCES customers(id),expires BIGINT);
CREATE TABLE IF NOT EXISTS likes(customer INTEGER REFERENCES customers(id),story TEXT,PRIMARY KEY(customer,story));
CREATE TABLE IF NOT EXISTS campaigns(id SERIAL PRIMARY KEY, ref TEXT REFERENCES owners(ref), title TEXT, terms TEXT, start TEXT, "end" TEXT);
CREATE TABLE IF NOT EXISTS receipts(code TEXT PRIMARY KEY, campaign INTEGER REFERENCES campaigns(id), receipt TEXT, issued TEXT, owner_ref TEXT REFERENCES owners(ref), UNIQUE(owner_ref,receipt));
CREATE TABLE IF NOT EXISTS entries(id SERIAL PRIMARY KEY, code TEXT UNIQUE REFERENCES receipts(code), url TEXT UNIQUE, email TEXT, published TEXT, status TEXT DEFAULT 'Pending', created TEXT, customer INTEGER REFERENCES customers(id));
CREATE INDEX IF NOT EXISTS likes_story ON likes(story);
CREATE INDEX IF NOT EXISTS campaigns_ref ON campaigns(ref);
CREATE INDEX IF NOT EXISTS receipts_campaign ON receipts(campaign);
CREATE INDEX IF NOT EXISTS entries_customer ON entries(customer);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS google_sub TEXT UNIQUE;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS suspended BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS google_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS paused BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS admin_events (
 id BIGSERIAL PRIMARY KEY, actor INTEGER NOT NULL REFERENCES customers(id),
 category TEXT NOT NULL, target TEXT NOT NULL, decision TEXT NOT NULL,
 created TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE owners ADD COLUMN IF NOT EXISTS manager INTEGER REFERENCES customers(id);
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS asset TEXT;
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS buyer INTEGER REFERENCES customers(id);
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS photo TEXT;
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS purchased TEXT;
ALTER TABLE receipts ADD COLUMN IF NOT EXISTS decision TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS one_join ON receipts(campaign,buyer) WHERE buyer IS NOT NULL AND decision <> 'Rejected';
CREATE UNIQUE INDEX IF NOT EXISTS one_photo ON receipts(receipt) WHERE photo IS NOT NULL AND decision <> 'Rejected';

ALTER TABLE sessions ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS email_codes(email TEXT PRIMARY KEY,challenge TEXT UNIQUE NOT NULL,verifier TEXT NOT NULL,expires BIGINT NOT NULL,tries INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS email_limits(bucket TEXT PRIMARY KEY, until_ms BIGINT NOT NULL,hits INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS admin_revision(singleton BOOLEAN PRIMARY KEY DEFAULT TRUE,version BIGINT NOT NULL DEFAULT 0);
INSERT INTO admin_revision DEFAULT VALUES ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION bump_admin_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE admin_revision SET version=version+1 WHERE singleton;
 RETURN NULL;
END $$;
DO $$
DECLARE rel text;
BEGIN
 FOREACH rel IN ARRAY ARRAY['owners','customers','campaigns','receipts','entries','likes','admin_events'] LOOP
 EXECUTE format('CREATE OR REPLACE TRIGGER admin_change AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH STATEMENT EXECUTE FUNCTION bump_admin_revision()', rel);
 END LOOP;
END $$;

ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS budget INTEGER CHECK (budget BETWEEN 1 AND 999999999);
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS artwork BYTEA;

ALTER TABLE customers ADD COLUMN IF NOT EXISTS handle TEXT UNIQUE;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';
ALTER TABLE customers ADD COLUMN IF NOT EXISTS color INTEGER NOT NULL DEFAULT 0;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS area TEXT NOT NULL DEFAULT '';
-- Only new accounts should see the first-login location prompt.
ALTER TABLE customers ADD COLUMN IF NOT EXISTS prompt_area BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE customers ALTER COLUMN prompt_area SET DEFAULT TRUE;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS spent INTEGER NOT NULL DEFAULT 0 CHECK (spent >= 0 AND spent <= budget);

ALTER TABLE customers ADD COLUMN IF NOT EXISTS autoplay BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS reduce_motion BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS meals (
 id SERIAL PRIMARY KEY, ref TEXT NOT NULL REFERENCES owners(ref),
 name TEXT NOT NULL, category TEXT NOT NULL, description TEXT NOT NULL,
 price INTEGER NOT NULL CHECK(price>0), extras JSONB NOT NULL DEFAULT '[]',
 available BOOLEAN NOT NULL DEFAULT TRUE, revision INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS meals_by_store ON meals(ref);
ALTER TABLE entries ADD COLUMN IF NOT EXISTS meal INTEGER REFERENCES meals(id);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS bag JSONB NOT NULL DEFAULT '[]';
ALTER TABLE customers ADD COLUMN IF NOT EXISTS bag_version INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS food_orders (
 id SERIAL PRIMARY KEY, customer INTEGER NOT NULL REFERENCES customers(id),
 ref TEXT NOT NULL REFERENCES owners(ref), restaurant TEXT NOT NULL,
 items JSONB NOT NULL, total BIGINT NOT NULL CHECK(total>0),
 notes TEXT NOT NULL DEFAULT '', created TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 status TEXT NOT NULL DEFAULT 'Requested' CHECK(status IN ('Requested','Available','Declined','Cancelled'))
);
CREATE INDEX IF NOT EXISTS orders_by_buyer ON food_orders(customer,id);
CREATE INDEX IF NOT EXISTS orders_by_store ON food_orders(ref,id);

-- Test receipts never enter the restaurant fulfilment queue.
CREATE TABLE IF NOT EXISTS sample_orders (
 id SERIAL PRIMARY KEY, customer INTEGER NOT NULL REFERENCES customers(id),
 ref TEXT NOT NULL, restaurant TEXT NOT NULL, items JSONB NOT NULL,
 total BIGINT NOT NULL CHECK(total>0), notes TEXT NOT NULL DEFAULT '',
 created TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS sample_orders_by_customer ON sample_orders(customer,id);

ALTER TABLE food_orders ADD COLUMN IF NOT EXISTS delivery_address TEXT;
ALTER TABLE food_orders ADD COLUMN IF NOT EXISTS delivery_phone TEXT;
ALTER TABLE food_orders ADD COLUMN IF NOT EXISTS delivery_fee INTEGER NOT NULL DEFAULT 0;
ALTER TABLE sample_orders ADD COLUMN IF NOT EXISTS delivery_fee INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS support_messages(
 id SERIAL PRIMARY KEY, email TEXT NOT NULL, message TEXT NOT NULL, created TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS support_email_time ON support_messages(email,created);

CREATE TABLE IF NOT EXISTS restaurant_ratings(
 ref TEXT REFERENCES owners(ref), buyer INTEGER REFERENCES customers(id),
 stars SMALLINT NOT NULL CHECK(stars BETWEEN 1 AND 5), PRIMARY KEY(ref,buyer)
);

ALTER TABLE applications ADD COLUMN IF NOT EXISTS info JSONB NOT NULL DEFAULT '{}';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE meals ADD COLUMN IF NOT EXISTS photo TEXT;
ALTER TABLE meals ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE meals ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS menu_file TEXT;

ALTER TABLE support_messages ADD COLUMN IF NOT EXISTS customer_id INTEGER REFERENCES customers(id);

ALTER TABLE customers ADD COLUMN IF NOT EXISTS account_type TEXT CHECK(account_type IN ('customer','restaurant'));
UPDATE customers c SET account_type=CASE WHEN EXISTS(SELECT 1 FROM owners o WHERE o.manager=c.id) THEN 'restaurant' ELSE 'customer' END WHERE account_type IS NULL;
ALTER TABLE customers ALTER COLUMN account_type SET DEFAULT 'customer';
ALTER TABLE customers ALTER COLUMN account_type SET NOT NULL;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS role_request TEXT CHECK(role_request IN ('customer','restaurant'));
ALTER TABLE customers ADD COLUMN IF NOT EXISTS request_state TEXT CHECK(request_state IN ('pending','approved','rejected'));
ALTER TABLE customers ADD COLUMN IF NOT EXISTS request_number INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS notifications (
 id SERIAL PRIMARY KEY, customer INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
 message TEXT NOT NULL, destination TEXT NOT NULL, created TIMESTAMPTZ NOT NULL DEFAULT now(), read_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS notification_inbox ON notifications(customer,id DESC);
CREATE INDEX IF NOT EXISTS notification_unread ON notifications(customer,id DESC) WHERE read_at IS NULL;

ALTER TABLE notifications ADD COLUMN IF NOT EXISTS store_ref TEXT REFERENCES owners(ref);
CREATE OR REPLACE FUNCTION notify_customer() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_TABLE_NAME='food_orders' THEN
   IF TG_OP='INSERT' THEN
     INSERT INTO notifications(customer,store_ref,message,destination)
     SELECT manager,ref,'New order #'||NEW.id||' · '||NEW.restaurant,
            '/restaurant-orders?store='||ref||'&order='||NEW.id
     FROM owners WHERE ref=NEW.ref AND manager IS NOT NULL;
   END IF;
   IF TG_OP='INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
     INSERT INTO notifications(customer,message,destination) VALUES(NEW.customer,NEW.restaurant||' · Order #'||NEW.id||' · '||NEW.status,'/orders?order='||NEW.id);
   END IF;
 ELSIF TG_TABLE_NAME='customers' THEN
   IF NEW.request_state IS DISTINCT FROM OLD.request_state AND NEW.request_state IS NOT NULL THEN
     INSERT INTO notifications(customer,message,destination) VALUES(NEW.id,'Account change · '||NEW.request_state,'/settings');
   END IF;
 ELSIF TG_TABLE_NAME='entries' THEN
   IF NEW.customer IS NOT NULL AND NEW.status IS DISTINCT FROM OLD.status THEN
     INSERT INTO notifications(customer,message,destination)
     SELECT NEW.customer,c.title||' · Review '||lower(NEW.status),'/campaigns/'||c.id
     FROM receipts r JOIN campaigns c ON c.id=r.campaign WHERE r.code=NEW.code;
   END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER order_notice AFTER INSERT OR UPDATE OF status ON food_orders FOR EACH ROW EXECUTE FUNCTION notify_customer();
CREATE OR REPLACE TRIGGER role_notice AFTER UPDATE OF request_state ON customers FOR EACH ROW EXECUTE FUNCTION notify_customer();
CREATE OR REPLACE TRIGGER review_notice AFTER UPDATE OF status ON entries FOR EACH ROW EXECUTE FUNCTION notify_customer();

-- Paystack sandbox only. All wallet amounts are integer kobo.
CREATE TABLE IF NOT EXISTS wallet_accounts(
 customer INTEGER PRIMARY KEY REFERENCES customers(id), token UUID NOT NULL, started TIMESTAMPTZ NOT NULL DEFAULT now(),
 code TEXT UNIQUE,bank TEXT,account_number TEXT UNIQUE,account_name TEXT);
CREATE TABLE IF NOT EXISTS wallet_intents(
 reference TEXT PRIMARY KEY,customer INTEGER NOT NULL REFERENCES customers(id),email TEXT NOT NULL,
 amount BIGINT NOT NULL CHECK(amount>0),created TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS wallet_attempts ON wallet_intents(customer,created);
CREATE TABLE IF NOT EXISTS wallet_entries(
 id BIGSERIAL PRIMARY KEY,customer INTEGER NOT NULL REFERENCES customers(id),reference TEXT UNIQUE NOT NULL,
 provider_id TEXT UNIQUE,amount BIGINT NOT NULL,kind TEXT NOT NULL,created TIMESTAMPTZ NOT NULL DEFAULT now(),
 CHECK((kind='credit' AND amount>0 AND provider_id IS NOT NULL) OR (kind='sample' AND amount<0 AND provider_id IS NULL)));
CREATE INDEX IF NOT EXISTS wallet_activity ON wallet_entries(customer,id DESC);
