-- Local fixture matching the Pilot members, workouts and messages contracts.
CREATE TABLE IF NOT EXISTS members(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kind text NOT NULL,
 coach uuid REFERENCES members, name text NOT NULL, login text UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS workouts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), athlete uuid NOT NULL REFERENCES members,
 title text NOT NULL,due date NOT NULL, exercises jsonb NOT NULL, phase text NOT NULL,
 UNIQUE(athlete,due));
CREATE TABLE IF NOT EXISTS messages(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), athlete uuid NOT NULL REFERENCES members,
 author uuid NOT NULL REFERENCES members, body text NOT NULL, at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS tracking(
 athlete uuid PRIMARY KEY REFERENCES members ON DELETE CASCADE,
 enabled boolean DEFAULT false, revision integer DEFAULT 0);
ALTER TABLE tracking ADD COLUMN IF NOT EXISTS cycle_days integer CHECK (cycle_days BETWEEN 2 AND 365);
ALTER TABLE tracking ADD COLUMN IF NOT EXISTS remind boolean NOT NULL DEFAULT true;
CREATE TABLE IF NOT EXISTS periods(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), athlete uuid NOT NULL REFERENCES tracking ON DELETE CASCADE,
 start date NOT NULL, finish date, CHECK(finish>=start), UNIQUE(athlete,start));
CREATE TABLE IF NOT EXISTS adjustments(
 workout uuid PRIMARY KEY REFERENCES workouts ON DELETE CASCADE, body text NOT NULL,
 resolved boolean NOT NULL DEFAULT false);
INSERT INTO members(kind,name,login) VALUES('coach','Алексей Орлов','coach') ON CONFLICT DO NOTHING;
INSERT INTO members(kind,name,login,coach) SELECT 'athlete','Анна Смирнова','anna',id FROM members WHERE login='coach' ON CONFLICT DO NOTHING;
INSERT INTO tracking(athlete) SELECT id FROM members WHERE login='anna' ON CONFLICT DO NOTHING;
INSERT INTO workouts(athlete,title,due,exercises,phase)
SELECT id,'Ноги и ягодицы',current_date,
'[{"name":"Приседания","kg":40,"sets":3,"min":10,"max":10,"step":2.5},{"name":"Ягодичный мост","kg":60,"sets":4,"min":12,"max":12,"step":5},{"name":"Выпады","kg":12,"sets":3,"min":10,"max":10,"step":2}]','planned'
FROM members WHERE login='anna' ON CONFLICT DO NOTHING;
ALTER TABLE workouts ADD COLUMN IF NOT EXISTS results jsonb;
INSERT INTO workouts(athlete,title,due,exercises,phase,results)
SELECT athlete,'Ноги и ягодицы',current_date-2,exercises,'done',exercises FROM workouts
WHERE due=current_date AND phase='planned' ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS nutrition (
 athlete uuid PRIMARY KEY REFERENCES members ON DELETE CASCADE,
 goals jsonb NOT NULL DEFAULT '[2300,140,80,255,2500,8000]',
 shared boolean NOT NULL DEFAULT false,
 pending jsonb, linked jsonb
);
CREATE TABLE IF NOT EXISTS diary (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 athlete uuid NOT NULL REFERENCES nutrition ON DELETE CASCADE,
 day date, meal int CHECK(meal BETWEEN 0 AND 3), name text NOT NULL,
 macros jsonb NOT NULL, grams numeric NOT NULL, favorite boolean NOT NULL DEFAULT false,
 created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS diary_days ON diary(athlete,day);
CREATE TABLE IF NOT EXISTS counters (
 athlete uuid REFERENCES nutrition ON DELETE CASCADE, day date,
 water int NOT NULL DEFAULT 0, steps int NOT NULL DEFAULT 0, PRIMARY KEY(athlete,day)
);
-- Only user choices and provider identifiers persist for catalog portions.
ALTER TABLE diary ADD COLUMN IF NOT EXISTS food_id text;
ALTER TABLE diary ADD COLUMN IF NOT EXISTS serving_id text;
ALTER TABLE diary ADD COLUMN IF NOT EXISTS units numeric;
-- Invalidate pending replies on a new grant, disconnect or consent change.
ALTER TABLE nutrition ADD COLUMN IF NOT EXISTS access_version bigint NOT NULL DEFAULT 0;
INSERT INTO nutrition(athlete) SELECT id FROM members WHERE login='anna' ON CONFLICT DO NOTHING;
