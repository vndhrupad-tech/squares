<p align="center"><img src="store/feature-graphic-1024x500.png" alt="Squares, a habit tracker" width="820"></p>

<h1 align="center">Squares - Habit Tracker</h1>

<p align="center">One square for every day you show up.<br>Free, private and offline, for Android 8 and newer.</p>

<p align="center"><a href="../../releases/latest/download/squares.apk"><img src="store/download-button.png" alt="Download for Android" width="290"></a></p>

<p align="center">
<img src="store/screenshots/1-today.png" width="24%" alt="Today: habits as cards with a grid of squares">
<img src="store/screenshots/5-habit.png" width="24%" alt="One habit: streaks, best weekday and calendar">
<img src="store/screenshots/6-year.png" width="24%" alt="One habit's whole year, month by month">
<img src="store/screenshots/4-style.png" width="24%" alt="Picking a colour and shape">
</p>

## What it does

- **One tap a day.** Today's square flies into the grid with a small touch and a note, and the colour deepens as your streak grows.
- **Habits that fit real life.** Every day, chosen weekdays or a few times a week. Count up to a number, such as 8 glasses. Rest days keep your streak.
- **A month or your own challenge.** Give a card one square for every date of the month, or for any number of days from the day you start, such as 21, 75 or 100.
- **Your year at a glance.** See streaks, best weekdays, 12-week progress and every month of the year.
- **Make it yours.** Pick any colour, use squares, circles, diamonds or hearts, and show one to four cards in a row.
- **Reminders.** Set one for each habit, or get one evening nudge if something is left.
- **Private.** No account, no ads and no tracking. Your habits stay on your phone, and you can back them up to a file.

## Install

1. On your Android phone, tap **Download for Android** above.
2. Open the downloaded `squares.apk`.
3. If Android asks, allow your browser to install apps, then tap **Install**.

Android shows a warning for apps that don't come from the Play Store. Only install the file from this page.

**To update,** download the newest version and install it over the old one. Your habits stay. Don't uninstall first, because that deletes them. For extra safety, open Settings in the app and choose **Back up** before you update.

You'll find every version and what changed under [Releases](../../releases).

## Something wrong, or an idea?

[Open an issue](../../issues) and say which phone you use and what happened.

## Build it yourself

You need Node 24 or newer, and Android Studio with Java 21.

| Command | What it does |
|---|---|
| `npm install` | Gets what the app is built with |
| `npm test` | Tests the streak, schedule, backup and reminder rules |
| `npm run sync` | Builds the app and copies it into `android/` |
| `npm run open` | Opens the project in Android Studio |
| `node build.mjs demo` | Makes a one-file browser preview with sample data |

<details><summary>Where things are</summary>

- `src/logic.js`: dates, streaks, schedules, backups, reminder planning
- `src/colour.js`: the starter colours and the colour box
- `src/squares.js`: the grid and the four shapes
- `src/app.jsx`, `src/ui.jsx`, `src/styles.css`: screens
- `src/intro.jsx`, `src/tour.jsx`: the first pages and the guided tour
- `src/logo.js`: the logo. After a change, run `node tools/icons.mjs` and `python3 tools/store.py`
- `src/config.js`: app name, maker and contact. The version number is in `package.json`
- `src/native.js`: every call to Android
- `.github/workflows/release.yml`: builds, signs and publishes the app

The browser preview opens on the intro pages once. Add `#app` to its address to skip them.
</details>

## Credits

Designed and made by **Dhrupad**. Built with [Capacitor](https://capacitorjs.com), [Preact](https://preactjs.com) and the [DM Sans](https://github.com/googlefonts/dm-fonts) typeface.

[Privacy](PRIVACY.md) · [Copyright and licence](LICENSE.md)
