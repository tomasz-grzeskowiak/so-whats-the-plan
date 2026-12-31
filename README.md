# So, What's the Plan?

**You have a free evening and somebody to spend it with. What do you do, in which order, and will it be open?** This project plans an outing in Aarhus, Denmark, for a date, friends or a family with children. A plan is 2 to 4 stops that are open for the whole visit and a short walk apart.

The website draws its own map of the city and moves the light and the shadows with the real sun, so you see what the evening looks like when you get to each stop.

![The same outing at 17:00, 19:45 and 21:15 in June, and another one after dark in December](docs/light.jpg)

**The plan** picks the stops for you. **All places** has everything else: 1,219 places on the map and in nine lists, from museums, restaurants and bars to statues, parks, gyms and second-hand shops. Pick up to eight of them, and the website puts them in the best order for the opening hours and the walks, says what does not fit, and can fill the free time. Every place has a link to Google Maps, and to its own website when the map knows it. Places that the Wikivoyage guide recommends are marked "Guide pick".

A plan can be sent by text message, e-mail, WhatsApp or Facebook, or with any app on the phone. The link holds the whole plan, so the other person sees the same stops.

![All restaurants and bars on the map after dark](docs/places.jpg)

You can change the company, the day, the hours and the budget, swap one stop for another, ask for a different plan, and share any plan as a link.

**[Open the website](https://tomasz-grzeskowiak.github.io/so-whats-the-plan/)** or start with [a June date with light until ten](https://tomasz-grzeskowiak.github.io/so-whats-the-plan/#2027-06-17/17-22/date/medium).

## Example

A date in Aarhus, Thursday 17:00-22:00, medium budget:

| Time | Stop | |
|---|---|---|
| 17:00-18:15 | Den Lille Kro | traditional Danish dinner |
| 18:30-19:30 | Salling ROOFTOP | the view from the roof of a department store, 11 minutes' walk |
| 19:35-20:35 | Herr Bartels | a drink, 5 minutes' walk |
| 20:45-22:00 | Gedulgt | a hidden cocktail bar, 8 minutes' walk |

## Does it work?

Every round had twelve new situations, written down before the program saw them, with a limit of 10 good plans out of 12.

| Round | What was new | Good plans |
|---|---|---|
| 1 | Open data only | 7 of 12 |
| 2 | More rules for bakeries, takeaways and dates | 8 of 12 |
| 3 | A language model read the descriptions | 10 of 12, but only 8 with the real opening hours |
| 4 | Hours checked on the places' own websites | 10 of 12, with a stricter rule |

The AI assistant that supported the coding also judged the plans, so this is not an independent test. All plans, verdicts and mistakes are in [TRIAL.md](TRIAL.md).

**What I learned:**

- Open data is good at *where* and weak at *when*. An art hall had its late evening on the wrong day in both sources.
- Key words do not tell what a place is like. A small language model on my own computer does it well enough, if a program checks its answers ([FACTS.md](FACTS.md)).
- "Open" is not the whole answer. A pool can be open, but only for adults.

## How it works

1. **Places.** Restaurants, cafés, bars, museums, parks and sports from OpenStreetMap, joined with the Aarhus guide from Wikivoyage: 1550 places.
2. **Facts.** A language model (qwen3:8b, run locally) reads each of the 173 descriptions once: can you sit down, what kind of food, is it good for a date or for children. The planner itself never calls a model.
3. **Checked hours.** The hours of 54 places were looked up on their own websites. `data/checked.json` keeps the page and the date.
4. **Plan.** The program tries sequences such as "museum, dinner, drink" and keeps the best one that fits the time, the budget, the opening hours and walks of at most 15 minutes.
5. **Website.** Everything runs in the browser: there is no server and no account, and the page sends nothing anywhere until you open a link or share a plan. A link shared on Facebook carries the plan after `?p=` instead of `#`, so GitHub Pages sees it; it holds only the day, the hours and the places. One file holds the places in the city centre, the map, the streets and the walking times between places.
6. **Your own picks.** The planner above chooses from 362 places with known hours that suit an outing. For picked places the program tries every order, and waits for an opening or a meal time when that is better. The length of a visit is a usual length for that kind of place, not a fact.
7. **Light.** The height and direction of the sun are calculated for the chosen minute. Every house throws its own shadow. OpenStreetMap knows the height of about 1,800 of the 6,000 houses; the others are drawn four floors high, sheds lower.
8. **On the phone.** The website can be installed from the browser menu ("Add to Home screen") and then opens like an app. After the first visit it also works without the internet: the map, all places and new plans. Only the links to other websites need a connection.

## Run it

Needs Node 24 or newer.

```
npm install
npm run dev       # the website, on http://localhost:5194
npm run build     # the finished website in dist/
npm run trial     # plans for the twelve situations of round 4
npm test
npm run check     # types
```

`npm run fetch` and `npm run build:data` download the places and the guide again. `node scripts/fetch-map.ts` and `npm run build:site-data` do the same for the map on the website. `node scripts/read-facts.ts` reads the descriptions again and needs [Ollama](https://ollama.com) with `qwen3:8b`.

## Limits

- Only Aarhus. The planner knows nothing about the city itself, but the data and the checked hours do.
- About 700 of the 1,219 places are open air or have known hours; for the others the website says that the hours are not known. Cinemas and concert halls are in the lists, but what is on is not.
- Most places have no description, so the plans use a small group of well-known ones.
- Hours were checked on 19 December 2026. Look at the place's website before you go.
- Walking times follow the real streets at 80 metres a minute. The four trial rounds still used straight lines.
- The 54 places that plans use most have a short description, based on the guide. A place without one shows the first sentence of the guide, or only its kind.
- Very long shadows are cut at 90 metres, and hills are not counted.
- Nothing is booked. On public holidays the website only warns that hours may differ.

## Data and licences

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, available under the Open Database License (ODbL).
- Descriptions from [Wikivoyage](https://en.wikivoyage.org/wiki/Aarhus), CC BY-SA 4.0. The files in `data/` contain parts of both, so these licences apply to them.
- The code is under the [MIT License](LICENSE). It uses [opening_hours.js](https://github.com/opening-hours/opening_hours.js) (LGPL-3.0), and the font [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk) (SIL Open Font License).

## Credits

**Author: Tomasz Grześkowiak** · [Portfolio](https://tomasz-grzeskowiak.github.io/) ([this project in my portfolio](https://tomasz-grzeskowiak.github.io/#/project/so-whats-the-plan)) · [LinkedIn](https://www.linkedin.com/in/tomasz-grzeskowiak)<br>Concept, design and code, with AI support in coding.
