# finish.sh: joins picture and sound into out/trunkcall-teaser.mp4
node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe -y -loglevel error -i out/picture.mp4 -i out/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -movflags +faststart -metadata title="trunkcall" out/trunkcall-teaser.mp4
