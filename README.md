# AI Usage Widget for iOS

A [Scriptable](https://scriptable.app) widget that shows how much of my AI
subscription quota is left — right on the iPhone home screen and lock screen.

Each service gets a row with its weekly remaining percentage, a progress bar,
the reset date/time, and how many days are left until reset. Bars turn yellow
at ≤25% remaining and red at ≤10%, so I can see at a glance whether I need to
slow down before the weekly reset.

![Widget preview](widget-preview.png)

## How it works

1. A small script on my home server collects usage numbers every few hours and
   writes a tiny JSON file (percentages and reset times only — no tokens, no
   account info).
2. That JSON is hosted as a link-shared file on Google Drive.
3. The Scriptable widget fetches the JSON and renders it. No API keys or
   logins ever touch the phone.

## Files

- `AIUsageWidget.js` — home-screen widget (medium size)
- `AIUsageLockScreen.js` — lock-screen widget

## Setup

1. Host a `usage.json` somewhere the phone can fetch, e.g. a link-shared
   Google Drive file:
   `https://drive.google.com/uc?export=download&id=FILE_ID`
2. In both scripts, replace `FILE_ID` in `JSON_URL` with your file's ID.
3. Paste each script into Scriptable, then add the widget to your home
   screen / lock screen and point it at the script.

Example `usage.json` shape:

```json
{
  "updated_at": "2026-12-06T17:06:00+08:00",
  "services": [
    {
      "name": "Muse",
      "remaining_percent": 95,
      "reset_at": "2026-12-10T05:11:00+08:00"
    }
  ]
}
```

## Why

I run a personal AI assistant stack at home (agent bridges, API connectors,
home-lab automation) and kept hitting weekly limits without warning. This
widget is the dashboard I actually look at every day.

## License

MIT
