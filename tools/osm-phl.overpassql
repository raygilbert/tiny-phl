[out:json][timeout:180][bbox:39.850,-75.295,39.908,-75.185];
(
  nwr["aeroway"];
  nwr["building"];
  way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|residential|unclassified|service)$"];
  way["railway"];
  nwr["natural"~"^(water|wetland|wood|scrub|grassland)$"];
  way["waterway"];
  nwr["landuse"];
  nwr["leisure"];
  nwr["man_made"];
  nwr["amenity"="parking"];
);
out geom;
