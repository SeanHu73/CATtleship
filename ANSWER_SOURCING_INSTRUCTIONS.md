# Instructions: finding answers for the category trivia game

These instructions say how to find answers for a trivia game in the style of catfishing.net, where players guess a Wikipedia article from its categories. A reference file comes with them: `category_matrix_full.csv`, an example of the finished output for 100 answers. Match its format.

## 1. Draw answers only from canonical lists

Answers come from published, human-curated "canonical" lists, not from open-ended searching. A curated list keeps answers within knowledge the players could reasonably have, while still letting the answers be niche.

**Lists already in use:**

| Area | Lists |
|---|---|
| History | US Presidents; US Vice Presidents; US Chief Justices; Signers of the Declaration of Independence; UK Prime Ministers; Michael Hart's *The 100*; Creasy's *Fifteen Decisive Battles of the World*; Seven Wonders (Ancient and New); Time Person of the Year |
| Arts and culture | Academy Award Best Picture winners; Disney Animated Canon; Pixar feature films; Shakespeare's plays; Modern Library 100 Best Novels; Booker Prize winners; Pritzker Architecture Prize winners; EGOT winners; Greek Olympian gods; Norse gods; Olympic host cities; ESPN SportsCentury Top 50 Athletes |
| Science | Chemical elements; SI units named after people; the 88 IAU constellations; planets, dwarf planets and major moons; Millennium Prize Problems; Apollo crewed missions; major bones of the human body |
| Places and nature | US National Parks; Seven Summits; Africa's Big Five; Chinese zodiac animals; US state birds |

**Lists suggested but not yet pulled:**
- Nobel Prize laureates
- UNESCO World Heritage Sites
- Time 100
- Billboard Hot 100 number ones
- Rock & Roll Hall of Fame
- AKC dog breeds and CFA cat breeds
- Westminster Best in Show
- *Sight & Sound* greatest films poll
- British Museum's *A History of the World in 100 Objects*
- National Archives' 100 Milestone Documents
- Smithsonian's *101 Objects That Made America*
- IBA official cocktails
- National Toy Hall of Fame and World Video Game Hall of Fame
- Grammy Album of the Year and Tony Best Musical winners
- Kennedy Center Honorees
- Newbery Medal winners
- National Inventors Hall of Fame
- Pulitzer Prizes
- AFI 100 lists
- Rolling Stone 500 Greatest Songs
- Harvard Classics and the UChicago Great Books
- Kings and queens of England

**Topics we enjoy:** art, history, science, culture, animals, geography, literature and film. New lists should be curated, well-known and similar in spirit to the ones above.

**Pull lists from the source.** Use the list's official publication or its Wikipedia list article, not memory. Write down where each list came from and when it was pulled.

## 2. Give every answer a Wikipedia article (required)

Every answer must have its own English Wikipedia article. Verify this; never assume it.

1. **Find the article.** Look up the answer's title, following redirects. Record the article title the lookup ends on; an answer can differ from its article (Ring-necked pheasant ends on *Common pheasant*).
2. **Skip disambiguation pages.** If the title lands on a disambiguation page, pick the specific article that fits the list the answer came from. Examples:

   | Answer | Article |
   |---|---|
   | Gladiator | Gladiator (2000 film) |
   | Orion | Orion (constellation) |
   | Triton | Triton (moon) |
   | Vidar | Víðarr |

3. **Choose by the list's meaning.** "Mercury" from the elements list is the element, not the planet or the god.
4. **Drop answers with no article.** Some entries have no article at all, such as Time's group honorees like "The Middle Americans" (1969). Remove these and draw a replacement from the pool. Check that the replacement has an article too.
5. **Article titles are the final answers.** Use the verified article title as the answer the player has to give.

## 3. Pull the categories the way Catfishing does

- **Include all visible categories.** Take every category on the article except Wikipedia's hidden maintenance categories, such as "Articles with short description" and "CS1 … sources". In the Wikipedia API, that's `prop=categories&clshow=!hidden&cllimit=max`.
- **Get the complete list.** Follow API continuation until every category is in.
- **Sort the clues alphabetically.** In the puzzle, join them with " ✦ ".

## 4. Remove categories that give the answer away

For each answer, leave out any category that contains:
- the answer itself or the article title (for example, the category "Plato" on *Plato*);
- a distinctive word from either one, such as a surname or a place name. For example:
  - "Truman family" on Harry S. Truman
  - "The Godfather films" on The Godfather
  - "Greater Mexico City" on Mexico City
  - "Leopards" on Leopard

Generic words don't count as giving the answer away. Examples are first names, "National", "Park", "Mount", "Minor", "Major", "film", "novel" and "unit".

Keep the removed categories in the full matrix, each marked `[names answer]`, so the filter can be checked. Leave them out of the puzzles.

## 5. Choose and present the answers

- **Codes:** after removing duplicates, give each unique answer in the pooled lists a numeric code. Record every source list an answer appears on; Thomas Jefferson is on four.
- **Random draw:** pick answers at random from the whole pool, using a recorded seed so the draw can be repeated.
- **Hide the codes and source lists from players.** Show the drawn answers in shuffled order so answers from the same list don't appear together.
- **Thin answers are allowed.** Keep answers with few clues. Constellations and bones, for example, often have only 2 or 3 categories. Record the clue count so thin answers can be spotted.

## 6. Output format (see `category_matrix_full.csv`)

Write one row per answer, with these columns:

| Column | Contents |
|---|---|
| `answer` | The answer as it appears on its source list |
| `wikipedia_article` | The verified Wikipedia article title |
| `total_visible_categories` | How many visible categories the article has |
| `category_1` … `category_N` | Every visible category, alphabetical, with the ones that name the answer prefixed `[names answer] ` |

## 7. Practical notes

- **Rate limits:** Wikipedia's API starts refusing requests (HTTP 429) after about 10 rapid single-page requests. Ask for up to 25 titles per request, wait about 2 seconds between requests, and honour `Retry-After`.
- **User-Agent:** send a generic one. Don't include personal details.
- **Check the pull:** compare a few answers' category counts against a single-article lookup to confirm nothing was cut off.
