#!/bin/sh
set -e
python manage.py migrate --no-input
python manage.py seed
exec gunicorn lessgoo.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers 2 --timeout 60
