# lessgoo team guide: GitHub and going live

## Who owns what

| Zip | Owner | Contains |
|---|---|---|
| 0_setup.zip | Team lead, first | README, this guide, package files, Dockerfile, render.yaml |
| member1.zip | Member 1 | Django settings, database models, migrations, seed data |
| member2.zip | Member 2 | Signup, login, OTP, ID upload, admin panel APIs |
| member3.zip | Member 3 | Trips, seat requests, fare split, chat, safety APIs |
| member4.zip | Member 4 | React screens, animations, PWA files |

The app works only after all five are uploaded.

## A. GitHub

Start with a **new, empty repository** so no old Node.js files remain.

Team lead:
1. GitHub > New repository > name it `lessgoo` > do not add a README.
2. Settings > Collaborators > add the four members.
3. Unzip `0_setup.zip` into a folder named `lessgoo`, open a terminal there:

        git init
        git add .
        git commit -m "Project setup"
        git branch -M main
        git remote add origin https://github.com/YOUR-USERNAME/lessgoo.git
        git push -u origin main

Each member, one after another (1, 2, 3, 4), after accepting the invite:

    git clone https://github.com/YOUR-USERNAME/lessgoo.git
    cd lessgoo

Unzip your zip **inside this folder** (merge folders if asked), then:

    git add .
    git commit -m "Add my part"
    git pull --rebase
    git push

Never upload a `.env` file.

## B. Database (Neon)

1. Sign up at neon.tech and create a project (pick the Singapore region).
2. Copy the connection string. It starts with `postgresql://` and ends with `sslmode=require`.

## C. Email codes (Brevo)

1. Sign up at brevo.com.
2. Add and verify your sender email address.
3. Create an API key (SMTP & API > API Keys).

If an email never arrives, check the spam folder and the Brevo logs.

## D. Go live (Render)

1. Sign up at render.com with GitHub.
2. New > **Blueprint** > choose the `lessgoo` repository.
3. Enter the values it asks for:
   - `DATABASE_URL`: the Neon string
   - `ADMIN_PASSWORD`: your own strong password
   - `BREVO_API_KEY`: the Brevo key
   - `DEFAULT_FROM_EMAIL`: the sender you verified
4. Choose the Singapore region if asked, then Apply. The first build takes a few minutes.
5. Open `https://YOUR-SERVICE.onrender.com`.

Use **Blueprint** (or a Web Service with language **Docker**). Delete or ignore any older Node service.

## E. Check after deploy

- `/api/v1/health` shows `"database": "postgresql"`.
- Tap a demo account and see the rides.
- Sign up with a real email and receive the code.
- Admin login: `admin@college.edu.in` with your `ADMIN_PASSWORD`.

## Before real students use it

The demo accounts use the public password `lessgoo123`. For real use, create a fresh
Neon database and set `SEED_DEMO` to `false`. The demo buttons on the login screen
will then stop working.

## Good to know

- Render's free service sleeps when idle, so the first visit can take about a minute.
- Data stays in Neon across restarts and redeploys.
- Demo rides are created once and expire as time passes. Post a new ride to show the app.
