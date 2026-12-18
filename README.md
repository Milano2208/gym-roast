# Gym Roast for Hevy

Connect Hevy and get a roast of your training (mild, medium or spicy), a dating profile made from your workouts, and an excuse for every week you skipped. Includes a shareable picture card. Built for Hevy Labs (category: Funniest idea).

- Rules only, no AI, no randomness: every joke is triggered by a real number in your data.
- Reads workouts only (`read-workout` scope). Notes, photos and measurements are ignored. Nothing is stored; tokens live in encrypted HttpOnly cookies.
- Node serverless functions on Vercel, no framework. `npm test` runs the checks on sample data.

Env vars: see `.env.example`.
