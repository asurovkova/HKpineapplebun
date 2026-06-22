# Pineapple Bun Quest: Hong Kong Edition

A private mobile-first Hong Kong pineapple bun expedition app for Kohei.

## Deployment Note

This app currently has no login and no external database. Bun logs are saved with `localStorage`, which means data is saved only in the browser and device used. If Kohei opens the app on another phone, clears Safari/browser data, or uses a private browsing mode that blocks storage, those saved entries will not transfer.

Supabase, accounts, and syncing are intentionally not added yet.
