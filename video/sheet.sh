# sheet.sh out.jpg cols a b c …: a contact sheet of stills
o=$1; c=$2; shift 2; i=0; rm -f out/z-*.jpg; for t in "$@"; do cp out/s-$t.jpg out/z-$(printf %03d $i).jpg; i=$((i+1)); done
node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe -y -loglevel error -i out/z-%03d.jpg -vf "scale=800:-1,tile=${c}x$(( (i+c-1)/c )):padding=6" -frames:v 1 -q:v 3 $o; rm -f out/z-*.jpg
