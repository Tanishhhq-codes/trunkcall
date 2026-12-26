# trunkcall teaser

18 seconds, 1920 x 1080, 60 fps. The finished film is `out/trunkcall-teaser.mp4`.

## Rebuild

Needs Microsoft Edge and the main project's `npm install`.

```
cd video
npm install
node sound.mjs            # out/mix.wav
node render.mjs movie     # out/picture.mp4, about 100 s
bash finish.sh            # out/trunkcall-teaser.mp4
```

`node render.mjs stills 1.0,8.35` writes single frames. `capture.mjs` retakes the pictures of the app in `cap/`; it needs the app running on port 8791.

## What is real and what is staged

- The request box and the approval card are captures of the real app.
- The two calls are samples with made-up businesses, and the film says so on screen. The voice is the site's own sample call, made with Sarvam text to speech.
- The app calls in Hindi, Hinglish and English today. The other ten languages are ones Sarvam voice agents support (docs checked 26 December 2026) and are shown as coming next.

## Credits

- Music and sound effects: made from scratch by `sound.mjs`, no samples or recordings.
- Type: Anek family and Courier Prime, both under the SIL Open Font License.
