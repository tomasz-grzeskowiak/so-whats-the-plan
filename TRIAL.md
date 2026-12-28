# Trial: is open data good enough to plan an outing?

Written on 19 December 2026, before any plan was made. The results are added below; the rules are not changed afterwards.

## Question

Can a simple program make sensible plans for Aarhus from OpenStreetMap and Wikivoyage alone?

## Twelve situations

All in an ordinary week, 18 to 24 January 2027.

| # | Who | When | Budget |
|---|---|---|---|
| 1 | Date | Wednesday 18:00-22:00 | medium |
| 2 | Date | Friday 19:00-23:30 | high |
| 3 | Date | Sunday 13:00-17:00 | low |
| 4 | Date | Monday 18:00-21:30 | medium |
| 5 | Friends | Friday 20:00-01:00 | low |
| 6 | Friends | Saturday 12:00-18:00 | medium |
| 7 | Friends | Tuesday 19:00-23:00 | low |
| 8 | Friends | Sunday 15:00-20:00 | medium |
| 9 | Family with children | Saturday 10:00-15:00 | medium |
| 10 | Family with children | Sunday 09:30-13:00 | low |
| 11 | Family with children | Wednesday 14:00-18:00 | medium |
| 12 | Family with children | Monday 10:00-14:00 | low |

## A plan passes when all of this is true

1. It has 2 to 4 stops: at least one place to eat or drink and at least one thing to do.
2. The opening hours of every stop are in the data and cover the whole visit. Parks, squares, beaches and other open-air places that are never locked need no hours.
3. Every walk between stops is at most 15 minutes.
4. A person reading the plan agrees that each stop suits the occasion and the time of day. No fast food chain on a date, no bar for children, no dark park in the evening.

**Limit: at least 10 of 12 plans have to pass.**

## Also measured, without a limit

- How many places have hours, a price level and a description.
- Whether the hours in the data match the place's own website, for the places used in the plans.
- How often the same place comes back in different plans.

## Round 1: failed, 7 of 12

| # | Verdict | Why |
|---|---|---|
| 1 | passes the rules, wrong in real life | Both sources say the art hall is open until 20:00 on Wednesday. Its website says Thursday |
| 2, 4, 6, 7, 8, 11 | pass | |
| 3 | fail | A burger place with several branches, on a date |
| 5 | fail | Dinner at a takeaway with a few seats, until the minute it closes |
| 9, 10, 12 | fail | An hour of "coffee" in a bakery that has no seats |

The hours and distances were fine. The program did not know what kind of place it was choosing, although the descriptions say so ("not a café", "only has a few seats").

## Round 2: general rules changed, new situations

Changed, for all places and not for single names: bakeries and takeaways without seats are not used for sitting down, burger and kebab places and chains are not used on dates, and a meal ends at least 15 minutes before closing time.

Twelve new situations, written down before the program saw them, in the week of 8 to 14 March 2027. The same rules and the same limit: 10 of 12.

| # | Who | When | Budget |
|---|---|---|---|
| 13 | Date | Tuesday 17:30-21:30 | medium |
| 14 | Date | Thursday 18:00-23:00 | high |
| 15 | Date | Saturday 14:00-20:00 | medium |
| 16 | Date | Sunday 11:00-14:30 | low |
| 17 | Friends | Wednesday 18:00-23:00 | medium |
| 18 | Friends | Saturday 18:00-01:00 | medium |
| 19 | Friends | Thursday 16:00-20:00 | low |
| 20 | Friends | Monday 18:00-22:00 | low |
| 21 | Family with children | Friday 14:30-18:30 | medium |
| 22 | Family with children | Saturday 13:00-17:00 | low |
| 23 | Family with children | Sunday 11:00-16:00 | medium |
| 24 | Family with children | Tuesday 09:30-13:00 | low |

## Round 2: failed, 8 of 12

| # | Verdict | Why |
|---|---|---|
| 13, 14, 16, 17, 18, 19, 20, 21 | pass | 18 only just: the thing to do is darts in a beer hall |
| 15 | fail | Two traditional Danish meals, two hours apart |
| 22, 23 | fail | "Mainly a takeout bakery", and the guide says the coffee is not worth it |
| 24 | fail | Children, a low budget, and a tea room where a pot costs kr 95 |

The plans were judged once, by the AI assistant that also supported the coding, so the count is not independent.

## What else was measured

- **Coverage.** Of 591 restaurants, cafés, bars and pubs, 285 have opening hours and 78 have a description. Only 55 have both, and the plans are made mostly of those.
- **Repeats.** 24 plans have 91 stops, but only 38 different places. One roof terrace is in 10 plans.
- **Hours against the places' own websites.** 35 places with opening hours were used. For 21 of them the website shows hours a program can read. In 20 cases the planned visits fit those hours. One visit was wrong: the art hall on Wednesday evening. The other 14 could not be checked this way.
- **Two sources disagree often.** Of 31 places with hours in both, 17 differ by more than two hours a week. The planner therefore needs both to say "open". That does not help when both are out of date.
- **Speed.** Most plans take less than half a second, the longest took 6 seconds.

## What this means

Finding places that are open and close together works. Knowing what a place is like does not: every failed plan has a place whose description would have warned a reader. Adding more key words to the program is a dead end, as round 2 shows: "takeaway" was covered and "takeout" was not.

Next: let a language model read the descriptions once, before the site is built, and write down plain facts (seats, kind of meal, price, good for children). Then a third round with new situations and the same limit.

## Round 3: a language model reads the descriptions

Written before the round, in the same way. What changed:

- A local language model read every description once. [FACTS.md](FACTS.md) says how it was tested. The planner uses its facts (seats, kind of food, dates, children) instead of key words.
- Lunch and dinner are at least three hours apart and not the same kind of food.
- The price in the guide counts for cafés too.
- A small random part, the same for the same request, so that one favourite place does not win every time.

Twelve new situations, in the week of 19 to 25 April 2027. The same rules and the same limit: 10 of 12.

| # | Who | When | Budget |
|---|---|---|---|
| 25 | Date | Wednesday 17:00-21:30 | medium |
| 26 | Date | Saturday 11:00-16:00 | medium |
| 27 | Date | Friday 18:30-23:00 | medium |
| 28 | Date | Sunday 14:00-19:00 | high |
| 29 | Friends | Friday 17:00-23:00 | medium |
| 30 | Friends | Sunday 12:00-17:00 | low |
| 31 | Friends | Wednesday 19:00-23:30 | low |
| 32 | Friends | Saturday 15:00-22:00 | medium |
| 33 | Family with children | Saturday 09:30-14:00 | low |
| 34 | Family with children | Sunday 13:00-18:00 | medium |
| 35 | Family with children | Thursday 15:00-18:30 | low |
| 36 | Family with children | Friday 10:00-15:00 | medium |

## Round 3: 10 of 12, exactly the limit

| # | Verdict | Why |
|---|---|---|
| 26, 27, 28, 29, 30, 32, 34, 36 | pass | |
| 25 | passes the rules, wrong in real life | The art hall on Wednesday evening again: both sources are out of date |
| 35 | passes the rules, wrong in real life | A family in the pool on Thursday 17:30-18:30. The pool is open, but from 18:00 only for people over 15 |
| 31 | fail | Low budget, and the evening ends in a high-end cocktail bar |
| 33 | fail | Children, a low budget, and the tea room where a pot costs kr 95. The same mistake as plan 24 |

So the limit is met, with nothing to spare. Somebody who followed the plans would have had a good time in 8 of 12.

- **The judge is not independent.** The AI assistant that supported the coding also judged the plans, once.
- **Plan 33 was a mistake in the program.** The list of changes above says that the price counts for cafés too. The price was read, but it was used only for lunch and dinner. This was corrected after the round, with a test. The result above is from before the correction.
- **What places are like is no longer the main problem.** No plan failed because of seats, two similar meals or a place that does not suit a date.
- **Hours against websites.** For 11 of the 22 places the website showed hours that could be read. All visits fit, except the two above.
- **Repeats.** 47 stops, 22 different places. The roof terrace is still in 5 of 12 plans, so the random part did not help enough.

## What this means now

The idea works well enough to build on, but open data alone is not enough. Before the website shows a place, its hours and special rules have to be checked on the place's own website, and the date of that check has to be visible. This is possible because the plans use a small group of places: 43 in all three rounds.

## Round 4: hours checked by hand

Written before the round. What changed:

- **Checked hours.** The hours of 54 places were looked up on their own websites and written to `data/checked.json`, with the page and the date. For two of them the website shows no hours. Checked hours replace the ones from the map and the guide, and checked places are preferred. A place can have separate hours for children.
- **Closed days.** "Closed Mondays" in the guide is now used, even when the rest of the sentence cannot be read.
- **Prices.** The price counts for cafés and for cocktail and wine bars.
- **Variety.** The random part is twice as big, and a view takes at most an hour.

Twelve new situations, in the week of 14 to 20 June 2027. The same rules and the same limit, 10 of 12, and one rule more:

5\. The visit fits the hours and the rules on the place's own website. If the website does not say, the verdict says so.

| # | Who | When | Budget |
|---|---|---|---|
| 37 | Date | Thursday 17:00-22:00 | medium |
| 38 | Date | Tuesday 18:00-22:00 | low |
| 39 | Date | Sunday 12:00-17:00 | medium |
| 40 | Date | Saturday 17:00-23:00 | high |
| 41 | Friends | Thursday 18:00-23:30 | low |
| 42 | Friends | Saturday 13:00-19:00 | low |
| 43 | Friends | Monday 17:00-21:30 | medium |
| 44 | Friends | Friday 16:00-22:30 | medium |
| 45 | Family with children | Tuesday 15:30-19:30 | medium |
| 46 | Family with children | Saturday 11:00-16:00 | low |
| 47 | Family with children | Sunday 10:00-14:30 | medium |
| 48 | Family with children | Thursday 09:00-13:30 | low |

## Round 4: 10 of 12

| # | Verdict | Why |
|---|---|---|
| 37, 38, 39, 41, 42, 43, 44, 46, 47 | pass | 38 and 39 each have one stop that could not be confirmed on a website |
| 45 | pass, with a remark | For the last half hour in the pool a class takes the children's pool. The other pools are free |
| 40 | fail | 75 minutes for a dinner of several courses at a price of up to kr 1700 |
| 48 | fail | A family in the pool on Thursday 10:50-12:05, when classes take the baby pool and most of the time the children's pool too |

The limit is met again, this time with the stricter rule about real hours. In round 3 only 8 plans would have passed that rule.

- **The judge is still not independent.** The AI assistant that supported the coding judged the plans, once.
- **Hours.** 44 of 46 visits fit the hours on the places' own websites. The other two, an Indian restaurant and a café, could not be confirmed: one website did not answer, the other shows no hours.
- **Repeats.** 46 stops, 23 different places. The roof terrace is still in 5 of 12 plans.

Both failures were corrected after the round: an expensive dinner now takes at least two hours, and the pool has separate hours for children that leave out the classes. Plans 40 and 48 are different now, the other ten are the same. `data/trial-4.json` keeps the plans that were judged.

## What is left

- Somebody other than the author of the program should judge a round.
- Checked hours get old. The date of the check has to be visible, and the list has to be read again from time to time.
- The same well-known places come back. A button for another suggestion would help more than a larger random part.
