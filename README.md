# Lahore Brick Kiln Website & Admin Panel

Complete production website and admin dashboard for a machine-made red brick kiln (bhatta) in Lahore, Punjab, Pakistan. Built with plain HTML5, CSS3, vanilla JavaScript, Node.js/Express (CommonJS), MongoDB Atlas (Mongoose), and Cloudinary.

---

## 1. Local Setup (Step by Step)

1. **Install Node.js 22+** and install project packages:
   ```bash
   npm install
   ```

2. **Create your `.env` file** by copying `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   Fill in your real values inside `.env`:
   - `PORT=3000`
   - `NODE_ENV=development`
   - `MONGO_URI=...`
   - `CLOUDINARY_CLOUD_NAME=...`
   - `CLOUDINARY_API_KEY=...`
   - `CLOUDINARY_API_SECRET=...`
   - `JWT_SECRET=` (use a long random string, e.g. 64 hex characters)
   - `ADMIN_EMAIL=` (your admin login email)
   - `ADMIN_PASSWORD=` (strong password, at least 8 characters)

3. **MongoDB Atlas Setup**:
   - Create a free M0 cluster in MongoDB Atlas.
   - Under **Database Access**, create a database user with `readWrite` permission.
   - If your password contains special characters (`@`, `#`, `/`, `:`, `?`, `%`), **URL-encode** them in `MONGO_URI` (for example `@` becomes `%40`, `#` becomes `%23`).
   - Under **Network Access**, add your current IP address (or `0.0.0.0/0` when deploying to a cloud host).

4. **Cloudinary Setup (Dynamic Folders + Master Admin Role)**:
   - Open Cloudinary Dashboard > Settings > API Keys.
   - Copy **Cloud Name**, **API Key**, and **API Secret** into `.env`.
   - Click the menu next to your API Key > **Assign Roles** and ensure it has the **Master Admin** role. Without Master Admin, server-side uploads fail with `403 missing permissions (actions=create)`.

5. **Seed the database & start the server**:
   ```bash
   npm run seed
   npm run dev
   ```
   - Open **`http://localhost:3000`** in your browser.
   - Check system health at **`http://localhost:3000/api/health`** (`{ "mongo": "ok", "cloudinary": "ok" }`).
   - **Important**: Always open the site via `http://localhost:3000` — never double-click `.html` files directly (`file://` breaks `/css/...`, `/js/...`, and `/api/...`).

---

## 2. Using the Admin Panel (`/admin`)

1. Go to `http://localhost:3000/admin` and sign in with your `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
2. **Today's Rates**: Edit Awwal and Doem min/max price per brick and trolley size. Live trolley totals calculate automatically, and saving updates the public site's "Last updated" timestamp in Pakistan Time (`Asia/Karachi`).
3. **Products**: Add, edit, reorder (Up/Down), hide/show, or delete brick products and upload product images.
4. **Gallery & Videos**: Upload multiple photos (`.jpg`, `.jpeg`, `.png`, `.webp`, max 10 MB) or videos (`.mp4`, max 100 MB) to Cloudinary dynamic folders (`bricks/kiln`, `bricks/trucks`, `bricks/loading`, `bricks/size-check`, `bricks/videos`), edit English/Urdu captions, or delete items (deletes from both Cloudinary and MongoDB).
5. **Settings**: Update your Business Name, Tagline, Hero text (English & Urdu), Phone/WhatsApp numbers, Address, Brick Dimensions, Delivery Note, Logo URL, Stats Band items, and Google Maps Embed URL.
6. **Enquiries**: Filter New/Done enquiries, call or WhatsApp customers directly, mark done, or delete.

### How to Get Your Google Maps Embed URL
1. Open Google Maps and search for your kiln location.
2. Click **Share** > **Embed a map**.
3. Copy only the `src="..."` URL (starts with `https://www.google.com/maps/embed?...`).
4. Paste it into **Admin > Settings > Google Maps Embed URL** and save. (If left blank, the Contact page shows a styled "Open in Google Maps" card using your short `maps.app.goo.gl` link.)

---

## 3. Deploying to Render or Railway

1. Push your code to GitHub (confirm `.env` is NOT committed; `.gitignore` already excludes `.env`).
2. Create a new Web Service on Render or Railway connected to your repository:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
3. Add all environment variables from `.env.example` in the Render/Railway Environment Variables dashboard (set `NODE_ENV=production`).
4. In **MongoDB Atlas > Network Access**, add `0.0.0.0/0` (or your host's outbound IPs) so the cloud server can connect.
5. **Custom Domain**:
   - Add your domain in Render/Railway Custom Domains.
   - In your domain registrar's DNS panel, create the `CNAME` (for `www`) or `A` / `ALIAS` record (for root `@`) shown by your host and wait for SSL provisioning.

---

## 4. Troubleshooting

- **MongoDB `bad auth` / Authentication failed**: Verify username and password in `MONGO_URI`. URL-encode special characters (`@ # / : ?`).
- **MongoDB `IP not whitelisted` / `ServerSelectionError`**: Go to Atlas > Network Access and add your IP or `0.0.0.0/0`.
- **Cloudinary `Invalid Signature` or `Invalid api_key`**: Double-check `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `.env` with no extra spaces.
- **Cloudinary `403 missing permissions (actions=create)`**: Assign the **Master Admin** role to your API key in Cloudinary Dashboard > Settings > API Keys.
- **File too large on upload**: Images are limited to 10 MB (`jpg/jpeg/png/webp`) and videos to 100 MB (`mp4`).
- **Port 3000 already in use (`EADDRINUSE`)**: Find and stop the process using `lsof -i :3000` then `kill <PID>`, or set a different `PORT` in `.env`.
- **CSS or images not loading**: Make sure you are visiting `http://localhost:3000` (not `file://`), and verify Helmet CSP allows `https://res.cloudinary.com` in `imgSrc` and `mediaSrc`.
- **Rotating leaked keys**: If `.env` secrets are ever exposed, immediately rotate your MongoDB password in Atlas, regenerate your Cloudinary API Secret, generate a new `JWT_SECRET`, and update `ADMIN_PASSWORD` in the Admin Account tab.
