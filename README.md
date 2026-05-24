# EcoSwap 🌿

Ανταλλακτική αγορά τοπικών πόρων & δεξιοτήτων χωρίς χρήματα.

## Tech Stack
- **Frontend**: React Native + Expo
- **Backend**: Supabase (Auth, Database, Storage, Realtime)
- **Navigation**: React Navigation v6
- **State**: Zustand

---

## Πρώτη Εγκατάσταση

### 1. Εγκατάσταση Node.js
Κατέβασε από [nodejs.org](https://nodejs.org) (LTS έκδοση)

### 2. Εγκατάσταση Expo CLI
```bash
npm install -g expo-cli
```

### 3. Δημιουργία Supabase project
1. Πήγαινε στο [supabase.com](https://supabase.com) και δημιούργησε account
2. Κάνε "New Project"
3. Στο SQL Editor, τρέξε όλο το αρχείο `supabase/schema.sql`
4. Στο Storage, δημιούργησε ένα bucket με όνομα `listing-images` (public)

### 4. Ρύθμιση environment variables
```bash
cp .env.example .env
```
Άνοιξε το `.env` και βάλε τα στοιχεία από το Supabase Dashboard → Project Settings → API:
```
EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### 5. Εγκατάσταση dependencies
```bash
cd ecoswap
npm install
```

### 6. Εκκίνηση
```bash
npx expo start
```
Σκάναρε το QR code με την Expo Go app στο κινητό σου (iOS ή Android).

---

## Δομή Project

```
ecoswap/
├── App.tsx                    # Root navigation
├── supabase/
│   └── schema.sql             # Πλήρες database schema + RLS + functions
├── src/
│   ├── lib/supabase.ts        # Supabase client
│   ├── types/index.ts         # TypeScript interfaces
│   ├── theme/index.ts         # Χρώματα, spacing, typography
│   ├── stores/authStore.ts    # Zustand: auth + profile state
│   ├── components/
│   │   ├── ListingCard.tsx    # Κάρτα καταχώρησης
│   │   └── PointsBadge.tsx    # Εμφάνιση πόντων
│   └── screens/
│       ├── auth/
│       │   ├── LoginScreen.tsx
│       │   └── RegisterScreen.tsx
│       ├── HomeScreen.tsx         # Dashboard + καταγραφή πράξεων
│       ├── MarketplaceScreen.tsx  # Browse + αίτημα ανταλλαγής
│       ├── AddListingScreen.tsx   # Νέα καταχώρηση
│       ├── ChatListScreen.tsx     # Λίστα ανταλλαγών
│       ├── ChatScreen.tsx         # Realtime chat ανά ανταλλαγή
│       ├── ProfileScreen.tsx      # Προφίλ + ιστορικό πόντων
│       └── LeaderboardScreen.tsx  # Κατάταξη γειτονιών
```

---

## Κύρια Features (MVP)

| Feature | Περιγραφή |
|---------|-----------|
| **Auth** | Email/password εγγραφή & σύνδεση |
| **Πόντοι** | Κέρδος από πράσινες πράξεις, αποσβέση 30% κάθε 2 μήνες |
| **Marketplace** | Browse, search, φίλτρο ανά κατηγορία |
| **Ανταλλαγή** | Αίτημα → chat → αποδοχή → ολοκλήρωση → μεταφορά πόντων |
| **Realtime Chat** | Supabase Realtime subscriptions |
| **Leaderboard** | Κατάταξη γειτονιών βάσει αθροιστικών πόντων |

---

## Σύστημα Πόντων

| Πράξη | Πόντοι |
|-------|--------|
| Περπάτημα | 5 ανά km |
| Ποδήλατο | 8 ανά km |
| Ανακύκλωση | 2 ανά αντικείμενο |
| Δενδροφύτευση | 100 ανά δέντρο |
| Καθαρισμός | 20 ανά ώρα |
| Εγγραφή bonus | 50 πόντοι |

**Αποσβέση**: 30% κάθε 2 μήνες (ελάχιστο 10 πόντοι)

---

## V2 Roadmap

- [ ] Pedometer integration (expo-sensors) για αυτόματη καταγραφή βημάτων
- [ ] QR code scanning για κάδους ανακύκλωσης
- [ ] AI validation φωτογραφιών πράξεων
- [ ] Neighborhood challenges (14-ήμερες προκλήσεις)
- [ ] Rating σε χρήστες μετά ανταλλαγή
- [ ] Push notifications (Expo Notifications)
- [ ] Business accounts (τοπικές επιχειρήσεις)
