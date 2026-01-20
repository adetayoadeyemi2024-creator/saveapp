# Save App (Mobile MVP)

Build an Expo React Native app (TypeScript) called "Save".
Purpose: track subscriptions + free trials; show upcoming renewals; remind users before charges.

Stack:
- Expo React Native + TypeScript
- React Navigation (bottom tabs)
- Local storage (AsyncStorage) for MVP

Tabs:
1) Dashboard
2) Subscriptions
3) Insights
4) Settings

MVP:
- CRUD subscriptions (create/list/edit/delete)
- Dashboard totals (monthly + yearly)
- Trials ending soon + renewals in next 7 days
- Clean fintech UI + empty states

Data model:
Subscription:
- id, name, amount, currency(GBP), cycle(monthly|yearly),
  status(active|trial|cancelled), last_charge_date, next_charge_date, notes

Non-goals (for MVP):
- Supabase / Open Banking / Email scanning
