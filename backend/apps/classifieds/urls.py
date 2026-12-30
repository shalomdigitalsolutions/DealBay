from django.urls import path

from apps.classifieds.views import (
    ClassifiedAdContactView,
    ClassifiedAdDetailView,
    ClassifiedAdListCreateView,
    ClassifiedAdMarkSoldView,
    ClassifiedCategoryListView,
    SavedClassifiedToggleView,
)

urlpatterns = [
    path("categories/", ClassifiedCategoryListView.as_view(), name="classified-categories"),
    path("ads/", ClassifiedAdListCreateView.as_view(), name="classified-ads"),
    path("ads/<str:key>/contact/", ClassifiedAdContactView.as_view(), name="classified-ad-contact"),
    path("ads/<str:key>/mark-sold/", ClassifiedAdMarkSoldView.as_view(), name="classified-ad-mark-sold"),
    path("ads/<str:key>/", ClassifiedAdDetailView.as_view(), name="classified-ad-detail"),
    path("saved/", SavedClassifiedToggleView.as_view(), name="classified-saved"),
]
