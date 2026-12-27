# lessgoo

College ride-sharing and fare splitting for Hyderabad campuses.
React + TypeScript (PWA) · Django REST Framework · PostgreSQL · Render

## Run on your laptop

Needs Python 3.12, Node 22 and PostgreSQL (a free Neon database also works).

    # terminal 1
    cd backend
    python -m venv .venv
    source .venv/bin/activate        # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    cp .env.example .env             # Windows: copy .env.example .env
    # edit .env: put your DATABASE_URL and ADMIN_PASSWORD
    python manage.py migrate
    python manage.py seed
    python manage.py runserver

    # terminal 2 (project folder)
    npm install
    npm run dev

Open http://localhost:3000. See TEAM_GUIDE.md to upload to GitHub and go live.
