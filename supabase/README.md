# Supabase Integration Guide for Resume Lens

This project is integrated with [Supabase](https://github.com/supabase/supabase), the open-source Firebase alternative powered by PostgreSQL.

---

## 🚀 Quick Setup (Supabase Cloud)

1. **Create a project**:
   - Go to [database.new](https://database.new) or [app.supabase.com](https://app.supabase.com) and create a free project.

2. **Run the Database Schema**:
   - In your Supabase Dashboard, navigate to the **SQL Editor**.
   - Copy the contents of [`supabase/schema.sql`](./schema.sql) and paste it into the SQL Editor.
   - Click **Run**. This will:
     - Create the `resumes` storage bucket for PDF uploads.
     - Create the `analysis_reports`, `screening_sessions`, and `screening_candidates` tables.
     - Set up Row Level Security (RLS) policies and performance indexes.

3. **Get your API Keys**:
   - Go to **Project Settings** -> **API**.
   - Copy your **Project URL** (`https://xyzcompany.supabase.co`) and **Anon public API key**.

4. **Add to `.env` or Configure in UI**:
   - Rename `.env.example` to `.env` and fill in:
     ```env
     VITE_SUPABASE_URL=https://your-project.supabase.co
     VITE_SUPABASE_ANON_KEY=your-anon-public-key
     ```
   - Alternatively, you can click the **Supabase** status badge in the header of the app and paste your credentials directly.

---

## 💻 Local Development with Supabase CLI

If you prefer to run Supabase locally using Docker:

1. **Install Supabase CLI**:
   ```bash
   npm install -g supabase
   # or with scoop/brew:
   # scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
   # scoop install supabase
   ```

2. **Start Supabase**:
   ```bash
   supabase init
   supabase start
   ```

3. **Apply Database Migration**:
   ```bash
   supabase db execute --file ./supabase/schema.sql
   ```

4. **Configure `.env`**:
   ```env
   VITE_SUPABASE_URL=http://localhost:54321
   VITE_SUPABASE_ANON_KEY=your-local-anon-key-from-supabase-status
   ```

---

## 🗄️ Database Tables Overview

| Table | Purpose |
|---|---|
| `analysis_reports` | Stores individual resume analyses with keyword metrics, semantic scores, and recommendations. |
| `screening_sessions` | Stores bulk screening sessions with job details, candidate count, and top scores. |
| `screening_candidates` | Stores each candidate's score, missing/found keywords, and storage links. |
| `storage.buckets ('resumes')` | Stores uploaded candidate resume PDFs for later preview and download. |

---

## 🔐 Authentication & Security

- User authentication is powered by **Supabase Auth** (`auth.users`).
- Both authenticated users and anonymous guest analyses are supported.
- Row-Level-Security (RLS) ensures data isolation.
