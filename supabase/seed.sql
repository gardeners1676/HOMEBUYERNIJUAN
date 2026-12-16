-- Seed: John Corpuz (user #1) + Sydney Oasis listing + default follow-up sequence.
-- Run after 0001_init.sql. Sign in at /login with the same email and the
-- agent row links to your account automatically.

with a as (
  insert into public.agents (slug, full_name, title, phone, sms_number, email, office, bio)
  values (
    'juan', 'John Corpuz', 'Senior Sales Consultant', '0968-853-1346', '639688531346',
    'mrrupertcorpuz@gmail.com',
    'Filinvest Building, 79 EDSA, Barangay Highway Hills, Mandaluyong City, 1550',
    'Ako si John, ang consultant mo mula computation hanggang turnover.'
  )
  returning id
),
l as (
  insert into public.listings (agent_id, project, developer, location, headline, description,
    price_min, price_max, area_min, area_max, unit_types, amenities, calc_config, tour_url, map_query, disclaimer)
  select a.id, 'Sydney Oasis', 'Aspire by Filinvest', 'Bacoor, Cavite',
    'Resort-style condo living sa Bacoor.',
    'Inspired by the Sydney Harbor coast: mid-rise condo na may Club Oasis, swimming pool at sky lounge.',
    5700000, 10400000, 26.2, 52.6,
    '[{"name":"Harbor A Studio","beds":0,"desc":"Compact at efficient para sa solo living. Swak din pang-paupahan malapit sa Manila."},
      {"name":"1-Bedroom","beds":1,"desc":"Comfortable fit para sa individuals at couples."},
      {"name":"2-Bedroom","beds":2,"desc":"Mas maluwag para sa growing families."}]',
    '[{"key":"pool","name":"Swimming Pool","desc":"Resort-style pool para sa buong pamilya."},
      {"key":"sky","name":"Sky Lounge","desc":"Tambayan na may view."},
      {"key":"kids","name":"Kids’ Play Area","desc":"Ligtas na laruan ng mga bata."},
      {"key":"alf","name":"Alfresco Area","desc":"Open-air space para sa chill gatherings."},
      {"key":"hall","name":"Function Halls","desc":"Para sa celebrations at meetings."},
      {"key":"gym","name":"Indoor Gym","desc":"Stay active kahit hindi lumalabas."},
      {"key":"dance","name":"Dance Studio","desc":"Space para mag-practice at mag-enjoy."},
      {"key":"music","name":"Music Room","desc":"Mag-jam, mag-rehearse o mag-relax."}]',
    '{"vat":0.12,"misc":0.07,"bank":0.01,"income":0.35,"rates":{"5":0.07,"10":0.0775,"15":0.085},
      "res":[10000,20000,50000],"pct":[10,15,20],"term":[12,24,36,48,60]}',
    'https://aspirebyfilinvest.com/virtual-tours',
    'Sydney Oasis Bacoor Cavite',
    'Sample computation lang, para sa initial reference. Ang final computation ay system-generated at manggagaling sa Filinvest Land, Inc. Indicative lang ang bank rates. Prices at terms ay subject to change without prior notice.'
  from a
  returning agent_id
)
insert into public.followup_steps (agent_id, day_offset, body)
select agent_id, d, b from l, (values
  (0, 'Hi {name}! Si {agent} po ito. Natanggap ko ang tripping request niyo para sa {project}. Kokontakin ko po kayo para i-confirm ang schedule.'),
  (1, 'Hi {name}, gusto niyo po ba ng sample computation para sa {project}? Reply lang po kayo dito o tawag sa {phone}.'),
  (3, 'Hi {name}! May promo po ngayon sa {project}. Gusto niyo po malaman ang details? - {agent}'),
  (7, 'Hi {name}, may tripping slots po kami ngayong Saturday sa {project}. I-reserve ko po ba kayo? - {agent}')
) as s(d, b);
