-- Fictional demo content for the local demo. Do not run against a live project.
set search_path=adoption,public;
update pets set vaccinated=true where demo and health ilike 'Vaccinated%';
insert into volunteer_opportunities(org,title,description,city,skills)
select id,'Weekend dog walker (demo)','Walk two or three calm dogs on Saturday mornings. We pair new volunteers with an experienced walker.','Austin, TX','Comfortable handling dogs on a lead' from organizations where id='00000000-0000-4000-9000-000000000001';
insert into articles(slug,title,excerpt,body,category,photo,published,demo) values
('first-week-with-a-rescue-dog','Your first week with a rescue dog','Keep the first days quiet, predictable and short on visitors.',E'## Start with a quiet room\n\nGive your dog one calm space with a bed, water and an easy way to retreat. Let them explore the rest of the home gradually.\n\n## Keep the routine simple\n\n- Feed at the same times each day\n- Use the same door and spot for toilet breaks\n- Keep walks short and on a secure lead\n\n## See a vet early\n\nBook a check-up in the first week and bring any medical records the caregiver gave you. Ask your vet before changing food or medication.','Dog care','/media/buddy.webp',true,true),
('introducing-a-new-cat','Introducing a new cat to your home','Scent first, sight second, shared space last.',E'## Begin with separate rooms\n\nGive the new cat their own room with food, water, litter and a hiding place.\n\n## Swap scents\n\nExchange bedding between pets for a few days before they meet.\n\n## Meet through a barrier\n\nUse a gate or a door left slightly open. Stop if either animal growls, freezes or hides, and try again later.','Cat care','/media/luna.webp',true,true)
on conflict do nothing;
reset search_path;
