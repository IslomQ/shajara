# 🌳 Oila shajarasi — Family Tree

A private family-tree website for our family and lineage.

- Every member has their own account. A family admin approves each new account.
- Members **ask** to add a person, edit details, upload a photo, or delete someone. **Admins approve or reject** every request.
- An animated tree with glowing lines, round photos and a light 3D tilt.
- **Day / night switches automatically** with sunrise and sunset in Tashkent. You can also pick it by hand.
- Notifications: upcoming birthdays (with a 🎂 on the tree), new people, new photos, your approved/rejected requests.
- Languages: **Oʻzbekcha (lotin)**, **Ўзбекча (кирилл)**, **English**.
- All data lives in **Supabase**: database, logins, and photos in private storage. It's the same on every device and updates live.

## Files

| Path | What it is |
|---|---|
| `index.html` | The page |
| `css/style.css` | All styles, day + night themes |
| `js/app.js` | The app: login, tree, admin, notifications |
| `js/i18n.js` | Translations (Cyrillic is made automatically from Latin) |
| `js/config.js` | Supabase URL + publishable key |
| `supabase/schema.sql` | Database setup, run once |

## Setup (one time)

1. **Database:** open Supabase → **SQL Editor** → **New query**, paste all of `supabase/schema.sql`, then press **Run**.
2. **Logins:** Supabase → **Authentication → URL Configuration** → set **Site URL** to the website address (see step 3).
   For the easiest start, go to **Authentication → Sign In / Providers → Email** and turn off **Confirm email**.
3. **Publish the website**, using one of these options:
   - **GitHub Pages:** repo **Settings → Pages** → Source: *Deploy from a branch* → `main` / root. The address will be `https://islomq.github.io/shajara/`.
     GitHub Pages on a *private* repo needs GitHub Pro, which is free with the GitHub Student Pack. You can also make the repo public: no secrets are in the code.
   - **Vercel / Netlify** (free, works with private repos): import the repo. There's no build step.
4. Open the site and **create the first account. It automatically becomes the admin.**
5. Family members sign up, then the admin approves them in 🛡 **Admin → Accounts** and links each account to the right person in the tree.

## How the tree works

- Each person has one **parent in the tree** (the blood parent) and can have a **spouse**.
- A spouse who married into the family appears next to their partner, joined with a ♥.
- Children of the couple hang below them.

## Rules

- Never put the Supabase **secret / service_role** key in this repo. The publishable key in `js/config.js` is safe to be public because Row Level Security protects the data.
- Only approved accounts can see people, photos and notifications.
