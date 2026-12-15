# People mode: profession taxonomy

Professions follow **MIT Pantheon** (https://pantheon.world), which sorts famous people into domains, industries and occupations.
Pantheon data by Datawheel is licensed under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Citation: Yu, A. Z., et al. (2016). Pantheon 1.0, a manually verified dataset of globally famous biographies. *Scientific Data*. doi:10.1038/sdata.2015.75

- A guess with the **same occupation** as the answer is green.
- A guess in the **same industry** is orange. For example, a singer guessed for a composer: both are in Music.
- A guess in the **same domain** is yellow. For example, a painter guessed for a composer: both are in Arts.
- Small grey text names the industry or domain the guess shares with the answer.
- Pantheon gives each person **one** occupation.

Only people Pantheon covers are People-mode answers (3,250 of them). Guesses are looked up in Pantheon live, by Wikipedia page; a guess Pantheon does not have gets the nearest Pantheon occupation from its Wikipedia and Wikidata entries (`RULE_TO_PANTHEON` in `web/people.js`).

The numbers are how many People-mode answers have each occupation.

## Arts

- **Dance**: Dancer (6)
- **Design**: Architect (7), Comic artist (5), Designer (5), Fashion designer (12), Game designer (1)
- **Film and theatre**: Actor (1020), Comedian (59), Film director (89)
- **Fine arts**: Artist (9), Painter (42), Photographer (2), Sculptor (1)
- **Music**: Composer (44), Conductor (0), Musician (192), Singer (291)

## Business & law

- **Business**: Businessperson (60), Producer (11)
- **Law**: Lawyer (9)

## Exploration

- **Explorers**: Astronaut (11), Explorer (25)

## Humanities

- **History**: Historian (5)
- **Language**: Critic (1), Journalist (9), Linguist (1), Writer (269)
- **Philosophy**: Philosopher (38)

## Institutions

- **Government**: Diplomat (6), Judge (10), Nobleman (23), Politician (438), Public worker (2)
- **Military**: Military personnel (44), Pilot (4)
- **Religion**: Religious figure (39)

## Public figure

- **Activism**: Social activist (47)
- **Companions**: Companion (20)
- **Media personality**: Celebrity (17), Chef (6), Inspiration (2), Magician (4), Model (17), Occultist (3), Pornographic actor (1), Presenter (44), Youtuber (0)
- **Outlaws**: Extremist (19), Mafioso (14), Pirate (1)

## Science & technology

- **Computer science**: Computer scientist (8)
- **Engineering**: Engineer (3)
- **Invention**: Inventor (10)
- **Math**: Mathematician (12), Statistician (0)
- **Medicine**: Physician (9)
- **Natural sciences**: Archaeologist (1), Astronomer (7), Biologist (8), Chemist (5), Geologist (0), Physicist (15)
- **Social sciences**: Anthropologist (2), Economist (10), Geographer (0), Political scientist (0), Psychologist (4), Sociologist (0)

## Sports

- **Individual sports**: Athlete (7), Badminton player (0), Boxer (18), Bullfighter (0), Chess player (2), Cyclist (1), Fencer (0), Gamer (0), Golfer (7), Go player (0), Gymnast (2), Handball player (0), Martial arts (2), Mountaineer (4), Poker player (0), Racing driver (8), Skater (5), Skier (1), Snooker (0), Swimmer (4), Table tennis player (0), Tennis player (23), Wrestler (5)
- **Team sports**: American football player (28), Baseball player (29), Basketball player (31), Coach (8), Cricketer (1), Hockey player (3), Referee (0), Rugby player (0), Soccer player (14), Volleyball player (0)

## How the other tiles are built

- **Born / Died**: Wikidata dates, or the "1952 births" / "Living people" categories. Compared as precisely as both dates are known: the same decade is a hit and the same century a splash. A date Wikidata gives only to the century, or marks "circa" (c. 470 BC), counts to the century only. An arrow shows whether the answer is later (↑) or earlier (↓) than the guess, as in Spotle. Living matches living.
- **Gender**: Wikidata (male, female, or non-binary for anything else). Hit or nothing.
- **Birthplace**: from Pantheon, the present-day country of the birth town (Kant, born in Königsberg, counts as Russia). The same country is a hit. Otherwise the guess shows the distance and direction from its birthplace to the answer's, Worldle-style ("2,300 km ↗"). Within 1,000 km is a splash.
- Hand-researched fixes and exclusions are in `people_overrides.json`. `people_report.csv` lists every profile and who was left out.
