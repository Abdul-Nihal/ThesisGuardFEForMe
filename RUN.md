# Run the app (both servers)

If the app is **blank**, the frontend dev server is probably not running, or you're opening the wrong URL.

## 1. Start the FastAPI backend

From **ThesisGuardPython** folder:

- **VS Code / Terminal:** run `python -m uvicorn api:app --host 127.0.0.1 --port 5201`

Wait until you see something like: `Uvicorn running on http://127.0.0.1:5201`

## 2. Start the frontend

From **UAEU_Document_Validation** folder:

```bash
npm run dev
```

Or if you use the app-local Node script:

```powershell
.\scripts\run-with-user-node.ps1 "npm run dev"
```

Wait until you see: `Local: http://localhost:8080/` (or the URL Vite prints).

## 3. Open the app

In your browser go to: **http://localhost:8080**

Do **not** open the API URL (http://localhost:5201) in the browser to use the app — that’s the API only. The app is served on port **8080**.

The backend stores its SQLite database and uploaded templates under `ThesisGuardPython/storage/`.
