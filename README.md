# So, What's the Plan?

**You have a free evening and somebody to spend it with. What do you do, in which order, and will it be open?** This project plans an outing in Aarhus, Denmark, for a date, friends or a family with children. A plan is 2 to 4 stops that are open for the whole visit and a short walk apart.

**Status:** the planner and its tests are ready. There is no website yet.

## Example

A date in Aarhus, Thursday 17:00-22:00, medium budget:

| Time | Stop | |
|---|---|---|
| 17:00-18:00 | Salling ROOFTOP | the view from the roof of a department store |
| 18:10-19:25 | Den Lille Kro | traditional Danish dinner, 10 minutes' walk |
| 19:35-20:35 | Herr Bartels | a drink, 10 minutes' walk |
| 20:45-22:00 | Gedulgt | a hidden cocktail bar, 6 minutes' walk |

## Does it work?

Every round had twelve new situations, written down before the program saw them, with a limit of 10 good plans out of 12.

| Round | What was new | Good plans |
|---|---|---|
| 1 | Open data only | 7 of 12 |
| 2 | More rules for bakeries, takeaways and dates | 8 of 12 |
| 3 | A language model read the descriptions | 10 of 12, but only 8 with the real opening hours |
| 4 | Hours checked on the places' own websites | 10 of 12, with a stricter rule |

The AI assistant that helped to write the program also judged the plans, so this is not an independent test. All plans, verdicts and mistakes are in [TRIAL.md](TRIAL.md).

**What I learned:**

- Open data is good at *where* and weak at *when*. An art hall had its late evening on the wrong day in both sources.
- Key words do not tell what a place is like. A small language model on my own computer does it well enough, if a program checks its answers ([FACTS.md](FACTS.md)).
- "Open" is not the whole answer. A pool can be open, but only for adults.

## How it works

1. **Places.** Restaurants, cafés, bars, museums, parks and sports from OpenStreetMap, joined with the Aarhus guide from Wikivoyage: 1550 places.
2. **Facts.** A language model (qwen3:8b, run locally) reads each of the 173 descriptions once: can you sit down, what kind of food, is it good for a date or for children. The planner itself never calls a model.
3. **Checked hours.** The hours of 54 places were looked up on their own websites. `data/checked.json` keeps the page and the date.
4. **Plan.** The program tries sequences such as "museum, dinner, drink" and keeps the best one that fits the time, the budget, the opening hours and walks of at most 15 minutes.

## Run it

Needs Node 24 or newer.

```
npm install
npm run trial     # plans for the twelve situations of round 4
npm test
npm run check     # types
```

`npm run fetch` and `npm run build:data` download the map and the guide again. `node scripts/read-facts.ts` reads the descriptions again and needs [Ollama](https://ollama.com) with `qwen3:8b`.

## Limits

- Only Aarhus. The planner knows nothing about the city itself, but the data and the checked hours do.
- Most places have no description, so the plans use a small group of well-known ones.
- Hours were checked on 19 December 2026. Look at the place's website before you go.
- Walking times are estimated from straight lines.

## Data and licences

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, available under the Open Database License (ODbL).
- Descriptions from [Wikivoyage](https://en.wikivoyage.org/wiki/Aarhus), CC BY-SA 4.0. The files in `data/` contain parts of both, so these licences apply to them.
- The code is under the [MIT License](LICENSE). It uses [opening_hours.js](https://github.com/opening-hours/opening_hours.js) (LGPL-3.0).

Built with AI-assisted development.
