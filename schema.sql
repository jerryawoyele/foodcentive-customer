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

-- Creator growth. Reward amounts are whole test naira until wallet posting.
ALTER TABLE customers ADD COLUMN IF NOT EXISTS invite_code TEXT DEFAULT upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
CREATE UNIQUE INDEX IF NOT EXISTS invite_codes ON customers(invite_code);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS invited_by INTEGER REFERENCES customers(id);
CREATE TABLE IF NOT EXISTS creator_config(id INTEGER PRIMARY KEY CHECK(id=1),rules JSONB NOT NULL);
INSERT INTO creator_config VALUES(1,'{"signup":10,"firstVideo":100,"firstOrder":200,"video":50,"sale":25,"weekly":100,"weeklyGoal":3,"signupCash":0,"firstVideoCash":0,"firstOrderCash":0,"videoCash":0,"saleCash":0,"weeklyCash":0,"firstPrize":0,"secondPrize":0,"thirdPrize":0,"monthlyCap":0,"creatorBadge":3,"referrerBadge":5,"ambassadorBadge":1000}') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS creator_events(
 id SERIAL PRIMARY KEY,creator INTEGER NOT NULL REFERENCES customers(id),kind TEXT NOT NULL,source TEXT NOT NULL,
 referred INTEGER REFERENCES customers(id),campaign INTEGER REFERENCES campaigns(id),entry INTEGER REFERENCES entries(id),
 points INTEGER NOT NULL CHECK(points>=0),cash INTEGER NOT NULL CHECK(cash>=0),created TIMESTAMPTZ DEFAULT now(),
 state TEXT NOT NULL CHECK(state IN ('pending','approved','rejected')),actor INTEGER REFERENCES customers(id),decided TIMESTAMPTZ,
 UNIQUE(creator,kind,source));
CREATE INDEX IF NOT EXISTS creator_totals ON creator_events(creator,created);
CREATE TABLE IF NOT EXISTS creator_views(entry INTEGER REFERENCES entries(id),viewer INTEGER REFERENCES customers(id),PRIMARY KEY(entry,viewer));
CREATE TABLE IF NOT EXISTS creator_sales(
 order_id INTEGER PRIMARY KEY REFERENCES food_orders(id),entry INTEGER REFERENCES entries(id),campaign INTEGER REFERENCES campaigns(id),
 creator INTEGER REFERENCES customers(id),actor INTEGER REFERENCES customers(id),state TEXT NOT NULL DEFAULT 'pending',decided TIMESTAMPTZ);
CREATE TABLE IF NOT EXISTS creator_rates(campaign INTEGER PRIMARY KEY REFERENCES campaigns(id),video INTEGER NOT NULL,sale INTEGER NOT NULL);
ALTER TABLE wallet_entries DROP CONSTRAINT IF EXISTS wallet_entries_check;
ALTER TABLE wallet_entries ADD CONSTRAINT wallet_entries_check CHECK((kind='credit' AND amount>0 AND provider_id IS NOT NULL) OR (kind='sample' AND amount<0 AND provider_id IS NULL) OR (kind='reward' AND amount>0 AND provider_id IS NULL));

CREATE OR REPLACE FUNCTION growth_event(who int,action text,origin text,friend int DEFAULT NULL,cid int DEFAULT NULL,vid int DEFAULT NULL) RETURNS void LANGUAGE plpgsql AS $$
DECLARE cfg jsonb; pts int; amt int;
BEGIN
 IF who IS NULL OR who=friend OR NOT EXISTS(SELECT 1 FROM customers WHERE id=who AND NOT suspended) THEN RETURN; END IF;
 SELECT rules INTO cfg FROM creator_config WHERE id=1;
 pts:=(cfg->>action)::int; amt:=(cfg->>(action||'Cash'))::int;
 IF cid IS NOT NULL THEN
  amt:=coalesce((SELECT CASE WHEN action='sale' THEN sale ELSE video END FROM creator_rates WHERE campaign=cid),amt);
 END IF;
 INSERT INTO creator_events(creator,kind,source,referred,campaign,entry,points,cash,state)
 VALUES(who,action,origin,friend,cid,vid,pts,amt,CASE WHEN amt>0 OR friend IS NOT NULL THEN 'pending' ELSE 'approved' END)
 ON CONFLICT DO NOTHING;
END $$;
CREATE OR REPLACE FUNCTION creator_signup() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.invited_by IS NOT NULL THEN
 PERFORM growth_event(NEW.invited_by,'signup',NEW.id::text,NEW.id);
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER creator_signup AFTER INSERT ON customers FOR EACH ROW EXECUTE FUNCTION creator_signup();

CREATE OR REPLACE FUNCTION creator_video() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE cid int;weekstart timestamp; goal int;
BEGIN
 IF NEW.status='Approved' AND OLD.status IS DISTINCT FROM NEW.status AND NEW.customer IS NOT NULL THEN
 SELECT campaign INTO cid FROM receipts WHERE code=NEW.code;
 IF cid IS NULL THEN RETURN NEW; END IF;
 PERFORM growth_event(NEW.customer,'video',NEW.id::text,NULL,cid,NEW.id);
 PERFORM growth_event((SELECT invited_by FROM customers WHERE id=NEW.customer),'firstVideo',NEW.customer::text,NEW.customer,NULL,NEW.id);
 weekstart:=date_trunc('week',now() AT TIME ZONE 'Africa/Lagos');
 SELECT (rules->>'weeklyGoal')::int INTO goal FROM creator_config;
 IF (SELECT count(*) FROM creator_events WHERE creator=NEW.customer AND kind='video' AND state<>'rejected' AND created>=weekstart AT TIME ZONE 'Africa/Lagos')>=goal THEN
 PERFORM growth_event(NEW.customer,'weekly',weekstart::date::text);
 END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER creator_video AFTER UPDATE OF status ON entries FOR EACH ROW EXECUTE FUNCTION creator_video();

CREATE OR REPLACE FUNCTION creator_order() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO creator_sales(order_id,entry,campaign,creator)
 SELECT NEW.id,e.id,c.id,e.customer FROM jsonb_array_elements(NEW.items) WITH ORDINALITY item(value,idx)
 JOIN entries e ON e.id=(item.value->>'entry')::int AND e.meal=(item.value->>'id')::int
 JOIN receipts r ON r.code=e.code JOIN campaigns c ON c.id=r.campaign
 JOIN owners o ON o.ref=c.ref JOIN customers u ON u.id=e.customer
 WHERE c.ref=NEW.ref AND e.status='Approved' AND NOT c.paused AND NOT u.suspended
 AND e.customer<>NEW.customer AND o.manager IS DISTINCT FROM e.customer AND o.manager IS DISTINCT FROM NEW.customer
 AND to_char(now() AT TIME ZONE 'Africa/Lagos','YYYY-MM-DD') BETWEEN c.start AND c."end"
 ORDER BY idx LIMIT 1;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER creator_order AFTER INSERT ON food_orders FOR EACH ROW EXECUTE FUNCTION creator_order();

CREATE OR REPLACE FUNCTION creator_settle() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE cap int; used bigint; periodStart timestamptz;
BEGIN
 IF NEW.state='approved' AND OLD.state='pending' AND NEW.cash>0 THEN
 SELECT (rules->>'monthlyCap')::int INTO cap FROM creator_config WHERE id=1 FOR UPDATE;
 periodStart:=date_trunc('month',now() AT TIME ZONE 'Africa/Lagos') AT TIME ZONE 'Africa/Lagos';
 SELECT coalesce(sum(cash),0) INTO used FROM creator_events WHERE state='approved' AND decided>=periodStart AND id<>NEW.id;
 IF used+NEW.cash>cap THEN RAISE EXCEPTION 'monthly limit' USING ERRCODE='FC001'; END IF;
 IF NEW.campaign IS NOT NULL THEN
 UPDATE campaigns SET spent=spent+NEW.cash WHERE id=NEW.campaign AND budget-spent>=NEW.cash;
 IF NOT FOUND THEN RAISE EXCEPTION 'campaign limit' USING ERRCODE='FC002'; END IF;
 END IF;
 INSERT INTO wallet_entries(customer,reference,kind,amount) VALUES(NEW.creator,'reward-'||NEW.id,'reward',NEW.cash::bigint*100);
 INSERT INTO notifications(customer,message,destination) VALUES(NEW.creator,'Creator reward · ₦'||NEW.cash||' test funds','/wallet');
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER creator_settle BEFORE UPDATE OF state ON creator_events FOR EACH ROW EXECUTE FUNCTION creator_settle();

ALTER TABLE food_orders DROP CONSTRAINT IF EXISTS food_orders_status_check;
ALTER TABLE food_orders ADD CONSTRAINT food_orders_status_check CHECK(status IN ('Requested','Available','Declined','Cancelled','Completed'));
CREATE OR REPLACE FUNCTION inviter(code text, address text) RETURNS int LANGUAGE SQL STABLE AS $$
 SELECT id FROM customers WHERE invite_code=upper(code) AND NOT suspended AND account_type='customer'
 AND lower(replace(split_part(split_part(email,'@',1),'+',1),'.','')||'@'||replace(split_part(email,'@',2),'googlemail.com','gmail.com'))<>
 lower(replace(split_part(split_part(address,'@',1),'+',1),'.','')||'@'||replace(split_part(address,'@',2),'googlemail.com','gmail.com'))
$$;
