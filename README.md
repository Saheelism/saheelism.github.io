# saheelism.github.io

Portfolio page: **[saheelism.github.io](https://saheelism.github.io/)** (English and German)

It shows transport planning projects by Saheel Khirodkar, M.Sc. Transportation Systems at TU Munich:

- [Site mobility check](https://github.com/Saheelism/site-mobility-check): traffic, public transport and parking for a building plot in Munich
- [Will I make it?](https://github.com/Saheelism/will-i-make-it): train connections in Germany, for travellers and planners
- [Who gains from the U5 to Pasing?](https://github.com/Saheelism/munich-transit-scenarios): travel time study
- [Treffly](https://github.com/Saheelism/treffly): fair meeting places by public transport

The order of the projects can be set with a link: [`?for=planning`](https://saheelism.github.io/?for=planning), [`?for=transit`](https://saheelism.github.io/?for=transit) or [`?for=data`](https://saheelism.github.io/?for=data). Add `&lang=de` for German.

## The live map

The map behind the page runs a real route search in the browser. From wherever the cursor is, it finds everything within 30 minutes by public transport, several times a second, and lights up the places where people live.

- **Method:** connection scan, one of the standard methods for timetable routing, with walking (4.8 km/h, 30% detour, up to 800 m to a stop) and 2 minutes to change trains. It is the method of [munich-transit-scenarios](https://github.com/Saheelism/munich-transit-scenarios).
- **Data:** 54,983 connections between 07:30 and 09:00 on Wednesday 13 January 2027 and residents in 13,738 squares of 200 m, packed into one file of 185 KB (`city.bin`).
- **Speed:** about 1 millisecond per search on a normal computer.
- **Check:** compared with the Python model for 2.2 million travel times, 99.99% are within 20 seconds. The few larger gaps come from times rounded to seconds, where a change is just caught or just missed. To repeat it, run `tools/make_reference.py` and `node tools/compare.cjs reference.json`.
- **Limits:** planned timetable without delays, one morning, and people instead of jobs or other destinations.

`engine.js` holds the route search, `map.js` the drawing, `app.js` the page and `projects.js` all texts. `tools/make_map.py` builds the data file. Plain HTML, CSS and JavaScript, no build step, no cookies, no tracking. The map can be paused, and it stands still if the device asks for less motion.

## Data and licences

Timetable: MVV, CC BY 4.0. Residents: Zensus 2022, © Statistisches Bundesamt (Destatis), own processing. Font: Overpass (SIL Open Font License). An independent student project, not connected with MVV or MVG. Developed with AI assistance (Claude Code).
