set search_path=adoption,public;
insert into stories(names,quote,photo,published,demo) values
('Emily & Max','Max has brought so much joy to our family. Our walks are the best part of my day.','/media/story0.webp',true,true),
('Daniel & Luna','She went from a shy shelter cat to the biggest cuddlebug.','/media/story1.webp',true,true),
('Priya & Rocky','From our very first meeting, it felt like he was already home.','/media/story2.webp',true,true);
insert into places select distinct 'United States',city,postal,lat,lon from pets on conflict do nothing;
reset search_path;
