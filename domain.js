"use strict";

const Domain = (() => {
  const SECOND = new Set(["co", "com", "org", "net", "gov", "edu", "ac", "or", "ne", "go", "mil", "nom", "biz", "info", "ltd", "plc"]);
  const PL_SECOND = new Set(["waw", "krakow", "gda", "poznan", "wroc", "lodz", "katowice", "szczecin", "lublin", "bydgoszcz", "olsztyn", "torun", "gliwice"]);
  const SHARED = [
    "github.io", "gitlab.io", "pages.dev", "workers.dev", "netlify.app", "vercel.app", "now.sh", "herokuapp.com",
    "onrender.com", "fly.dev", "railway.app", "glitch.me", "repl.co", "replit.app", "replit.dev", "surge.sh",
    "web.app", "firebaseapp.com", "appspot.com", "azurewebsites.net", "azurestaticapps.net", "cloudfront.net",
    "s3.amazonaws.com", "elasticbeanstalk.com", "amplifyapp.com", "blogspot.com", "wordpress.com", "tumblr.com",
    "wixsite.com", "weebly.com", "webflow.io", "myshopify.com", "neocities.org", "ngrok.io", "ngrok-free.app",
    "ngrok.app", "trycloudflare.com", "duckdns.org", "no-ip.org", "ddns.net", "000webhostapp.com", "epizy.com",
    "infinityfreeapp.com", "rf.gd", "great-site.net", "free.nf", "42web.io", "byethost.com", "prv.pl", "cba.pl",
    "za.pl", "ugu.pl", "republika.pl", "civ.pl", "notion.site", "carrd.co", "framer.app", "streamlit.app",
    "hf.space", "deno.dev", "codesandbox.io", "stackblitz.io", "gitbook.io", "readthedocs.io", "itch.io",
  ];

  function hostOf(url) {
    if (!url) return "";
    try {
      const u = new URL(String(url).includes("://") ? url : "https://" + url);
      if (!/^https?:$/.test(u.protocol)) return "";
      return u.hostname.replace(/^www\./, "").toLowerCase();
    } catch {
      return "";
    }
  }

  function base(host) {
    host = String(host || "").toLowerCase().replace(/\.$/, "");
    if (!host) return "";
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":") || !host.includes(".")) return host;
    const p = host.split(".");
    for (const s of SHARED) {
      if (host === s) return host;
      if (host.endsWith("." + s)) return host.slice(0, -s.length - 1).split(".").pop() + "." + s;
    }
    if (p.length <= 2) return host;
    const tld = p[p.length - 1];
    const sld = p[p.length - 2];
    const three = tld.length === 2 && (SECOND.has(sld) || (tld === "pl" && PL_SECOND.has(sld)));
    return p.slice(three ? -3 : -2).join(".");
  }

  function same(a, b) {
    const x = base(a), y = base(b);
    return !!x && x === y;
  }

  function downgrade(savedUrl, pageUrl) {
    try {
      return new URL(savedUrl).protocol === "https:" && new URL(pageUrl).protocol === "http:";
    } catch {
      return false;
    }
  }

  return { hostOf, base, same, downgrade };
})();
