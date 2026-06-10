# Install Node.js Without Admin (Inside Application Folder)

Node and npm are installed **inside the application folder** only. No administrator rights, no user PATH, no AppData.

---

## Install (once)

1. Open **PowerShell** (not as Administrator).
2. From the project folder run:

   ```powershell
   cd "D:\UAEU Projects\UAEU_Document_Validation"
   .\scripts\install-node-user.ps1
   ```

   This downloads Node and extracts it to `.node\node-v22.15.0-win-x64` inside the project. npm prefix and cache go under `.node\npm-prefix` and `.node\npm-cache`.

3. **Always run npm via the launcher** (so the app uses only this local Node):

   ```powershell
   .\scripts\run-with-user-node.ps1 "npm install"
   .\scripts\run-with-user-node.ps1 "npm run dev"
   ```

---

## Run commands

**PowerShell:**

```powershell
.\scripts\run-with-user-node.ps1 "npm install"
.\scripts\run-with-user-node.ps1 "npm run dev"
```

**CMD:**

```cmd
scripts\run-npm-no-admin.bat install
scripts\run-npm-no-admin.bat run dev
```

Everything stays on the **local drive of the application** (folder `.node`). No admin credentials, no PATH changes, no use of `C:\Users\...\AppData`.

---

## Manual install (zip)

If the script cannot download:

1. Download the Windows x64 zip, e.g.:  
   https://nodejs.org/dist/v22.15.0/node-v22.15.0-win-x64.zip  
2. Extract it into the project folder so you have:  
   `UAEU_Document_Validation\.node\node-v22.15.0-win-x64\`  
   with `node.exe` and `npm.cmd` inside.
3. Use the same launcher commands as above.

---

## If you see “script execution is disabled”

Run once (no admin):

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

Then run the install script again.
