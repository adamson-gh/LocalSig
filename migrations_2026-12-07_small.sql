-- (Dec 7, owner: "Yes") reliability ranks only outages of 25+ customers; the smaller ones are counted here
ALTER TABLE reliability ADD COLUMN small INTEGER;
