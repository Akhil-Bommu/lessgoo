from django.conf import settings
from django.http import FileResponse, HttpResponse, JsonResponse
from django.urls import include, path, re_path


def frontend(_request):
    index = settings.FRONTEND_DIST / "index.html"
    if not index.exists():
        return HttpResponse("Frontend not built. Run: npm run build", status=503)
    return FileResponse(index.open("rb"), content_type="text/html")


def api_missing(_request):
    return JsonResponse({"code": "not_found", "message": "API endpoint not found.", "fields": {}}, status=404)


urlpatterns = [
    path("api/v1/", include("api.urls")),
    re_path(r"^api/", api_missing),
    re_path(r"^.*$", frontend),
]
