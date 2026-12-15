// People mode: profile rules shared by the game (browser) and build_people.js (Node).
// A profile is { born, bornPrec, died, diedPrec, living, gender, bplace: { place, country, lat, lon } | null, jobs: [occupation] }.
// Dates are years (negative = BC); precision follows Wikidata: 9 = year, 8 = decade, 7 = century. Dates Wikidata marks
// "circa" count as century precision. Birthplaces come from Pantheon: the present-day country of the birth town.

// ---------- Profession taxonomy: MIT Pantheon (pantheon.world, CC BY-SA 4.0) ----------
// Domain > industry > occupation. The same occupation is a hit (green), the same industry orange, the same domain a splash (yellow).
const PANTHEON = {
  "ARTS": { "DANCE": ["DANCER"], "DESIGN": ["ARCHITECT", "COMIC ARTIST", "DESIGNER", "FASHION DESIGNER", "GAME DESIGNER"], "FILM AND THEATRE": ["ACTOR", "COMEDIAN", "FILM DIRECTOR"],
    "FINE ARTS": ["ARTIST", "PAINTER", "PHOTOGRAPHER", "SCULPTOR"], "MUSIC": ["COMPOSER", "CONDUCTOR", "MUSICIAN", "SINGER"] },
  "BUSINESS & LAW": { "BUSINESS": ["BUSINESSPERSON", "PRODUCER"], "LAW": ["LAWYER"] },
  "EXPLORATION": { "EXPLORERS": ["ASTRONAUT", "EXPLORER"] },
  "HUMANITIES": { "HISTORY": ["HISTORIAN"], "LANGUAGE": ["CRITIC", "JOURNALIST", "LINGUIST", "WRITER"], "PHILOSOPHY": ["PHILOSOPHER"] },
  "INSTITUTIONS": { "GOVERNMENT": ["DIPLOMAT", "JUDGE", "NOBLEMAN", "POLITICIAN", "PUBLIC WORKER"], "MILITARY": ["MILITARY PERSONNEL", "PILOT"], "RELIGION": ["RELIGIOUS FIGURE"] },
  "PUBLIC FIGURE": { "ACTIVISM": ["SOCIAL ACTIVIST"], "COMPANIONS": ["COMPANION"],
    "MEDIA PERSONALITY": ["CELEBRITY", "CHEF", "INSPIRATION", "MAGICIAN", "MODEL", "OCCULTIST", "PORNOGRAPHIC ACTOR", "PRESENTER", "YOUTUBER"], "OUTLAWS": ["EXTREMIST", "MAFIOSO", "PIRATE"] },
  "SCIENCE & TECHNOLOGY": { "COMPUTER SCIENCE": ["COMPUTER SCIENTIST"], "ENGINEERING": ["ENGINEER"], "INVENTION": ["INVENTOR"], "MATH": ["MATHEMATICIAN", "STATISTICIAN"], "MEDICINE": ["PHYSICIAN"],
    "NATURAL SCIENCES": ["ARCHAEOLOGIST", "ASTRONOMER", "BIOLOGIST", "CHEMIST", "GEOLOGIST", "PHYSICIST"], "SOCIAL SCIENCES": ["ANTHROPOLOGIST", "ECONOMIST", "GEOGRAPHER", "POLITICAL SCIENTIST", "PSYCHOLOGIST", "SOCIOLOGIST"] },
  "SPORTS": { "INDIVIDUAL SPORTS": ["ATHLETE", "BADMINTON PLAYER", "BOXER", "BULLFIGHTER", "CHESS PLAYER", "CYCLIST", "FENCER", "GAMER", "GOLFER", "GO PLAYER", "GYMNAST", "HANDBALL PLAYER", "MARTIAL ARTS", "MOUNTAINEER", "POKER PLAYER", "RACING DRIVER", "SKATER", "SKIER", "SNOOKER", "SWIMMER", "TABLE TENNIS PLAYER", "TENNIS PLAYER", "WRESTLER"],
    "TEAM SPORTS": ["AMERICAN FOOTBALL PLAYER", "BASEBALL PLAYER", "BASKETBALL PLAYER", "COACH", "CRICKETER", "HOCKEY PLAYER", "REFEREE", "RUGBY PLAYER", "SOCCER PLAYER", "VOLLEYBALL PLAYER"] },
};
const GROUP_OF = {}, DOMAIN_OF = {};   // occupation -> industry, industry -> domain
for (const [domain, industries] of Object.entries(PANTHEON)) for (const [industry, occs] of Object.entries(industries)) { DOMAIN_OF[industry] = domain; for (const o of occs) GROUP_OF[o] = industry; }
// "SOCCER PLAYER" -> "Soccer player"
const fmtJob = (s) => s.charAt(0) + s.slice(1).toLowerCase();

// ---------- Fallback rules for people Pantheon does not cover ----------
// Each rule matches Wikidata occupation labels (occ) and Wikipedia category names (cat). The best rule is mapped to its
// Pantheon occupation (RULE_TO_PANTHEON). Groups only organise the rules; they play no part in scoring.
const TAXONOMY = [
  ["Film, TV & stage", [
    ["Actor", /\b(actor|actress)\b/, /\b(actors|actresses)\b/],
    ["Comedian", /\b(comedian|humorist|satirist)\b/, /\b(comedians|humorists|satirists)\b/],
    ["Director", /\b(film director|television director|theatre director|music video director|^director$|filmmaker|documentary filmmaker|documentarian)\b/, /\b(directors|filmmakers)\b/],
    ["Screenwriter", /\b(screenwriter|television writer|showrunner)\b/, /\b(screenwriters|television writers|showrunners)\b/],
    ["Producer", /^(film producer|television producer|theatrical producer|executive producer|producer)$/, /\b(film producers|television producers|theatre producers|theatrical producers)\b/],
    ["TV or radio host", /\b(presenter|talk show host|game show host|radio personality|television personality|media personality|disc jockey|podcaster|youtuber|announcer|broadcaster)\b/i, /\b(presenters|talk show hosts|game show hosts|radio personalities|television personalities|television hosts|radio hosts|disc jockeys|podcasters|youtubers|broadcasters)\b/i],
    ["Dancer", /\b(dancer|choreographer)\b/, /\b(dancers|choreographers|ballerinas)\b/],
    ["Model", /\b(model|playboy playmate|beauty pageant)\b/i, /\b(models|playmates|beauty pageant)\b/i],
    ["Magician or circus performer", /\b(magician|illusionist|circus performer|escapologist|stunt performer)\b/, /\b(magicians|illusionists|circus performers|escapologists|stunt performers)\b/],
  ]],
  ["Music", [
    ["Singer", /\b(singer|vocalist|yodeler)\b/, /\b(singers|vocalists|sopranos|tenors|baritones|mezzo-sopranos)\b/],
    ["Rapper", /\brapper\b/, /\brappers\b/],
    ["Instrumentalist", /\b(musician|guitarist|pianist|drummer|violinist|bassist|saxophonist|trumpeter|keyboardist|organist|banjoist|percussionist|harpsichordist|mandolinist|cellist|harmonicist|multi-instrumentalist|bandleader|virtuoso)\b/, /\b(guitarists|pianists|drummers|violinists|bassists|saxophonists|trumpeters|keyboardists|organists|banjoists|percussionists|cellists|harmonica players|multi-instrumentalists|bandleaders|musicians)\b/],
    ["Songwriter", /\b(songwriter|lyricist)\b/, /\b(songwriters|lyricists)\b/],
    ["Composer", /\b(composer|chapelmaster|music arranger)\b/, /\b(composers)\b/],
    ["Conductor", /\b(conductor|orchestra leader)\b/, /\b(conductors \(music\)|conductors)\b/],
    ["Record producer or DJ", /\b(record producer|dj producer|music producer)\b/i, /\b(record producers|djs)\b/i],
  ]],
  ["Visual arts & design", [
    ["Painter", /\b(painter|watercolorist|muralist|pastellist)\b/, /\b(painters|watercolorists|muralists)\b/],
    ["Sculptor", /\bsculptor\b/, /\bsculptors\b/],
    ["Photographer", /\bphotographer\b/, /\bphotographers\b/],
    ["Illustrator or cartoonist", /\b(illustrator|cartoonist|comics artist|comics writer|caricaturist|animator|printmaker|engraver|lithographer|graphic artist|street artist|graffiti artist)\b/, /\b(illustrators|cartoonists|comics artists|comics writers|caricaturists|animators|printmakers|engravers|lithographers|street artists|graffiti artists)\b/],
    ["Architect", /^architect$/, /\barchitects\b/],
    ["Designer", /\b(designer|couturier)\b/, /\b(designers|couturiers)\b/],
  ]],
  ["Writing & journalism", [
    ["Novelist", /\b(novelist|science fiction writer|crime fiction writer|fantasy writer|short story writer|children's writer|young adult author|(?<!non-)fiction writer|horror writer|mystery writer)\b/, /\b(novelists|short story writers|children's writers|fantasy writers|science fiction writers|horror writers|mystery writers|crime writers|thriller writers|(?<!non-)fiction writers|children's book writers)\b/],
    ["Poet", /\b(poet|hymnwriter|librettist)\b/, /\b(poets|hymnwriters|librettists)\b/],
    ["Playwright", /\b(playwright|dramatist|dramaturge|tragedy writer)\b/, /\b(playwrights|dramatists)\b/],
    ["Non-fiction writer", /^(writer|author|essayist|non-fiction writer|biographer|travel writer|political writer|science writer|prose writer)$/, /\b(writers|essayists|biographers|travel writers|non-fiction writers|women writers)\b/],
    ["Journalist", /\b(journalist|reporter|columnist|war correspondent|correspondent|newspaper editor|editor)\b/, /\b(journalists|reporters|columnists|war correspondents|newspaper editors|editors)\b/],
    ["Critic", /\bcritic\b/, /\bcritics\b/],
    ["Translator", /\btranslator\b/, /\btranslators\b/],
  ]],
  ["Science & academia", [
    ["Physicist", /\bphysicist\b/, /\bphysicists\b/],
    ["Chemist", /\b(chemist|biochemist)\b/, /\b(chemists|biochemists)\b/],
    ["Biologist", /\b(biologist|zoologist|botanist|naturalist|geneticist|ecologist|ethologist|mycologist|microbiologist|primatologist|entomologist|ornithologist)\b/, /\b(biologists|zoologists|botanists|naturalists|geneticists|ecologists|ethologists|microbiologists|primatologists|entomologists|ornithologists)\b/],
    ["Mathematician", /\b(mathematician|statistician|logician)\b/, /\b(mathematicians|statisticians|logicians)\b/],
    ["Astronomer", /\b(astronomer|astrophysicist|cosmologist)\b/, /\b(astronomers|astrophysicists|cosmologists)\b/],
    ["Computer scientist", /\b(computer scientist|programmer|software developer|software engineer|cryptographer)\b/, /\b(computer scientists|programmers|software engineers|cryptographers)\b/],
    ["Engineer", /\bengineer\b/, /\bengineers\b/],
    ["Inventor", /\binventor\b/, /\binventors\b/],
    ["Economist", /\beconomist\b/, /\beconomists\b/],
    ["Philosopher", /\bphilosopher\b|\b(epistemologist|logician)\b/, /\bphilosophers\b/],
    ["Historian", /\b(historian|archaeologist|egyptologist)\b/, /\b(historians|archaeologists|egyptologists)\b/],
    ["Psychologist", /\b(psychologist|psychoanalyst|neuroscientist)\b/, /\b(psychologists|psychoanalysts|neuroscientists)\b/],
    ["Social scientist", /\b(sociologist|anthropologist|political scientist|linguist|ethnologist|geographer|philologist|political theorist)\b/, /\b(sociologists|anthropologists|political scientists|linguists|ethnologists|geographers|philologists|political theorists)\b/],
    ["Geologist", /\b(geologist|paleontologist|geophysicist)\b/, /\b(geologists|paleontologists|palaeontologists)\b/],
  ]],
  ["Politics & government", [
    ["Head of state or government", /\b(head of state|head of government|president|prime minister|chancellor of|premier)\b/, /^(presidents|prime ministers|chancellors|premiers|first ministers|vice presidents) of\b|\bheads of (state|government)\b/i],
    ["Politician", /\b(politician|statesperson|statesman|governor|mayor|member of parliament|minister|senator|legislator|congressperson)\b/, /\b(politicians|senators|governors|mayors|members of (the )?.*(house|parliament|congress|senate|assembly|legislature|bundestag|duma)|cabinet|secretaries of)\b/i],
    ["Diplomat", /\b(diplomat|ambassador|consul)\b/, /\b(diplomats|ambassadors)\b/],
    ["Activist", /\b(activist|advocate|human rights defender|suffragist|suffragette|feminist|abolitionist|environmentalist|conservationist|trade unionist|social reformer|humanitarian|pacifist)\b/, /\b(activists|advocates|suffragists|suffragettes|feminists|abolitionists|environmentalists|conservationists|trade unionists|humanitarians|pacifists)\b/],
    ["Revolutionary", /\b(revolutionary|freedom fighter|resistance fighter|partisan|militant|guerrilla)\b/, /\b(revolutionaries|resistance members|guerrillas)\b/],
  ]],
  ["Royalty & nobility", [
    ["Monarch", /\b(monarch|king|queen regnant|emperor|empress|sovereign|sultan|pharaoh|ruler|tsar|czar|shah|caliph)\b/, /\b(monarchs|kings|queens regnant|emperors|empresses|sultans|pharaohs|tsars|caliphs|rulers)\b/],
    ["Royal or noble", /\b(royalty|aristocrat|consort|princess|prince|duke|duchess|noble|lady-in-waiting|courtier)\b/, /\b(princesses|princes|dukes|duchesses|consorts|nobility|countesses|ladies-in-waiting)\b/],
  ]],
  ["Law", [
    ["Lawyer", /\b(lawyer|barrister|attorney|solicitor|prosecutor|jurist)\b/, /\b(lawyers|barristers|attorneys|solicitors|prosecutors|jurists)\b/],
    ["Judge", /\bjudge\b|\bjustice\b/, /\b(judges|justices)\b/],
  ]],
  ["Military", [
    ["Military officer", /\b(military officer|army officer|naval officer|air force officer|admiral|general|generalfeldmarschall|military leader|military commander|field marshal|strategist|military theorist|conquistador|conqueror)\b/i, /\b(generals|admirals|field marshals|military personnel|military leaders|army officers|navy officers|air force officers|conquistadors|military commanders)\b/i],
    ["Soldier", /\b(soldier|military personnel|warrior|samurai|knight|marine)\b/, /\b(soldiers|warriors|samurai|knights)\b/],
    ["Spy", /\b(spy|intelligence officer|secret agent)\b/, /\b(spies|intelligence officers)\b/],
  ]],
  ["Sport", [
    ["American football player", /\bamerican football (player|quarterback)\b/, /\b(american football (players|quarterbacks|running backs|wide receivers)|quarterbacks)\b/i],
    ["Basketball player", /\bbasketball player\b/, /\bbasketball players\b/],
    ["Baseball player", /\bbaseball player\b/, /\b(baseball players|baseball pitchers|baseball outfielders|baseball first basemen|major league baseball players)\b/i],
    ["Footballer (soccer)", /\b(association football player|footballer|soccer player)\b/, /\b(footballers|soccer players)\b/],
    ["Ice hockey player", /\bice hockey player\b/, /\bice hockey (players|centres|left wingers|right wingers|defencemen|goaltenders)\b/],
    ["Tennis player", /\btennis player\b/, /\btennis players\b/],
    ["Golfer", /\bgolfer\b/, /\bgolfers\b/],
    ["Boxer", /\bboxer\b/, /\bboxers\b/],
    ["Wrestler", /\bwrestler\b/, /\bwrestlers\b/],
    ["Martial artist", /\b(martial artist|karateka|judoka|taekwondo|kickboxer|mixed martial artist|jeet kune do)\b/, /\b(martial artists|karateka|judoka|taekwondo practitioners|kickboxers)\b/],
    ["Racing driver", /\b(racing (automobile )?driver|motorcycle racer|racecar driver|formula one driver|nascar)\b/i, /\b(racing drivers|motorcycle racers|nascar)\b/i],
    ["Track and field athlete", /\b(athletics competitor|sprinter|long-distance runner|middle-distance runner|hurdler|long jumper|high jumper|decathlete|marathon)\b/, /\b(sprinters|long-distance runners|middle-distance runners|hurdlers|long jumpers|high jumpers|decathletes|marathon runners|athletes \(track and field\)|male athletes|female athletes)\b/],
    ["Swimmer or diver", /\b(swimmer|diver)\b/, /\b(swimmers|divers)\b/],
    ["Gymnast or skater", /\b(gymnast|figure skater|skateboarder|snowboarder|skier)\b/, /\b(gymnasts|figure skaters|skateboarders|snowboarders|skiers)\b/],
    ["Cricketer", /\bcricketer\b/, /\bcricketers\b/],
    ["Cyclist", /\bcyclist\b/, /\bcyclists\b/],
    ["Chess or poker player", /\b(chess player|poker player)\b/, /\b(chess players|poker players|chess grandmasters)\b/],
    ["Other athlete", /\b(bodybuilder|polo player|rugby|volleyball player|rower|equestrian|surfer|bowler)\b/, /\b(bodybuilders|polo players|rugby union players|rugby league players|volleyball players|rowers|surfers)\b/i],
    ["Coach or sports executive", /\b(coach|sports executive|team owner|nascar team owner)\b/i, /\b(coaches|managers|sports executives|team owners|general managers)\b/],
  ]],
  ["Business", [
    ["Entrepreneur", /\b(entrepreneur|businessperson|business magnate|businessman|businesswoman|industrialist|manufacturer|merchant|real estate developer|media proprietor|restaurateur|trader)\b/, /\b(businesspeople|businessmen|businesswomen|entrepreneurs|industrialists|founders|company founders|restaurateurs|merchants|real estate developers|media proprietors|chief executives|billionaires)\b/],
    ["Executive", /\b(chief executive officer|business executive|music executive|executive|corporate director)\b/, /\b(chief executives|business executives|music industry executives|corporate directors|chairmen)\b/],
    ["Banker or investor", /\b(banker|investor|financier|stockbroker)\b/, /\b(bankers|investors|financiers|stockbrokers)\b/],
    ["Chef", /\b(chef|cook)\b/, /\b(chefs|cooks)\b/],
  ]],
  ["Public service", [
    ["Doctor", /\b(physician|surgeon|psychiatrist|pediatrician|medical doctor)\b/, /\b(physicians|surgeons|psychiatrists|pediatricians)\b/],
    ["Nurse", /\bnurse\b/, /\bnurses\b/],
    ["Teacher", /\b(teacher|school teacher|pedagogue|educator|music educator|governess)\b/, /\b(schoolteachers|educators|teachers)\b/],
    ["Police or law enforcement", /\b(police officer|sheriff|lawman|detective|marshal)\b/, /\b(police officers|sheriffs|lawmen|detectives)\b/],
    ["Civil servant", /\b(civil servant|official|functionary|librarian|postmaster)\b/, /\b(civil servants|librarians|officials)\b/],
  ]],
  ["Religion", [
    ["Clergy", /\b(priest|bishop|archbishop|pope|pastor|preacher|cleric|imam|christian minister|muslim minister|evangelist|rabbi|cardinal|deacon|parson|missionary|religious leader)\b/i, /\b(priests|bishops|archbishops|popes|pastors|preachers|clergy|imams|evangelists|rabbis|cardinals|missionaries)\b/],
    ["Religious founder or prophet", /\b(founder of religion|prophet|messiah|guru)\b/, /\b(prophets|founders of religions|religious leaders|gurus)\b/],
    ["Theologian", /\btheologian\b/, /\btheologians\b/],
    ["Monk or nun", /\b(monk|nun|friar|abbot|abbess|hermit)\b/, /\b(monks|nuns|friars|abbots|abbesses|hermits)\b/],
  ]],
  ["Exploration & aviation", [
    ["Explorer", /\b(explorer|discoverer|navigator|seafarer|traveler|world traveler|polar explorer|mountaineer|frontiersman)\b/, /\b(explorers|navigators|mountaineers|frontiersmen)\b/],
    ["Astronaut", /\b(astronaut|cosmonaut)\b/, /\b(astronauts|cosmonauts)\b/],
    ["Aviator", /\b(aviator|aircraft pilot|pilot|aviatrix)\b/, /\b(aviators|aviatrices|aircraft pilots)\b/],
  ]],
  ["Crime", [
    ["Gangster or outlaw", /\b(gangster|mobster|outlaw|drug lord|bootlegger|rum-runner|bank robber|pirate)\b/, /\b(gangsters|mobsters|outlaws|drug lords|bootleggers|bank robbers|pirates)\b/],
    ["Murderer", /\b(serial killer|murderer|assassin|mass murderer)\b/, /\b(serial killers|murderers|assassins|mass murderers)\b/],
    ["Terrorist or war criminal", /\b(terrorist|war criminal|holocaust perpetrator)\b/i, /\b(terrorists|war criminals|holocaust perpetrators)\b/i],
  ]],
  // For people known for what happened to them rather than for a job. Mostly set by hand in people_overrides.json.
  ["Other", [
    ["Crime victim", /\b(murder victim|lynching victim)\b/, /\b(lynching victims|murder victims)\b/],
    ["Enslaved person", /\b(slave|enslaved person)\b/, /\b(enslaved people|slaves)\b/],
    ["Medical subject", /\b(medical subject)\b/, /^$/],
  ]],
];
// Occupations that say little about what someone is known for. They never count.
const IGNORE_OCC = /^(autobiographer|memoirist|diarist|philanthropist|art collector|collector|socialite|public figure|celebrity|nobel prize winner|recording artist|entertainer|artist|performing artist|music artist|university teacher|professor|academic|researcher|lecturer|docent|patron of the arts|intellectual|polymath|orator|spokesperson|publicist|exlibrist|esperantist|beekeeper|farmer|rancher|hunter|laborer|union member|consultant|manager|leader|captain|clerk|waiter|salesperson|bouncer|employee|motivational speaker|blogger|political pundit|conspiracy theorist|anti-communist|anti-vaccine activist|astrologer|occultist|futurist|thaumaturge|improviser|narrator|audiobook narrator|draftsperson|architectural drafter|scenographer|theatre manager|impresario|talent agent|talent manager|nightclub owner|showman|aphorist|fabulist|humanist|aircraft owner)$/i;
// Short descriptions ("American singer and actress") are matched with the occupation pattern, without its anchors.
const DESC_EXTRA = { Clergy: /(?<!prime |foreign |chief |cabinet |finance |deputy )\bminister\b(?! (of|for)\b)/i, "Entrepreneur": /\b(business ?(man|woman|person)|tycoon|magnate|heiress)\b/i, "Head of state or government": /\b(president|prime minister|chancellor|premier) of\b/i };
const LEAVES = TAXONOMY.flatMap(([group, leaves]) => leaves.map(([name, occ, cat]) => ({ group, name, occ, cat,
  desc: new RegExp(occ.source.replace(/\^|\$/g, "\\b"), "i") })));
const RULE_GROUP = Object.fromEntries(LEAVES.map((l) => [l.name, l.group]));
const RULE_TO_PANTHEON = {
  "Actor": "ACTOR", "Comedian": "COMEDIAN", "Director": "FILM DIRECTOR", "Screenwriter": "WRITER", "Producer": "PRODUCER", "TV or radio host": "PRESENTER", "Dancer": "DANCER", "Model": "MODEL",
  "Magician or circus performer": "MAGICIAN", "Singer": "SINGER", "Rapper": "SINGER", "Instrumentalist": "MUSICIAN", "Songwriter": "MUSICIAN", "Composer": "COMPOSER", "Conductor": "CONDUCTOR",
  "Record producer or DJ": "MUSICIAN", "Painter": "PAINTER", "Sculptor": "SCULPTOR", "Photographer": "PHOTOGRAPHER", "Illustrator or cartoonist": "COMIC ARTIST", "Architect": "ARCHITECT", "Designer": "DESIGNER",
  "Novelist": "WRITER", "Poet": "WRITER", "Playwright": "WRITER", "Non-fiction writer": "WRITER", "Journalist": "JOURNALIST", "Critic": "CRITIC", "Translator": "WRITER",
  "Physicist": "PHYSICIST", "Chemist": "CHEMIST", "Biologist": "BIOLOGIST", "Mathematician": "MATHEMATICIAN", "Astronomer": "ASTRONOMER", "Computer scientist": "COMPUTER SCIENTIST", "Engineer": "ENGINEER",
  "Inventor": "INVENTOR", "Economist": "ECONOMIST", "Philosopher": "PHILOSOPHER", "Historian": "HISTORIAN", "Psychologist": "PSYCHOLOGIST", "Social scientist": "SOCIOLOGIST", "Geologist": "GEOLOGIST",
  "Head of state or government": "POLITICIAN", "Politician": "POLITICIAN", "Diplomat": "DIPLOMAT", "Activist": "SOCIAL ACTIVIST", "Revolutionary": "SOCIAL ACTIVIST", "Monarch": "POLITICIAN", "Royal or noble": "NOBLEMAN",
  "Lawyer": "LAWYER", "Judge": "JUDGE", "Military officer": "MILITARY PERSONNEL", "Soldier": "MILITARY PERSONNEL", "Spy": "MILITARY PERSONNEL",
  "American football player": "AMERICAN FOOTBALL PLAYER", "Basketball player": "BASKETBALL PLAYER", "Baseball player": "BASEBALL PLAYER", "Footballer (soccer)": "SOCCER PLAYER", "Ice hockey player": "HOCKEY PLAYER",
  "Tennis player": "TENNIS PLAYER", "Golfer": "GOLFER", "Boxer": "BOXER", "Wrestler": "WRESTLER", "Martial artist": "MARTIAL ARTS", "Racing driver": "RACING DRIVER", "Track and field athlete": "ATHLETE",
  "Swimmer or diver": "SWIMMER", "Gymnast or skater": "GYMNAST", "Cricketer": "CRICKETER", "Cyclist": "CYCLIST", "Chess or poker player": "CHESS PLAYER", "Other athlete": "ATHLETE", "Coach or sports executive": "COACH",
  "Entrepreneur": "BUSINESSPERSON", "Executive": "BUSINESSPERSON", "Banker or investor": "BUSINESSPERSON", "Chef": "CHEF",
  "Doctor": "PHYSICIAN", "Nurse": "PUBLIC WORKER", "Teacher": "PUBLIC WORKER", "Police or law enforcement": "PUBLIC WORKER", "Civil servant": "PUBLIC WORKER",
  "Clergy": "RELIGIOUS FIGURE", "Religious founder or prophet": "RELIGIOUS FIGURE", "Theologian": "RELIGIOUS FIGURE", "Monk or nun": "RELIGIOUS FIGURE",
  "Explorer": "EXPLORER", "Astronaut": "ASTRONAUT", "Aviator": "PILOT", "Gangster or outlaw": "MAFIOSO", "Murderer": "EXTREMIST", "Terrorist or war criminal": "EXTREMIST",
  "Crime victim": "CELEBRITY", "Enslaved person": "CELEBRITY", "Medical subject": "CELEBRITY",
};
const MAX_JOBS = 3;
// Professions from Wikidata occupation labels and Wikipedia category names. Leaves found in both sources rank first,
// then those found in categories only, then by how many occupations match. At most MAX_JOBS are kept.
const MINOR = new Set(["Non-fiction writer", "Producer", "Songwriter", "Translator", "Critic", "Teacher", "Civil servant", "Royal or noble", "Soldier"]);
function jobsOf(occLabels, cats, desc) {
  const score = {}, inDesc = new Map();   // leaf -> where the short description names it
  const d = (desc || "").replace(/\(.*?\)/g, "");
  for (const l of LEAVES) { const m = d.match(l.desc) || (DESC_EXTRA[l.name] && d.match(DESC_EXTRA[l.name])); if (m) inDesc.set(l.name, m.index); }
  const rank = (n) => (inDesc.has(n) ? 1000 - inDesc.get(n) : 0) + 10 * (fromCats.get(n) || 0) + (score[n] || 0) + (score[n] && fromCats.has(n) ? 5 : 0);
  for (const label of occLabels) {
    if (IGNORE_OCC.test(label)) continue;
    for (const l of LEAVES) if (l.occ.test(label)) { score[l.name] = (score[l.name] || 0) + 1; break; }
  }
  const fromCats = new Map();   // leaf -> how many categories name it
  for (const c of cats) {
    if (/^(fictional|films|songs|albums|works|books|novels|plays|paintings|characters)\b/i.test(c)) continue;
    for (const l of LEAVES) if (l.cat.test(c)) { fromCats.set(l.name, (fromCats.get(l.name) || 0) + 1); break; }
  }
  let all = [...new Set([...Object.keys(score), ...fromCats.keys(), ...inDesc.keys()])];
  // Wikidata lists side jobs freely: when the description or categories name a job, its other occupations do not count.
  if (all.some((n) => inDesc.has(n) || fromCats.has(n))) all = all.filter((n) => inDesc.has(n) || fromCats.has(n));
  // A job named by one category and nothing else is usually a side note (a footballing prime minister): drop it when stronger ones exist.
  const strong = (n) => inDesc.has(n) || (fromCats.get(n) || 0) >= 2 || (fromCats.has(n) && score[n]);
  if (all.some(strong)) all = all.filter(strong);
  // Minor leaves are often side jobs (an actor who produces): they only count when nothing else was found.
  const major = all.filter((n) => !MINOR.has(n) || inDesc.has(n));
  const pool = major.length ? major : all;
  // "Non-fiction writer" is the catch-all for writing: drop it when a more specific writing leaf is there.
  const writing = pool.filter((n) => RULE_GROUP[n] === "Writing & journalism" && n !== "Non-fiction writer");
  return pool.filter((n) => !(n === "Non-fiction writer" && writing.length))
    .sort((a, b) => rank(b) - rank(a) || a.localeCompare(b))
    .slice(0, MAX_JOBS);
}

// ---------- Category fallbacks (used when Wikidata has no date) ----------
// "1952 births", "1950s births", "5th-century BC births"
function yearFromCats(cats, kind) {
  for (const c of cats) {
    let m = c.match(new RegExp("^(\\d+)( BC)? " + kind + "$")); if (m) return [m[2] ? -+m[1] : +m[1], 9];
    m = c.match(new RegExp("^(\\d+)0s( BC)? " + kind + "$")); if (m) return [(m[2] ? -1 : 1) * +m[1] * 10, 8];
    m = c.match(new RegExp("^(\\d+)(st|nd|rd|th)-century( BC)? " + kind + "$")); if (m) return [(m[3] ? -1 : 1) * ((+m[1] - 1) * 100 + 50), 7];
  }
  return null;
}

// ---------- Building a profile ----------
// Wikidata time strings: "+1952-03-01T00:00:00Z" or "-0099-07-13T00:00:00Z" (astronomical years: 0 = 1 BC).
function wdYear(s) { const m = s.match(/^([+-]?)(\d+)-/); if (!m) return null; const y = +m[2]; return m[1] === "-" ? -(y + 1) : y || -1; }
// values: ["time~precision", or "time~precision~c" when marked circa]. Keep the most precise one.
function bestDate(values, circa) {
  let best = null;
  for (const v of values) {
    const [t, p, c] = v.split("~"), y = wdYear(t);
    const prec = Math.min(+p, 9, c === "c" || circa ? 7 : 9);
    if (y != null && (!best || prec > best[1])) best = [y, prec];
  }
  return best;
}
const GENDER_Q = { Q6581097: "Male", Q6581072: "Female", Q2449503: "Male", Q1052281: "Female", Q15145778: "Male", Q15145779: "Female" };
function genderOf(qids) { if (!qids.length) return null; for (const q of qids) if (GENDER_Q[q]) return GENDER_Q[q]; return /^Q\d+$/.test(qids[0]) ? "Non-binary" : null; }
// Pantheon's country names; Wikidata (used for hand fixes and for guesses Pantheon lacks) sometimes names them differently.
const COUNTRY_NAME = { "Turkey": "Türkiye", "Czech Republic": "Czechia", "Myanmar": "Myanmar (Burma)", "People's Republic of China": "China", "Kingdom of the Netherlands": "Netherlands",
  "Kingdom of Denmark": "Denmark", "The Gambia": "Gambia", "Republic of Ireland": "Ireland", "State of Palestine": "Palestine", "Ivory Coast": "Côte d'Ivoire", "Eswatini": "Swaziland" };
// row: { births, deaths, genders (qids), occs (labels), circa: { born, died }, pantheon: occupation, bplace }; cats: Wikipedia categories.
function buildProfile(row, cats, desc) {
  const circa = row.circa || {};
  const b = bestDate(row.births, circa.born) || yearFromCats(cats, "births"), d = bestDate(row.deaths, circa.died) || yearFromCats(cats, "deaths");
  const living = !d && cats.includes("Living people");
  return { born: b ? b[0] : null, bornPrec: b ? Math.max(b[1], 7) : 0, died: d ? d[0] : null, diedPrec: d ? Math.max(d[1], 7) : 0, living,
    gender: genderOf(row.genders), bplace: row.bplace ? { ...row.bplace, country: COUNTRY_NAME[row.bplace.country] || row.bplace.country } : null,
    jobs: row.pantheon ? [row.pantheon] : jobsOf(row.occs, cats, desc).slice(0, 1).map((r) => RULE_TO_PANTHEON[r]) };
}

// ---------- Comparing a guess with the answer ----------
// BC years group the same way as AD ones: 100-199 BC is "100s BC".
const bucket = (y, unit) => (y < 0 ? -1 - Math.floor(-y / unit) : Math.floor(y / unit));
const decadeOf = (y) => bucket(y, 10), centuryOf = (y) => bucket(y, 100);
function fmtYears(y, unit) { return Math.floor(Math.abs(y) / unit) * unit + "s" + (y < 0 ? " BC" : ""); }
function fmtCentury(y) { return fmtYears(y, 100); }
function fmtDecade(y) { return fmtYears(y, 10); }
// Dates are compared only as precisely as both are known: decades when both are known to the decade or better,
// otherwise centuries. Same decade = hit, same century = splash. When not a hit, the arrow says which way the answer
// lies, as in Spotle: "up" = the answer is later than the guess.
function cmpYear(a, ap, g, gp) {
  if (a == null || g == null) return { st: "miss", arrow: "" };
  const arrow = a > g ? "up" : a < g ? "down" : "";
  if (centuryOf(a) !== centuryOf(g)) return { st: "miss", arrow };
  if (Math.min(ap, gp) <= 7 || decadeOf(a) === decadeOf(g)) return { st: "hit", arrow: "" };
  return { st: "splash", arrow };
}
// Great-circle distance in km and the compass direction from the guess's birthplace to the answer's.
function distance(from, to) {
  const r = Math.PI / 180, dLat = (to.lat - from.lat) * r, dLon = (to.lon - from.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(from.lat * r) * Math.cos(to.lat * r) * Math.sin(dLon / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
  const y = Math.sin(dLon) * Math.cos(to.lat * r), x = Math.cos(from.lat * r) * Math.sin(to.lat * r) - Math.sin(from.lat * r) * Math.cos(to.lat * r) * Math.cos(dLon);
  const bearing = (Math.atan2(y, x) / r + 360) % 360;
  return { km: Math.round(km), dir: ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(bearing / 45) % 8] };
}
const NEAR_KM = 1000;   // a birthplace in another country within this distance is a splash
// Returns { born, died, gender, place, job }, each { st: "hit" | "splash" | "miss", ... }.
function compareProfiles(ans, guess) {
  const out = {};
  out.born = cmpYear(ans.born, ans.bornPrec, guess.born, guess.bornPrec);
  if (ans.living && guess.living) out.died = { st: "hit", arrow: "" };
  else if (ans.living) out.died = { st: "miss", arrow: "up" };     // the answer is still alive: later than any death
  else if (guess.living) out.died = { st: "miss", arrow: "down" };
  else out.died = cmpYear(ans.died, ans.diedPrec, guess.died, guess.diedPrec);
  out.gender = { st: ans.gender && ans.gender === guess.gender ? "hit" : "miss" };
  if (ans.bplace && guess.bplace) {
    const d = distance(guess.bplace, ans.bplace);
    out.place = { st: ans.bplace.country === guess.bplace.country ? "hit" : d.km < NEAR_KM ? "splash" : "miss", km: d.km, dir: d.km ? d.dir : "" };
  } else out.place = { st: "miss", km: null, dir: "" };
  const job = guess.jobs[0], aj = ans.jobs[0], ind = GROUP_OF[aj], dom = DOMAIN_OF[ind];
  out.job = job === aj ? { st: "hit", industry: ind, domain: dom }
    : job && GROUP_OF[job] === ind ? { st: "orange", industry: ind, domain: dom }
    : job && DOMAIN_OF[GROUP_OF[job]] === dom ? { st: "splash", domain: dom } : { st: "miss" };
  return out;
}

// ---------- Live lookup for guesses that are not in the answer bank (browser) ----------
// One Wikidata query by English Wikipedia title. Returns null when the article is not about a person.
function profileQuery(title) {
  const t = '"' + title.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"@en';
  return `SELECT ?item
  (GROUP_CONCAT(DISTINCT CONCAT(STR(?b), "~", STR(?bp), "~", IF(BOUND(?bc), "c", "")); separator="|") AS ?births)
  (GROUP_CONCAT(DISTINCT CONCAT(STR(?d), "~", STR(?dp), "~", IF(BOUND(?dc), "c", "")); separator="|") AS ?deaths)
  (GROUP_CONCAT(DISTINCT STR(?g); separator="|") AS ?genders)
  (GROUP_CONCAT(DISTINCT ?ol; separator="|") AS ?occs)
  (SAMPLE(?pl) AS ?place) (SAMPLE(?pcl) AS ?country) (SAMPLE(STR(?coord)) AS ?coords)
WHERE {
  ?article schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>; schema:name ${t}.
  ?item wdt:P31 wd:Q5.
  OPTIONAL { ?item p:P569 ?bs. ?bs a wikibase:BestRank; psv:P569 [ wikibase:timeValue ?b; wikibase:timePrecision ?bp ] OPTIONAL { ?bs pq:P1480 ?bc FILTER(?bc = wd:Q5727902) } }
  OPTIONAL { ?item p:P570 ?ds. ?ds a wikibase:BestRank; psv:P570 [ wikibase:timeValue ?d; wikibase:timePrecision ?dp ] OPTIONAL { ?ds pq:P1480 ?dc FILTER(?dc = wd:Q5727902) } }
  OPTIONAL { ?item wdt:P21 ?g }
  OPTIONAL { ?item wdt:P106 ?o. ?o rdfs:label ?ol FILTER(LANG(?ol) = "en") }
  OPTIONAL { ?item wdt:P19 ?pb. ?pb wdt:P625 ?coord. OPTIONAL { ?pb rdfs:label ?pl FILTER(LANG(?pl) = "en") }
             OPTIONAL { ?pb wdt:P17 ?pc. ?pc rdfs:label ?pcl FILTER(LANG(?pcl) = "en") } }
} GROUP BY ?item`;
}
// Pantheon by Wikipedia page id: occupation and birthplace (present-day country). null if Pantheon does not have the person.
async function fetchPantheon(pageid) {
  try {
    const res = await fetch("https://api.pantheon.world/person?" + new URLSearchParams({ wp_id: "eq." + pageid, select: "occupation,place:bplace_geonameid(place,lat,lon,country)" }));
    const d = res.ok ? await res.json() : [];
    if (!d[0] || !GROUP_OF[d[0].occupation]) return null;
    const p = d[0].place;
    return { occupation: d[0].occupation, bplace: p && p.lat != null ? { place: p.place, country: p.country, lat: p.lat, lon: p.lon } : null };
  } catch (e) { return null; }
}
async function fetchProfile(title, cats, desc, pageid) {
  const pantheon = pageid ? fetchPantheon(pageid) : Promise.resolve(null);
  const res = await fetch("https://query.wikidata.org/sparql?" + new URLSearchParams({ query: profileQuery(title), format: "json" }), { headers: { Accept: "application/sparql-results+json" } });
  if (!res.ok) throw new Error("Wikidata returned HTTP " + res.status);
  const r = (await res.json()).results.bindings[0];
  if (!r) return null;
  const split = (v) => (v && v.value ? v.value.split("|") : []), qid = (u) => u.replace(/^.*\//, "");
  const pan = await pantheon;
  let bplace = pan && pan.bplace;
  const m = !bplace && r.coords && r.coords.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/);
  if (m) bplace = { place: r.place ? r.place.value : "", country: r.country ? r.country.value : "", lat: +m[2], lon: +m[1] };
  return buildProfile({ births: split(r.births), deaths: split(r.deaths), genders: split(r.genders).map(qid), occs: split(r.occs),
    pantheon: pan && pan.occupation, bplace }, cats, desc);
}

if (typeof module !== "undefined") module.exports = { PANTHEON, DOMAIN_OF, RULE_TO_PANTHEON, fmtJob, TAXONOMY, LEAVES, GROUP_OF, jobsOf, buildProfile, compareProfiles, distance, fmtDecade, fmtCentury, fetchProfile, profileQuery };
