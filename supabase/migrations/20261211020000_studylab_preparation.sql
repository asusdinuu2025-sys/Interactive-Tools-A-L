-- Unapplied draft migration: server-owned curriculum, private per-user progress.
begin;
create schema studylab_preparation;
revoke all on schema studylab_preparation from public,anon,authenticated;
create table studylab_preparation.preferences(
 user_id uuid primary key references auth.users(id) on delete cascade,
 option_subject text check(option_subject in ('Chemistry','Physics','Agricultural Science','Information & Communication Technology (ICT)')),
 custom_subjects text[] not null default array[null,null,null]::text[] check(cardinality(custom_subjects)=3)
);
create table studylab_preparation.plans(
 user_id uuid not null references auth.users(id) on delete cascade,
 subject text not null check(length(subject) between 1 and 80),
 units jsonb not null check(jsonb_typeof(units)='array' and jsonb_array_length(units)<=100),
 revision integer not null default 1,
 primary key(user_id,subject)
);
alter table studylab_preparation.preferences enable row level security;
alter table studylab_preparation.plans enable row level security;
revoke all on all tables in schema studylab_preparation from public,anon,authenticated;
create function studylab_preparation.catalog(p_subject text) returns jsonb
language sql immutable set search_path='' as $$
 select coalesce(($catalog${"Physics":[{"id":1,"title":"මිනුම් (Measurement)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":2,"title":"යන්ත්‍ර විද්‍යාව (Mechanics)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":3,"title":"දෝලන හා තරංග (Oscillations and Waves)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":4,"title":"තාප භෞතික විද්‍යාව (Thermal Physics)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":5,"title":"ගුරුත්වාකර්ෂණ ක්ෂේත්‍රය (Gravitational Field)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":6,"title":"ස්ථිති විද්‍යුත් ක්ෂේත්‍රය (Electrostatic Field)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":7,"title":"චුම්බක ක්ෂේත්‍රය (Magnetic Field)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":8,"title":"ධාරා විද්‍යුතය (Current Electricity)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":9,"title":"ඉලෙක්ට්‍රොනික විද්‍යාව (Electronics)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":10,"title":"පදාර්ථයේ යාන්ත්‍රික ගුණ (Mechanical Properties of Matter)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":11,"title":"පදාර්ථ හා විකිරණ (Matter and Radiation)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]}],"Chemistry":[{"id":1,"title":"පරමාණුක ව්‍යුහය (Atomic Structure)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":2,"title":"ව්‍යුහය හා බන්ධන (Structure and Bonding)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":3,"title":"රසායනික ගණනය කිරීම් (Chemical Calculations)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":4,"title":"පදාර්ථයේ වායු අවස්ථාව (Gaseous State)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":5,"title":"ශක්ති විද්‍යාව (Energetics)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":6,"title":"s, p හා d ගොනු මූලද්‍රව්‍ය (Block Element Chemistry)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":7,"title":"කාබනික රසායනයේ මූලික සංකල්ප (Organic Chemistry Basics)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":8,"title":"හයිඩ්‍රොකාබන හා හැලොහයිඩ්‍රොකාබන (Hydrocarbons and Halohydrocarbons)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":9,"title":"ඔක්සිජන් අඩංගු කාබනික සංයෝග (Oxygen-containing Organic Compounds)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":10,"title":"නයිට්‍රජන් අඩංගු කාබනික සංයෝග (Nitrogen-containing Organic Compounds)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":11,"title":"රසායනික චාලක විද්‍යාව (Chemical Kinetics)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":12,"title":"සමතුලිතතාව (Equilibrium)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":13,"title":"විද්‍යුත් රසායනය (Electrochemistry)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":14,"title":"කාර්මික රසායනය හා පරිසර දූෂණය (Industrial Chemistry and Environmental Pollution)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]}],"Biology":[{"id":1,"title":"ජීව විද්‍යාව හැඳින්වීම (Introduction to Biology)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":2,"title":"ජීවයේ රසායනික හා සෛලීය පදනම (Chemical and Cellular Basis of Life)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":3,"title":"පරිණාමය හා ජීවී විවිධත්වය (Evolution and Diversity)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":4,"title":"ශාක ආකාරය හා ක්‍රියාකාරීත්වය (Plant Form and Function)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":5,"title":"සත්ත්ව ආකාරය හා ක්‍රියාකාරීත්වය (Animal Form and Function)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":6,"title":"ප්‍රවේණි විද්‍යාව (Genetics)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":7,"title":"අණුක ජීව විද්‍යාව හා ප්‍රතිසංයෝජිත DNA තාක්ෂණය (Molecular Biology and Recombinant DNA)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":8,"title":"පාරිසරික ජීව විද්‍යාව (Environmental Biology)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":9,"title":"ක්ෂුද්‍රජීව විද්‍යාව (Microbiology)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":10,"title":"ව්‍යවහාරික ජීව විද්‍යාව (Applied Biology)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]}],"Combined Mathematics":[{"id":1,"title":"තාත්වික සංඛ්‍යා හා ශ්‍රිත (Real Numbers and Functions)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":2,"title":"කෝණ මිනුම් හා ඛණ්ඩාංක (Angles and Coordinates)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":3,"title":"වෘත්තීය ශ්‍රිත (Circular Functions)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":4,"title":"බහුපද (Polynomials)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":5,"title":"ත්‍රිකෝණමිතික සර්වසාම්‍ය (Trigonometric Identities)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":6,"title":"භින්නාංශ, දර්ශක හා ලඝුගණක (Fractions, Indices and Logarithms)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":7,"title":"අසමානතා (Inequalities)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":8,"title":"ත්‍රිකෝණමිතික සමීකරණ (Trigonometric Equations)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":9,"title":"දෛශික (Vectors)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":10,"title":"ලක්ෂ්‍යයක ක්‍රියා කරන බල (Forces at a Point)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":11,"title":"වර්ගජ ශ්‍රිත හා සමීකරණ (Quadratics)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":12,"title":"ප්‍රතිලෝම ත්‍රිකෝණමිතික ශ්‍රිත හා ත්‍රිකෝණ (Inverse Trigonometry and Triangles)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":13,"title":"සීමා (Limits)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":14,"title":"දෘඪ වස්තුවක් මත බල (Forces on Rigid Bodies)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":15,"title":"සරල රේඛීය චලිතය (Rectilinear Motion)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":16,"title":"අවකලනය (Differentiation)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":17,"title":"අවකලනයේ යෙදීම් (Applications of Differentiation)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":18,"title":"බල තුනක් හා ඝර්ෂණය (Three Forces and Friction)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":19,"title":"තලයක චලිතය හා ප්‍රක්ෂිප්ත (Plane Motion and Projectiles)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":20,"title":"නිව්ටන්ගේ චලිත නියම (Newton's Laws)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":21,"title":"සරල රේඛාව (Straight Line)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":22,"title":"අනුකලනය (Integration)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":23,"title":"සන්ධි කළ දඬු හා සැකිලි (Jointed Rods and Frameworks)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":24,"title":"කාර්යය, ශක්තිය හා ජවය (Work, Energy and Power)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":25,"title":"ආවේගය හා ගැටුම් (Impulse and Collisions)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":26,"title":"වෘත්තය (Circle)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":27,"title":"ක්‍රමාරෝපණ හා සංයෝජන (Permutations and Combinations)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":28,"title":"ගණිත අභ්‍යුහනය හා ශ්‍රේණි (Mathematical Induction and Series)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":29,"title":"වෘත්ත චලිතය (Circular Motion)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":30,"title":"ද්විපද ප්‍රමේයය (Binomial Theorem)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":31,"title":"සංකීර්ණ සංඛ්‍යා (Complex Numbers)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":32,"title":"න්‍යාස (Matrices)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":33,"title":"ස්කන්ධ කේන්ද්‍රය (Centre of Mass)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":34,"title":"සරල අනුවර්තී චලිතය (Simple Harmonic Motion)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":35,"title":"සම්භාවිතාව (Probability)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":36,"title":"සංඛ්‍යානය (Statistics)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]}],"Information & Communication Technology (ICT)":[{"id":1,"title":"තොරතුරු හා සන්නිවේදන තාක්ෂණ සංකල්ප (ICT Concepts)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":2,"title":"පරිගණක පරිණාමය (Evolution of Computing)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":3,"title":"දත්ත නිරූපණය (Data Representation)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":4,"title":"අංකිත තාර්කික පරිපථ (Digital Logic Circuits)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":5,"title":"මෙහෙයුම් පද්ධති (Operating Systems)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":6,"title":"දත්ත සන්නිවේදනය හා ජාලකරණය (Data Communication and Networking)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":7,"title":"පද්ධති විශ්ලේෂණය හා සැලසුම (Systems Analysis and Design)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":8,"title":"දත්ත සමුදා කළමනාකරණය (Database Management)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":9,"title":"ඇල්ගොරිතම හා ක්‍රමලේඛනය (Algorithms and Programming)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":10,"title":"වෙබ් සංවර්ධනය (Web Development)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":11,"title":"නිහිත පද්ධති හා සබැඳි ද්‍රව්‍ය අන්තර්ජාලය (Embedded Systems and IoT)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":12,"title":"ව්‍යාපාර සඳහා ICT (ICT in Business)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":13,"title":"නව ප්‍රවණතා (Emerging Trends)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":14,"title":"තොරතුරු පද්ධති ව්‍යාපෘතිය (Information System Project)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]}],"Agricultural Science":[{"id":1,"title":"ශ්‍රී ලංකාවේ කෘෂි සංවර්ධනය (Agricultural Development)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":2,"title":"දේශගුණය හා බෝග (Climate and Crops)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":3,"title":"පාංශු කළමනාකරණය (Soil Management)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":4,"title":"පෝෂක කළමනාකරණය (Nutrient Management)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":5,"title":"බෝග සංස්ථාපනය (Crop Establishment)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":6,"title":"ජල කළමනාකරණය (Water Management)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":7,"title":"ශාක ක්‍රියාවලි (Plant Processes)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":8,"title":"ශාක ප්‍රචාරණය (Plant Propagation)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":9,"title":"අභිජනනය හා ජාන සම්පත් (Breeding and Genetic Resources)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":10,"title":"පාලිත පරිසර (Controlled Environments)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":11,"title":"නිර්පාංශු වගාව (Soilless Cultivation)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":12,"title":"පළිබෝධ කළමනාකරණය (Pest Management)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":13,"title":"ආහාර ගුණාත්මකභාවය හා පෝෂණය (Food Quality and Nutrition)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":14,"title":"පසු අස්වනු තාක්ෂණය (Postharvest Technology)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":15,"title":"ගොවිපොළ සත්ත්ව පාලනය (Farm Animal Management)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":16,"title":"කෘෂි ආර්ථික විද්‍යාව (Agricultural Economics)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":17,"title":"තිරසර කෘෂිකර්මාන්තය (Sustainable Agriculture)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":18,"title":"කෘෂිකාර්මික සෞඛ්‍යය හා ආරක්ෂාව (Agricultural Health and Safety)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]},{"id":19,"title":"කෘෂිකාර්මික අභියෝග (Agricultural Challenges)","weight":1,"done":false,"reviewed":null,"subtopics":[],"questions":[]}]}$catalog$::jsonb)->p_subject,'[]'::jsonb);
$$;
create function studylab_preparation.require_plus()
returns uuid language plpgsql stable set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or not studylab_xp.student_exists(actor) or not coalesce((public.studylab_plus_status()->>'active')::boolean,false)
 then raise exception 'Active StudyLab Plus required' using errcode='42501'; end if;
 return actor;
end;
$$;
-- Linear freshness over 30 days; neither coverage nor past records is deleted.
create function studylab_preparation.freshness(p_date date,p_today date)
returns numeric language sql immutable set search_path='' as $$
 select case when p_date is null or p_date>p_today then 0::numeric else greatest(0::numeric,1-(p_today-p_date)::numeric/30) end
$$;

create function studylab_preparation.subjects(p_user uuid) returns text[]
language plpgsql stable set search_path='' as $$
declare stream text; pref studylab_preparation.preferences%rowtype; options text[]; chosen text; candidates text[];
begin
 select study_stream into stream from public.studylab_profiles where id=p_user and deleted_at is null;
 select * into pref from studylab_preparation.preferences where user_id=p_user;
 if stream='Physical Science' then options:=array['Chemistry','Information & Communication Technology (ICT)'];
 elsif stream='Biological Science' then options:=array['Physics','Agricultural Science'];
 else return coalesce(pref.custom_subjects,array[null,null,null]::text[]); end if;
 if pref.option_subject=any(options) then chosen:=pref.option_subject;
 else
   select array_agg(distinct subject) into candidates from public.study_room_personal_daily
   where user_id=p_user and subject=any(options) and seconds>0;
   if cardinality(candidates)=1 then chosen:=candidates[1]; end if;
 end if;
 return case when stream='Physical Science' then array['Combined Mathematics','Physics',chosen] else array['Biology','Chemistry',chosen] end;
end;
$$;
create function studylab_preparation.snapshot(p_user uuid,p_subject text,p_today date) returns jsonb
language plpgsql stable set search_path='' as $$
declare plan studylab_preparation.plans%rowtype; units jsonb; n integer; mins numeric; days integer; tasks_total integer; tasks_done integer; coverage numeric; review numeric; practice numeric; study_score numeric; task_score numeric;
begin
 if p_subject is null then return jsonb_build_object('subject',null,'configured',false,'units','[]'::jsonb); end if;
 select * into plan from studylab_preparation.plans where user_id=p_user and subject=p_subject;
 units:=coalesce(plan.units,studylab_preparation.catalog(p_subject)); n:=jsonb_array_length(units);
 select coalesce(sum(seconds),0)::numeric/60,count(distinct local_day) filter(where seconds>0)::integer into mins,days
 from public.study_room_personal_daily where user_id=p_user and subject=p_subject and local_day between p_today-6 and p_today;
 select count(*)::integer,count(*) filter(where completed_day between p_today-6 and p_today)::integer into tasks_total,tasks_done
 from studylab_xp.tasks where user_id=p_user and subject=p_subject and not archived
 and (completed_day between p_today-6 and p_today or (completed_day is null and created_day<=p_today and (due is null or due<=p_today)));
 select coalesce(100*avg(case when (u->>'done')::boolean then 1::numeric else 0 end),0),
 coalesce(100*avg(case when (u->>'done')::boolean then studylab_preparation.freshness((u->>'reviewed')::date,p_today) else 0 end),0),
 coalesce(100*avg(case when jsonb_array_length(u->'questions')>0 then
   (select avg(case when (q->>'done')::boolean then studylab_preparation.freshness((q->>'completed')::date,p_today) else 0 end) from jsonb_array_elements(u->'questions') q)
   else 0 end),0)
 into coverage,review,practice from jsonb_array_elements(units) u;
 -- A capped activity measure, not an hours quota or streak.
 study_score:=least(100,100*days::numeric/3);task_score:=case when tasks_total>0 then 100*tasks_done::numeric/tasks_total else 0 end;
 return jsonb_build_object('subject',p_subject,'configured',n>0,'custom',jsonb_array_length(studylab_preparation.catalog(p_subject))=0,
 'units',units,'revision',coalesce(plan.revision,0),'minutes',round(mins,1),'days',days,'tasks_total',tasks_total,'tasks_done',tasks_done,
 'components',jsonb_build_array(round(coverage,1),round(review,1),round(practice,1),round(study_score,1),round(task_score,1)),
 'score',floor((coverage*.40+review*.25+practice*.20+study_score*.10+task_score*.05)*10)/10);
end;
$$;
create function public.studylab_preparation_get() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=studylab_preparation.require_plus(); stream text; rows jsonb; names text[]; today date:=timezone('Asia/Colombo',now())::date;
begin
 select study_stream into stream from public.studylab_profiles where id=actor;
 names:=studylab_preparation.subjects(actor);
 select jsonb_agg(studylab_preparation.snapshot(actor,s,today) order by ord) into rows from unnest(names) with ordinality t(s,ord);
 return jsonb_build_object('stream',stream,'subjects',rows,'today',today);
end;
$$;
create function public.studylab_preparation_subject(p_slot integer,p_subject text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=studylab_preparation.require_plus(); stream text; chosen text:=btrim(p_subject); names text[];
begin
 select study_stream into stream from public.studylab_profiles where id=actor;
 if p_slot is null or p_slot not between 1 and 3 or chosen is null or length(chosen) not between 1 and 80 or chosen ~ '[[:cntrl:]]' then raise exception 'Invalid subject'; end if;
 insert into studylab_preparation.preferences(user_id) values(actor) on conflict do nothing;
 perform 1 from studylab_preparation.preferences where user_id=actor for update;
 if stream in ('Physical Science','Biological Science') then
  if p_slot<>3 or not ((stream='Physical Science' and chosen in ('Chemistry','Information & Communication Technology (ICT)')) or (stream='Biological Science' and chosen in ('Physics','Agricultural Science'))) then raise exception 'Unsupported combination'; end if;
  update studylab_preparation.preferences set option_subject=chosen where user_id=actor;
 elsif stream='Other' then
  names:=studylab_preparation.subjects(actor);
  if exists(select 1 from unnest(names) with ordinality t(s,i) where i<>p_slot and lower(s)=lower(chosen)) then raise exception 'Choose distinct subjects'; end if;
  update studylab_preparation.preferences set custom_subjects[p_slot]=chosen where user_id=actor;
 else raise exception 'Complete your profile first';
 end if;
 return public.studylab_preparation_get();
end;
$$;
create function public.studylab_preparation_change(p_subject text,p_revision integer,p_index integer,p_action text,p_kind text default null,p_item integer default null,p_text text default null,p_done boolean default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=studylab_preparation.require_plus(); plan studylab_preparation.plans%rowtype; u jsonb; items jsonb; item jsonb; title text:=btrim(p_text); today date:=timezone('Asia/Colombo',now())::date; idx text[];
begin
 if not coalesce(p_subject=any(studylab_preparation.subjects(actor)),false) then raise exception 'Subject unavailable'; end if;
 insert into studylab_preparation.plans(user_id,subject,units,revision) values(actor,p_subject,studylab_preparation.catalog(p_subject),0) on conflict do nothing;
 select * into plan from studylab_preparation.plans where user_id=actor and subject=p_subject for update;
 if p_revision is distinct from plan.revision then raise exception 'Records changed; refresh and retry'; end if;
 if p_action='lesson_add' then
  if jsonb_array_length(studylab_preparation.catalog(p_subject))>0 or jsonb_array_length(plan.units)>=100 or title is null or length(title) not between 1 and 180 or title ~ '[[:cntrl:]]' then raise exception 'Invalid custom lesson'; end if;
  if exists(select 1 from jsonb_array_elements(plan.units) x where lower(x->>'title')=lower(title)) then raise exception 'Duplicate lesson'; end if;
  plan.units:=plan.units||jsonb_build_array(jsonb_build_object('id',jsonb_array_length(plan.units)+1,'title',title,'weight',1,'done',false,'reviewed',null,'subtopics','[]'::jsonb,'questions','[]'::jsonb));
 else
  if p_index is null or p_index<0 or p_index>=jsonb_array_length(plan.units) then raise exception 'Invalid lesson'; end if;
  u:=plan.units->p_index;
  if p_action in ('item_add','item_toggle','item_remove') then
   if p_kind is null or p_kind not in ('subtopics','questions') then raise exception 'Invalid checklist'; end if;
   items:=u->p_kind;
   if p_action='item_add' then
    if title is null or length(title) not between 1 and 180 or title ~ '[[:cntrl:]]' or jsonb_array_length(items)>=100 then raise exception 'Invalid checklist entry'; end if;
    if exists(select 1 from jsonb_array_elements(items) x where lower(x->>'title')=lower(title)) then raise exception 'Duplicate entry'; end if;
    items:=items||jsonb_build_array(jsonb_build_object('title',title,'done',false,'completed',null));
    u:=u||jsonb_build_object('done',false);
   else
    if p_item is null or p_item<0 or p_item>=jsonb_array_length(items) then raise exception 'Invalid entry'; end if;
    if p_action='item_remove' then items:=items-p_item;u:=u||jsonb_build_object('done',false);
    else
     if p_done is null then raise exception 'Invalid completion'; end if;
     item:=items->p_item;
     item:=item||jsonb_build_object('done',p_done,'completed',case when p_done then today else null end);
     items:=jsonb_set(items,array[p_item::text],item);
     if not p_done then u:=u||jsonb_build_object('done',false); end if;
    end if;
   end if;
   u:=jsonb_set(u,array[p_kind],items);
  elsif p_action='lesson_complete' then
   if p_done is null then raise exception 'Invalid completion'; end if;
   if p_done and (jsonb_array_length(u->'subtopics')=0 or jsonb_array_length(u->'questions')=0
    or exists(select 1 from jsonb_array_elements((u->'subtopics')||(u->'questions')) x where not coalesce((x->>'done')::boolean,false))) then raise exception 'Complete both checklists first'; end if;
   u:=u||jsonb_build_object('done',p_done);
  elsif p_action='review' then
   if not (u->>'done')::boolean then raise exception 'Complete the lesson first'; end if;
   u:=u||jsonb_build_object('reviewed',today);
  else raise exception 'Invalid action';
  end if;
  plan.units:=jsonb_set(plan.units,array[p_index::text],u);
 end if;
 update studylab_preparation.plans set units=plan.units,revision=revision+1 where user_id=actor and subject=p_subject;
 return public.studylab_preparation_get();
end;
$$;
revoke all on all functions in schema studylab_preparation from public,anon,authenticated;
revoke all on function public.studylab_preparation_get(),public.studylab_preparation_subject(integer,text),public.studylab_preparation_change(text,integer,integer,text,text,integer,text,boolean) from public,anon,authenticated;
grant execute on function public.studylab_preparation_get(),public.studylab_preparation_subject(integer,text),public.studylab_preparation_change(text,integer,integer,text,text,integer,text,boolean) to authenticated;
commit;
