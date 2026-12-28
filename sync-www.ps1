# Copies ONLY the runtime files into www\ (tests, tools and docs stay out of the APK).
$q = '/NFL','/NDL','/NJH','/NJS','/NP'
robocopy . www index.html manifest.webmanifest sw.js icon.svg @q | Out-Null
robocopy css   www\css   /MIR @q | Out-Null
robocopy js    www\js    /MIR @q | Out-Null
robocopy fonts www\fonts /MIR @q | Out-Null
robocopy assets www\assets /MIR @q | Out-Null
robocopy audio www\audio /MIR @q | Out-Null
exit 0
