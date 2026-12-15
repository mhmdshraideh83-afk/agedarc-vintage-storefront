# ARCHIVE storefront

An original, responsive vintage streetwear storefront with an admin studio. Product photos are uploaded as actual JPG, PNG, or WebP files from the device to Supabase Storage. The public shop loads products and photo URLs from Supabase. Customer purchase enquiries open WhatsApp with the selected product filled into the message.

## Files

- `index.html`, `styles.css`, `app.js` — storefront and admin studio
- `config.js` — public project URL/key and the configured admin email
- `supabase.sql` — product table, row access rules, and image bucket policies

## Connect Supabase

1. `config.js` is connected to the Supabase project URL and public key. The database migration could not be applied from this session because Supabase returned a PostgreSQL password-authentication error; the schema was not applied in this session. Reconnect the database first, then run the SQL below.
2. Open SQL Editor and run `supabase.sql`.
3. In Supabase Authentication, create/confirm the admin user for the configured email. The website checks this email and database policies enforce the same allowlist. Keep the password in Supabase Auth; it is never stored in the website files.
4. The connected project URL and its publishable browser key are already set in `config.js`. Never put a `service_role` or secret key in a browser app.
5. Open `index.html` through a local web server or static hosting (for example, VS Code Live Server). Supabase's browser client is loaded from jsDelivr, so the page needs internet access.
6. Click the small `+` in the header or `STUDIO LOGIN` in the footer. Sign in, add a piece, choose an image file, and publish.

The supplied admin email is used as the allowed account in the UI and SQL policies. The password remains managed by Supabase Auth. The WhatsApp link opens a message addressed to 0787296626 (Jordan country code is added in the URL).

## Publishing

This is a frontend-only project and can be hosted on any static host. Set your Supabase Auth site's allowed redirect URLs to your eventual domain. The public anon key is intended for browser use; row-level and storage policies in `supabase.sql` restrict edits and uploads to the configured email. Replace the allowed email in both `config.js` and `supabase.sql` if the admin account changes.

## Notes

- New product records start without an image until a real photo is uploaded from the admin form.
- Images are limited to 8 MB and JPG, PNG, or WebP.
- Prices are shown in JOD.
- The display name, descriptions, category list, and prices are editable per product. The publishable key in `config.js` is intended for browser use; database policies limit what it can access. A service-role or secret key is not stored in this project.




