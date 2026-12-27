codeX2 - how to put it online and install it
1. Unzip this folder.
2. Upload everything inside it to a static host that gives an https address
   (for example Netlify drag-and-drop, or GitHub Pages).
3. Open the address. Computer/Android: browser menu > Install app.
   iPhone/iPad: Safari > Share > Add to Home Screen.
After the first full load it also works offline.
Opening index.html directly from the folder will NOT run Python; to test locally run
   python -m http.server    and visit http://localhost:8000
Accounts and progress are saved on each device separately.
