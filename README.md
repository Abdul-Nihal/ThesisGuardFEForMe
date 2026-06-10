# UAEU Thesis Document Validation

Validate thesis/dissertation documents (DOCX, PDF) against UAEU format rules.

## How to run (app was blank? start both servers)

You need **two** processes running, then open the app URL:

1. **Start the API** (FastAPI backend must be running first)  
   - Open the `ThesisGuardPython` folder in VS Code and run `python -m uvicorn api:app --host 127.0.0.1 --port 5201`  
   - Or from the workspace root run `npm run start:all` inside `UAEU_Document_Validation`  
   - It will listen on **http://localhost:5201** and create a local SQLite database under `ThesisGuardPython/storage/`

2. **Start the frontend**  
   - In a terminal: `cd UAEU_Document_Validation` then `npm run dev`  
   - (Or use `.\scripts\run-with-user-node.ps1 "npm run dev"` if you use the app-local Node.)

3. **Open the app in your browser**  
   - Go to **http://localhost:8080**  
   - If you see a blank page, check the browser console (F12) and ensure both the API and `npm run dev` are running.

## No paid services

This application is designed to run **without any paid services or APIs**:

- **PDF.js** – worker is loaded from the app bundle (no external CDN).
- **Document processing** – mammoth (DOCX) and pdfjs-dist (PDF) run in the browser; no cloud APIs.
- **Validation** – rule-based thesis checks run locally (no AI/LLM or paid detection services).
- **Data** – use the local FastAPI backend with SQLite; no Supabase or other paid backends.
- **Auth** – handled by the local FastAPI backend with bearer tokens; no paid auth providers required.
- **No Stripe, no Lovable/Gemini, no Supabase** – everything can run free and local.

## Setup

1. Install dependencies: `npm install`
2. Configure environment: copy `.env.example` to `.env` and set `VITE_API_BASE_URL` to your local API (e.g. `http://localhost:5000`)
3. Run the local API from `ThesisGuardPython` and ensure the SQLite DB is created under `storage/`
4. Start the app: `npm run dev`

## Tech stack (all free/local)

- Frontend: React, Vite, TypeScript
- Document parsing: mammoth, pdfjs-dist (local worker)
- Backend: FastAPI with SQLite
- No paid third-party APIs
