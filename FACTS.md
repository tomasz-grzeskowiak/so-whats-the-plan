# Can a language model read the descriptions?

Written on 19 December 2026, before the model saw anything.

The planner fails because it does not know what a place is like. A language model reads each description once, while the data is prepared, and fills in five facts. The website itself never calls a model.

| Fact | Answers |
|---|---|
| seats | yes, few, no, not_food |
| activity | see, play, show, outside, none |
| food | a short list of kitchens, drinks, or none |
| date | good, ok, bad |
| children | good, ok, bad |

The model also copies the words it based the answer on. A program checks that those words are really in the description.

## The test

- **Sample:** 50 of 173 descriptions, drawn at random, answered before the model ran. Where two answers are fair, both count.
- **Seats:** nine descriptions that talk about takeaway or seating, because this is where the plans failed.
- The answers were written by the AI assistant that supports the coding, not by an independent person.

**Limits, all needed:**

1. seats, activity and food: at least 45 of 50 right, each.
2. date and children: at least 42 of 50 right, each.
3. At most 3 serious mistakes in all 100 date and children answers: "good" where it should be "bad", or the other way round.
4. Seats: at least 8 of 9.

If the model misses a limit, the fact it fails is not used, or is corrected by hand and said so.

## First version: missed

The model answered all five questions about every place. It read 58 entries in 105 seconds.

| | Right | Limit |
|---|---|---|
| seats | 22 of 50 | 45 |
| activity | 44 of 50 | 45 |
| food | 39 of 50 | 45 |
| date | 42 of 50 | 42 |
| children | 46 of 50 | 42 |
| serious mistakes | 2 | 3 |
| takeaway | 6 of 9 | 8 |

Most mistakes came from questions that make no sense, such as "are there seats?" about a forest. It also took "takeaway option" for "mainly takeaway".

## Second version

The map already knows what is a restaurant and what is a park, so each kind of place gets only its own questions, with clearer examples. "not_food" and "none" are now filled in by the program, which makes seats, activity and food easier to get right.

The first 50 entries helped to write this version, so they no longer prove anything. 30 new entries were drawn and answered before the second run. Limits: 27 of 30 for seats, activity and food, 25 of 30 for date and children, at most 2 serious mistakes, and 8 of the 9 takeaway entries.

## Second version: passed

88 entries in 133 seconds.

| | New entries, right | Limit | First 50 entries, right |
|---|---|---|---|
| seats | 27 of 30 | 27 | 45 |
| activity | 28 of 30 | 27 | 44 |
| food | 28 of 30 | 27 | 45 |
| date | 28 of 30 | 25 | 48 |
| children | 25 of 30 | 25 | 46 |
| serious mistakes | 1 | 2 | 0 |
| takeaway | 8 of 9 | 8 | |

Seats and children are exactly at the limit.

The seats mistakes had one cause: the model answered "few" when the text said nothing about seats. `src/facts.ts` now believes "few" or "no" only when the quoted words are about seats or takeaway. All seats answers in the sample are right after that, but the check was written with the same sample in view, so this proves nothing new.

The model then read all 173 descriptions in 294 seconds. In 10 of them a quote is not in the description.
