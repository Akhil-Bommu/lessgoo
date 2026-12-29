<p align="center">
  <a href="https://lessgoo-q6oy.onrender.com"><img src="docs/banner.svg" alt="lessgoo: share the cab, split the fare" width="100%"></a>
</p>

<p align="center">
  <a href="https://lessgoo-q6oy.onrender.com"><b>Open the live app</b></a>
</p>

**Share the cab, split the fare: ride-sharing for verified college students in Hyderabad.**

## 🔴 Problem

Students heading to the airport, railway station or other places often pay for a whole cab alone, even when others from their college are going the same way. Finding those people is hard, and splitting the fare is awkward.

## 🟡 Solution

lessgoo connects verified students of the same college. Sign up with the roll number and email your college has on record, then post a trip or request a seat on one. The group chats in the app, and the fare is split between them.

## 🎬 Demo

**[Try the live app](https://lessgoo-q6oy.onrender.com)**. The free server sleeps when idle, so the first visit can take about a minute.

- **Quickest way in:** tap one of the demo accounts on the login screen.
- **Signup screen:** sample college entries fill in the form with one tap. Their verification codes go to the team inbox.






https://github.com/user-attachments/assets/1b2cb18c-e6f8-49cf-9bb5-c37ac241ddb7




## 📄 Documentation

**[Read the product case study (PDF)](docs/lessgoo_documentation.pdf)**: research, user journey, interface walkthrough, architecture and limitations.

## ✨ Key features

<img src="docs/features.svg" alt="Verified only, shared trips, fare split, female-only rides" width="100%">

- **Verified only:** college list check and email code.
- **Shared trips:** post a ride or request a seat, with group chat.
- **Fare split:** exact shares, marked as paid.
- **Female only:** rides hidden from male accounts.

<details>
<summary><b>See all features</b></summary>

**Account**
- College list check before the email code is sent.
- Password reset, and one-tap sample entries on signup.

**Trips**
- Post, search, request, accept, decline, withdraw, leave and cancel.
- Riders reconfirm when the host changes a trip.
- Ride alerts and in-app notifications.
- Open Uber or Rapido, and share ride details on WhatsApp.

**Money**
- Fare split with each share marked paid.
- The final fare can be entered once after departure, up to 20% above the agreed fare.

**Safety**
- SOS button to call 112 and share your location.
- Optional safety check-ins.
- Block and report other users.

**Admin and app**
- Admin panel for ID reviews, reports, user suspension and locations.
- Installable on phones, with an offline indicator.

</details>

## 🟣 Built with

| Part | Tools |
|---|---|
| Frontend | React, TypeScript, PWA |
| Backend | Django REST Framework |
| Database | PostgreSQL |
| Hosting | Render (Docker) |

## 🟢 Run on your laptop

You need Python 3.12, Node 22 and PostgreSQL (a free Neon database also works).

**Terminal 1: backend**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # Windows: copy .env.example .env
# edit .env: add your DATABASE_URL and ADMIN_PASSWORD
python manage.py migrate
python manage.py seed
python manage.py runserver
```

**Terminal 2: frontend (project folder)**

```bash
npm install
npm run dev
```

Open http://localhost:3000. To deploy, see [TEAM_GUIDE.md](TEAM_GUIDE.md).

## 🤝 Team and credits

| Member | Work |
|---|---|
| Bhavitha Sri Devarakonda | Django settings, database models, seed data |
| Purohit Shripriya | Signup, login, admin APIs, ride-day tools, final fare |
| Bommu Akhil (lead) | Trips, fare split, chat, safety APIs |
| G Meghana Reddy | React screens, animations, PWA |

**Services:** Brevo (email codes), Neon (PostgreSQL), Render (hosting).

**Thanks to:** React, Django REST Framework, Tailwind CSS, Lucide icons, and the Bricolage Grotesque and DM Sans fonts.
