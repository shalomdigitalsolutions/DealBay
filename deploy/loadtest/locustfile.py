"""
DealBay India — Locust Load Test Suite
Usage (against Ubuntu staging):
  locust -f deploy/loadtest/locustfile.py --host=https://api-staging.dealbay.example.com --headless -u 100 -r 10 -t 2m
  (repeat with -u 250, -u 500, -u 1000)

Distinguishes intentional HTTP 429 rate-limiting from actual failures (5xx / connection errors).
"""
from locust import HttpUser, between, task


class DealBayMarketplaceUser(HttpUser):
    wait_time = between(0.5, 1.5)

    def _check(self, response, label: str):
        if response.status_code == 429:
            # Mark intentional rate-limiting cleanly as a distinct metric instead of hiding 5xx
            response.success()
            self.environment.events.request.fire(
                request_type="RATE_LIMIT",
                name=f"{label} (429)",
                response_time=response.elapsed.total_seconds() * 1000,
                response_length=len(response.content),
                exception=None,
            )
        elif response.status_code == 0 or response.status_code >= 500:
            response.failure(f"HTTP {response.status_code} on {label}")

    @task(2)
    def health(self):
        with self.client.get("/api/v1/health/", name="health", catch_response=True) as r:
            self._check(r, "health")

    @task(3)
    def categories(self):
        with self.client.get("/api/v1/classifieds/categories/", name="categories", catch_response=True) as r:
            self._check(r, "categories")

    @task(6)
    def browse_classifieds_cursor(self):
        with self.client.get("/api/v1/classifieds/ads/?pagination=cursor&page_size=24", name="classifieds_list", catch_response=True) as r:
            self._check(r, "classifieds_list")

    @task(4)
    def filter_city(self):
        with self.client.get("/api/v1/classifieds/ads/?location=Hyderabad&pagination=cursor&page_size=24", name="classifieds_city", catch_response=True) as r:
            self._check(r, "classifieds_city")

    @task(3)
    def search_classifieds(self):
        with self.client.get("/api/v1/classifieds/ads/?search=Sofa&pagination=cursor&page_size=24", name="classifieds_search", catch_response=True) as r:
            self._check(r, "classifieds_search")

    @task(1)
    def global_search(self):
        with self.client.get("/api/v1/search/?q=sofa&module=classifieds", name="global_search", catch_response=True) as r:
            self._check(r, "global_search")
