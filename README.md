# EquiSplit — Gestione Spese di Gruppo

Applicazione web collaborativa in tempo reale per dividere le spese di gruppo (viaggi, coinquilini, cene), progettata per essere ospitata **gratuitamente** su **GitHub Pages** con backend **Supabase** (Auth, PostgreSQL, Row Level Security, Realtime e automazione spese ricorrenti).

---

## Funzionalità principali

- **Gruppi e inviti immediati:** creazione gruppi con valuta base dedicata, codice invito copiabile e link diretto condivisibile (`#/join/CODICE`).
- **Spese multi-valuta e divisione flessibile:**
  - Singolo pagante o più paganti per la stessa spesa.
  - Divisione in **parti uguali**, **importi esatti**, **percentuali (%)** o **quote (`1x`, `2x`, `0.5x`)** con quadratura al centesimo.
  - Tassi di cambio aggiornati tramite **Frankfurter API (BCE)** con cache locale e possibilità di cambio manuale.
- **Riconoscimento automatico categorie e regole personalizzabili:**
  - Icona dinamica a sinistra della descrizione che rileva automaticamente la categoria mentre scrivi.
  - Gestore regole nel Profilo per modificare le parole chiave esistenti o creare nuove categorie personalizzate.
- **Semplificazione debiti e Rimborsi (Settle Up):**
  - Algoritmo greedy min-cash-flow per ridurre al minimo il numero di transazioni necessarie a pareggiare i conti.
  - Registrazione rimborsi totali o parziali e vista dettagliata cliccando su ogni spesa o rimborso.
- **Importazione storico da Splitwise:** caricamento diretto dei file `.csv` esportati da Splitwise con mappatura partecipanti, valute, categorie e rimborsi.
- **Spese ricorrenti e Realtime:** regole settimanali, mensili o annuali automatizzate lato database (`pg_cron`) con fallback idempotente lato client e sincronizzazione istantanea via Supabase Realtime.
- **Tema Chiaro/Scuro e Doppio Idioma (Italiano / English):** persistenti in locale e sincronizzati sul profilo utente.

---

## Configurazione passo-passo (Supabase + GitHub Pages)

### 1. Configura il database su Supabase (gratuito)

1. Crea un nuovo progetto gratuito su [https://supabase.com](https://supabase.com).
2. Nel menu a sinistra apri **SQL Editor** → **New query**.
3. Copia tutto il contenuto di [`supabase/schema.sql`](./supabase/schema.sql), incollalo nell'editor e premi **Run**.
4. Vai in **Project Settings** → **API** e copia:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **anon / public key** (`VITE_SUPABASE_ANON_KEY`)

### 2. Configura gli URL di autenticazione su Supabase

1. Vai in **Authentication** → **URL Configuration**:
   - **Site URL:** `https://francescopiferi99.github.io/group-expenses/`
   - **Redirect URLs:** aggiungi:
     - `https://francescopiferi99.github.io/group-expenses/**`
     - `http://localhost:5173/**`
2. *(Opzionale — Login con Google)* In **Authentication** → **Providers** → **Google**, abilita Google OAuth inserendo Client ID e Client Secret di Google Cloud.

### 3. Pubblica gratuitamente su GitHub Pages

1. Nel repository GitHub apri **Settings** → **Secrets and variables** → **Actions** → **New repository secret** e crea questi due secret:
   - `VITE_SUPABASE_URL` → il tuo Project URL di Supabase
   - `VITE_SUPABASE_ANON_KEY` → la tua chiave `anon public` di Supabase
2. Vai in **Settings** → **Pages**:
   - Sotto **Build and deployment → Source**, seleziona **GitHub Actions**.
3. Ad ogni push sul branch `main` (o avviando manualmente il workflow dalla scheda **Actions** → *Deploy to GitHub Pages* → *Run workflow*), il sito viene compilato e pubblicato automaticamente all'indirizzo:
   `https://francescopiferi99.github.io/group-expenses/`

---

## Sviluppo locale

```bash
npm install
cp .env.example .env   # inserisci VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev
```
