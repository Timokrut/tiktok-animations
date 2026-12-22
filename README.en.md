<h1 align="center">
  <img src="docs/assets/orbit.svg" width="54" alt=""><br>
  Orbit Studio
</h1>

<p align="center">
  A local animation editor for short videos.<br>
  Place your recording above a timed animation, or export the animation on its own.
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#examples">Examples</a> ·
  <a href="#split-screen-video">Split-screen video</a> ·
  <a href="#export">Export</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="README.md">Русский</a>
</p>

![Orbit Studio showing a ring escape, preset gallery, timeline and rotation controls](docs/assets/editor.png)

## Quick start

Install [Node.js](https://nodejs.org/) 20 or later with npm, [FFmpeg and ffprobe](https://ffmpeg.org/download.html), and a modern browser. Split-screen export requires the FFmpeg `scale` filter to support `reset_sar`. Tested with Chrome on macOS and FFmpeg 9.0.2. **The editor UI is in Russian.**

Clone the repository or extract **Code → Download ZIP**. Run these commands from the project root.

```sh
npm ci
npm start
```

Open **[127.0.0.1:4173](http://127.0.0.1:4173/)**. Stop the server with `Ctrl+C`. Once dependencies are installed, the editor works offline.

**On macOS**, you can use `brew install node ffmpeg` and double-click [Orbit-Studio.command](Orbit-Studio.command). The launcher installs npm dependencies on first use and opens the browser.

## Examples

Click the folder icon and select either JSON file from [examples](examples/). Press Space to play. Both examples run for eight seconds.

| Ring Escape | Fight Circles |
| :---: | :---: |
| ![A ball escaping rotating rings](docs/assets/escape.gif) | ![Six balls cutting one another’s threads](docs/assets/fight.gif) |
| [escape.json](examples/escape.json) | [fight.json](examples/fight.json) |
| 16 rings that reverse on each pass | 6 balls, a 7-second fight and a 1-second winner hold |

**Ring Escape** lets you adjust gaps, line styles, spacing and rotation. Rings can turn together or alternate direction. Enable reversal to flip all remaining rings after every successful pass. Dashes are decorative. The ball passes through the main openings.

To show total bounces instead of time in Ring Escape, enable **Сцена → Таймер** and select **Режим → Столкновения**. Each impact adds one. Passing through a gap leaves the count unchanged.

**Fight Circles** starts with 2–8 balls. Each wall bounce anchors a new thread. Touching another ball’s thread cuts it. A ball drops out when it loses its last thread. The last ball wins. Customize the starting fan, thread weight, speed, colors and avatars.

## Split-screen video

1. Click **Добавить видео** or drop a recording onto the preview. Use a file that both your browser and FFmpeg can decode, such as H.264/AAC MP4. Input limits are 0.2 seconds to 10 minutes and 4 GiB.
2. Pick a canvas ratio such as **9:16**. Drag the divider or set **Высота видео** to 20–80%. Use **Заполнить** to crop and reposition, or **Вписать** to fit the entire frame.
3. Open **Сцена** to adjust the background, timer, title and final hold. Title variables include `{time}`, `{rings}` and the first two players’ names, `{a}` and `{b}`.
4. Adjust the recording and effects separately under **Звук**. The speaker icon below the player mutes preview audio only.
5. Click **Экспорт**. Try MP4 at 1080p and 30 fps for a 1080 × 1920 portrait video. The local download remains available for 30 minutes while the server runs.

### Timing

The engine simulates motion at 240 steps per second. A fixed duration retimes the same trajectory. The **Авто** switch plays the simulation at its natural speed. Change the trajectory number for a different sequence of collisions.

- **Standalone** — set the time to escape or win from 1 to 600 seconds. The hold extends the result. The document-and-clock button copies a recording’s duration without including its media.
- **Split screen** — the input determines total length. The hold fits within the recording and takes up to a quarter of it. A 30-second recording with a 2-second hold reaches the result at 28 seconds. Output is rounded to a whole frame.

## Export

| Format | Encoding | Use |
| --- | --- | --- |
| MP4 | H.264 + AAC | Publishing |
| WebM | VP9 + Opus | Web and transparent overlays |
| MOV | ProRes + PCM | Editing and transparent overlays |
| GIF | Silent loop | Up to 720p at 30 fps |
| PNG | Current frame | Still image with optional transparency |

WebM, MOV and PNG support transparency for standalone animations. MP4, WebM and MOV support 24, 25, 30, 50, 60 and **120 fps**. Each animation frame is rendered separately. Lower-rate source footage repeats frames to match the output rate.

The export dialog updates the estimated file size as settings change. Scene detail, motion and the recording affect compression. The completion dialog shows the actual size.

### Saving and playback

The server binds to `127.0.0.1`. Rendering runs locally. The browser autosaves the most recent project and video in IndexedDB when space permits. The disk icon saves settings and skins to JSON. Only the recording’s name and size are included. Keep the original video and reattach it when moving projects.

Use Space for playback, Left/Right for single frames and Shift + Left/Right for one-second steps. Ctrl or Cmd + S saves the project. Ctrl or Cmd + Z undoes changes. Add Shift to redo.

<details>
<summary><strong>Troubleshooting</strong></summary>

- If the port is busy, use `PORT=4180 npm start` on macOS or Linux and open [port 4180](http://127.0.0.1:4180/). Browser storage is scoped to the host and port.
- If export fails, check `ffmpeg -version`, `ffprobe -version`, `ffmpeg -encoders` and `ffmpeg -h filter=scale`. Update FFmpeg if the scale filter lacks `reset_sar`.
- If no result is reached within 15 simulated minutes, change the trajectory number, speed or gap size.

</details>

## Development

Run `npm test` to check simulation, timing, rendering, imports and examples. See [CONTRIBUTING.md](CONTRIBUTING.md) for the review checklist.

The browser and export worker share [physics](public/engine.js), [drawing](public/render.js) and [audio](public/audio.js). The [editor](public/app.js) handles playback, composition and project storage. The [local server](server.js) runs the [export worker](export.js), which sends frames to FFmpeg and mixes the audio.

## License

[MIT](LICENSE) · Orbit Studio contributors.
