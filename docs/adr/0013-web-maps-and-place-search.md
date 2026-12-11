---
status: accepted
---

# Use MapLibre GL JS and search our own places before Nominatim

Render maps in the browser with MapLibre GL JS and OpenFreeMap tiles. Place search queries our own PostGIS places table first and falls back to a user-initiated Nominatim lookup through our backend only when nothing matches, with no autocomplete and with rate limiting and caching per the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/). Manual map-pin selection remains available when search misses a place. This keeps the free-service reasoning of ADR [0005](0005-free-map-services-with-maplibre.md) for the web client.
