const BOT_UA = /(^|[^u])bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit|python|curl|wget|axios|node-fetch|go-http|java\//i;
const uas = {
  "iOS Instagram IAB": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21F90 Instagram 340.0.2.19.100 (iPhone14,5; iOS 17_5_1; pt_BR; pt-BR; scale=3.00; 1170x2532; 612341563)",
  "iOS Facebook IAB": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21F90 [FBAN/FBIOS;FBAV/470.0.0.38.109;FBBV/615437788;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/17.5.1;FBSS/3;FBID/phone;FBLC/pt_BR;FBOP/5;FBRV/0]",
  "Android Instagram IAB (Samsung)": "Mozilla/5.0 (Linux; Android 13; SM-A346M Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0.6422.165 Mobile Safari/537.36 Instagram 340.0.0.32.108 Android (33/13; 450dpi; 1080x2340; samsung; SM-A346M; a34x; s5e8835; pt_BR; 619335213)",
  "Android Instagram IAB (Motorola)": "Mozilla/5.0 (Linux; Android 13; moto g(60) Build/T1SMS33.73-81-1-4; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0.6422.165 Mobile Safari/537.36 Instagram 340.0.0.32.108 Android (33/13; 440dpi; 1080x2400; motorola; moto g(60); hanoip; qcom; pt_BR; 619335213)",
  "Android Instagram IAB (Xiaomi)": "Mozilla/5.0 (Linux; Android 13; 22101316UG Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0.6422.165 Mobile Safari/537.36 Instagram 340.0.0.32.108 Android (33/13; 440dpi; 1080x2400; Xiaomi/POCO; 22101316UG; marble; qcom; pt_BR; 619335213)",
  "Android Facebook IAB": "Mozilla/5.0 (Linux; Android 13; SM-A346M Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0.6422.165 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/470.0.0.40.107;]",
  "Android Chrome": "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36",
  "iPhone Safari": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  "Desktop HeadlessChrome (Playwright padrão)": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/125.0.0.0 Safari/537.36",
  "Desktop Chrome": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
};
for (const [k, v] of Object.entries(uas)) console.log((BOT_UA.test(v) ? "BLOQUEIA " : "passa    "), k);
const { devices, chromium } = require("playwright");
for (const d of ["iPhone SE (3rd gen)", "iPhone 13", "Pixel 7"]) console.log((BOT_UA.test(devices[d].userAgent) ? "BLOQUEIA " : "passa    "), "playwright", d, JSON.stringify(devices[d].viewport), "dsf", devices[d].deviceScaleFactor);
